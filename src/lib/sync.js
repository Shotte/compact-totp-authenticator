// Shared vault (#24, KeePass 2 model): create, connect, sync, disconnect. Background only.
// The vault payload holds `sync: { conn, shared, state }`: the server access, the key of the shared file and
// the state of the last sync. They exist only inside the encrypted vault; every write path keeps them
// (commitAccounts, base). Two independent passwords: the local one opens this vault, the shared one opens the
// file. Neither is stored; `shared` is { kdf, key }, the key derived from the shared password. `next` holds
// new shared keys whose upload is not confirmed yet (rekey), `retired` the salts of replaced ones.
// All of this needs a password session: these commands are missing in LEVELS on purpose.
//
// A sync downloads the file, merges it into the vault, and uploads only if the file differs. Every
// upload is conditional on the downloaded version; if another device was faster, it starts over. The
// network is never used while the vault is held (exclusive), so codes and edits do not wait for it.
import { InputError } from "./accounts.js";
import { encryptJson, decryptJson } from "./crypto.js";
import { deriveRaw, importRaw, newKdf, checkNewPassword, MAX_PASSWORD_LENGTH } from "./kdf.js";
import { capture, merge, join, place, project, sameState, decideReview, emptyState, configOf, same } from "./merge.js";
import { sealShared, parseShared, openShared } from "./shared-file.js";
import { fileUrl } from "./webdav.js";

export const SYNC_MINUTES = 15, RETRY_MINUTES = 1;
export const CONNECT_TTL_MS = 180_000; // as for a checked replacement (#25)
const ROUNDS = 10, NAMES = 20, FIELDS = ["name", "url", "algorithm", "digits", "period"];
// A sync that would remove more than half of the entries, and at least five, asks first.
const isMass = (removed, of) => removed >= 5 && removed * 2 > of;
// Edits made on this device, as far as an entry or a kept version still refers to them: only such a
// version is called "local". Device-only; the shared file never says which device made an edit.
function ownEdits(own, state) {
  const used = new Set([...Object.values(state.entries).map((e) => e.v[0]), ...Object.keys(state.review).map((rid) => rid.split(":")[1])]);
  return [...new Set(own)].filter((e) => used.has(e));
}
const newEdits = (base, state) => Object.entries(state.entries).filter(([id, e]) => e.v[0] !== base.entries[id]?.v[0]).map(([, e]) => e.v[0]);
const pendingAad = (p) => `cta-connect-v1|${p.sessionId}|${p.generation}|${p.revision}|${p.token}|${p.expiresAt}`;

export function createSync({ transport, store, session, local, alarms, now, randomId, exclusive, requireSession, recheck,
  readVault, commitAccounts, dropConnect, authorizeSensitive }) {
  const status = async (patch) => {
    const { sync_status: old } = await local.get("sync_status");
    // times, an error code, and whether only the user can solve it (the popup shows that)
    const next = { ...old, ...patch };
    await local.set({ sync_status: { ...next, action: NEEDS_USER.includes(next.error) || ATTENTION.includes(next.error) } });
  };

  function connection({ address, user, appPassword }) {
    if (typeof user !== "string" || !user.trim() || user.length > 255 || user.includes(":")) throw new InputError("sync-user");
    if (typeof appPassword !== "string" || !appPassword || appPassword.length > 1024) throw new InputError("sync-login");
    if (typeof address !== "string" || address.length > 2048) throw new InputError("sync-address");
    return { url: fileUrl(address, user.trim()), user: user.trim(), password: appPassword };
  }
  const authorized = (password) => exclusive(async () => {
    const auth = await authorizeSensitive(password);
    if (auth.payload.sync) throw new InputError("sync-connected");
    return auth;
  });
  // The vault is held again after the network: same session, same vault as authorized.
  async function still(auth) {
    await recheck(auth.ctx);
    const cur = await readVault(auth.ctx);
    if (cur.revision !== auth.revision) throw new InputError("sync-changed");
    return cur;
  }

  const newShared = async (password, kdf) => ({ kdf, key: await deriveRaw(password, kdf) });
  const keyOf = (shared) => importRaw(shared.key);
  const enteredPassword = (p) => { if (typeof p !== "string" || !p || [...p].length > MAX_PASSWORD_LENGTH) throw new InputError("sync-password"); return p; };

  // A new shared vault from this device's entries, under a shared password of its own.
  async function create(m) {
    const conn = connection(m), password = checkNewPassword(m.sharedPassword, m.sharedConfirm ?? "");
    const auth = await authorized(m.masterPassword);
    if (await transport.read(conn)) throw new InputError("sync-exists");
    await transport.check(conn);
    const shared = await newShared(password, newKdf());
    return exclusive(async () => {
      const cur = await still(auth);
      const mine = await capture(emptyState(), cur.accounts, { at: now(), newId: randomId });
      const state = place(mine.state, mine.accounts.map((a) => a.id)), accounts = project(state);
      const text = await sealShared(await keyOf(shared), shared.kdf, state);
      const r = await commitAccounts(auth.ctx, auth.key, accounts, cur.revision, { ...cur.payload, sync: { conn, shared, state, own: newEdits(emptyState(), state) } });
      await local.remove("sync_status");
      return { ...r, text, conn };
    }).then(async ({ text, conn: c, ...r }) => {
      // Vault first, then the file: a failed upload leaves a connected vault that says so.
      await alarms.create("sync", { periodInMinutes: SYNC_MINUTES }); // exists exactly while connected; stop() clears it
      let ok;
      try { ok = await transport.write(c, text, null); } catch (e) { await undo(); throw e; }
      if (!ok) { await undo(); throw new InputError("sync-exists"); }
      await status({ at: now(), error: null });
      return r;
    });
  }
  const undo = () => stop().catch(() => {}); // locked meanwhile: the next sync reports the missing file

  // Step 1 of connecting: opens the shared file, changes nothing, says what a merge would do.
  async function preview(m) {
    await cancel();
    const conn = connection(m), password = enteredPassword(m.sharedPassword);
    const auth = await authorized(m.masterPassword);
    const got = await transport.read(conn);
    if (!got) throw new InputError("sync-missing");
    const file = parseShared(got.text);
    const keep = await newShared(password, file.kdf);
    const shared = await openShared(await keyOf(keep), file).catch((e) => { throw e.reason === "sync-decrypt" ? new InputError("sync-password") : e; });
    await transport.check(conn);
    return exclusive(async () => {
      const cur = await still(auth);
      const { info } = await join(shared, cur.accounts, { at: now(), newId: randomId });
      const p = { sessionId: auth.ctx.s.id, generation: auth.ctx.s.generation, revision: cur.revision, token: randomId(), expiresAt: now() + CONNECT_TTL_MS };
      p.sealed = await encryptJson(auth.ctx.s.key, { conn, shared: keep }, pendingAad(p)); // the session's own key
      p.file = file; // still encrypted
      await session.set({ pendingConnect: p });
      const list = (names) => ({ count: names.length, names: names.slice(0, NAMES) });
      return { token: p.token, expiresAt: p.expiresAt, total: cur.accounts.length,
        incoming: list(info.incoming), added: list(info.added), both: list(info.both), review: list(info.review) };
    });
  }

  // Step 2: one ordinary write with the merged entries. The local password and the session stay.
  function connect({ token }) {
    return exclusive(async () => {
      const ctx = await requireSession();
      const { pendingConnect: p } = await session.get("pendingConnect");
      await dropConnect(); // single use
      if (!p || p.token !== token || p.sessionId !== ctx.s.id || p.generation !== ctx.s.generation || !(now() < p.expiresAt)) throw new InputError("sync-changed");
      const { conn, shared: keep } = await decryptJson(ctx.s.key, p.sealed, pendingAad(p));
      const shared = await openShared(await keyOf(keep), p.file);
      await recheck(ctx);
      const cur = await readVault(ctx);
      if (cur.revision !== p.revision || cur.payload.sync) throw new InputError("sync-changed");
      const { state, accounts } = await join(shared, cur.accounts, { at: now(), newId: randomId });
      const own = Object.keys(state.review).filter((rid) => !Object.hasOwn(shared.review, rid)).map((rid) => rid.split(":")[1]).filter((e) => e.startsWith("00000000-")); // join()
      await local.remove("sync_status");
      const r = await commitAccounts(ctx, ctx.s.key, accounts, cur.revision, { ...cur.payload, sync: { conn, shared: keep, state, own } });
      await alarms.create("sync", { periodInMinutes: SYNC_MINUTES });
      return { ...r, count: accounts.length };
    });
  }
  const cancel = () => exclusive(async () => { await dropConnect(); return {}; });

  async function round(ctx, conn, confirmed) {
    const got = await transport.read(conn);
    if (!got) throw new InputError("sync-missing"); // never recreated silently
    const file = parseShared(got.text);
    const step = await exclusive(async () => {
      await recheck(ctx);
      const cur = await readVault(ctx);
      if (cur.payload.sync?.conn.url !== conn.url) throw new InputError("sync-changed"); // disconnected meanwhile
      // The file is under a new password from this device whose upload was not confirmed (rekey): it is now.
      const fresh = cur.payload.sync.next?.find((n) => n.kdf.salt === file.kdf.salt);
      if (fresh) cur.payload.sync = switched(cur.payload.sync, fresh);
      // A file under a password this device has already replaced is an older copy: it cannot be opened any
      // more, tells nothing new (a device still using it keeps its changes), and is replaced below.
      const { shared: mineKey, retired } = cur.payload.sync, old = retired?.includes(file.kdf.salt);
      if (!mineKey || (!old && file.kdf.salt !== mineKey.kdf.salt)) throw new InputError("sync-password-changed");
      const key = await keyOf(mineKey);
      const shared = old ? emptyState() : await openShared(key, file).catch((e) => { throw e.reason === "sync-decrypt" ? new InputError("sync-damaged") : e; });
      const base = cur.payload.sync.state;
      const mine = await capture(base, cur.accounts, { at: now(), newId: randomId });
      const gone = Object.keys(mine.state.deleted).filter((id) => Object.hasOwn(base.entries, id)).length;
      if (!confirmed && isMass(gone, Object.keys(base.entries).length)) throw new InputError("sync-confirm-out");
      const state = place(merge(mine.state, shared), mine.accounts.map((a) => a.id));
      const accounts = project(state);
      const own = ownEdits([...(cur.payload.sync.own ?? []), ...newEdits(base, mine.state)], state);
      const lost = mine.accounts.filter((a) => !Object.hasOwn(state.entries, a.id) && !state.deleted[a.id]?.merged).length;
      if (!confirmed && isMass(lost, mine.accounts.length)) throw new InputError("sync-confirm-in");
      const moved = JSON.stringify(accounts) !== JSON.stringify(cur.accounts);
      const changed = moved || String(Object.keys(state.review)) !== String(Object.keys(base.review)); // what pages show
      if (changed || fresh || !sameState(state, base)) {
        // The entry list is the same from revision `from` to `to`: an open page may go on with either (mutate()).
        const { quiet: q, ...rest } = cur.payload.sync, quiet = moved ? undefined : { from: q?.to === cur.revision ? q.from : cur.revision, to: cur.revision + 1 };
        await commitAccounts(ctx, ctx.s.key, accounts, cur.revision, { ...cur.payload, sync: { ...rest, state, own, ...(quiet ? { quiet } : {}) } }, { activity: false });
      }
      return { changed, state, salt: mineKey.kdf.salt, text: !old && sameState(state, shared) ? null : await sealShared(key, mineKey.kdf, state) };
    });
    // Written or refused: the next round looks again. Changed a moment ago: wait, then look again (webdav.js).
    if (step.text) await (got.settled ? transport.write(conn, step.text, got.tag) : transport.pause());
    return { changed: step.changed, done: !step.text, state: step.state, salt: step.salt, got };
  }

  async function run({ confirmed = false } = {}) {
    const start = await exclusive(async () => {
      const ctx = await requireSession();
      return { ctx, conn: (await readVault(ctx)).payload.sync?.conn };
    });
    if (!start.conn) return { connected: false };
    // Set before the network is used: it also brings back a sync that ends with a suspended event page.
    await alarms.create("sync", { delayInMinutes: RETRY_MINUTES, periodInMinutes: SYNC_MINUTES });
    let changed = false;
    try {
      for (let i = 0; i < ROUNDS; i++) {
        const r = await round(start.ctx, start.conn, confirmed);
        changed ||= r.changed;
        if (r.done) {
          await alarms.create("sync", { periodInMinutes: SYNC_MINUTES });
          await status({ at: now(), error: null, ...(changed ? { changed: now() } : {}) });
          return { connected: true, changed };
        }
      }
      throw new InputError("sync-busy");
    } catch (e) {
      if (e?.code !== "locked") await status({ error: e?.reason?.startsWith("sync-") ? e.reason : "sync-internal", ...(changed ? { changed: now() } : {}) });
      throw e;
    }
  }

  // This device goes on with another shared key; the local password has no part in it.
  // Of the unconfirmed keys (newest first) only those prepared after this one can still get a file.
  function switched({ next = [], ...sync }, shared) {
    const later = next.slice(0, Math.max(0, next.indexOf(shared)));
    return { ...sync, shared, ...(later.length ? { next: later } : {}), retired: [...(sync.shared ? [sync.shared.kdf.salt] : []), ...(sync.retired ?? [])].slice(0, 20) };
  }
  const saveSync = (ctx, change) => exclusive(async () => {
    await recheck(ctx);
    const { payload, revision, accounts } = await readVault(ctx);
    if (!payload.sync) throw new InputError("sync-changed"); // disconnected meanwhile
    const q = payload.sync.quiet; // the entry list stays as an open page knows it (round)
    const sync = { ...change(payload.sync), quiet: { from: q?.to === revision ? q.from : revision, to: revision + 1 } };
    await commitAccounts(ctx, ctx.s.key, accounts, revision, { ...payload, sync }, { activity: false });
  });

  // Is this the password the file on the server has now? Only reads. The file decides, not the vault: after an
  // unconfirmed change (`next`) either password could be the current one.
  async function checkCurrent(sync, current) {
    const got = await transport.read(sync.conn);
    if (!got) throw new InputError("sync-missing");
    const { salt } = parseShared(got.text).kdf;
    const held = [sync.shared, ...(sync.next ?? [])].find((k) => k?.kdf.salt === salt) ?? (sync.retired?.includes(salt) ? sync.shared : null);
    if (!held) throw new InputError("sync-password-changed");
    if ((await newShared(current, held.kdf)).key !== held.key) throw new InputError("sync-password");
  }

  // A new password for the shared vault, authorized by the current one, from this device; every local password stays. The new key is kept
  // as `next` before the upload, so wherever this stops, a later sync finds the file under a key this device
  // has and goes on with it (round). Success means: the file was read back and opened with the new key.
  const REFUSED = ["sync-full", "sync-login", "sync-permission"]; // certainly not stored
  async function rekey({ current, next, confirm }) {
    const password = checkNewPassword(next, confirm ?? "");
    enteredPassword(current);
    const { ctx, sync } = await exclusive(async () => {
      const c = await requireSession();
      return { ctx: c, sync: (await readVault(c)).payload.sync };
    });
    if (!sync) throw new InputError("sync-changed");
    const { conn } = sync;
    await checkCurrent(sync, current).catch(async (e) => { if (NEEDS_USER.includes(e?.reason)) await status({ error: e.reason }); throw e; });
    const fresh = await newShared(password, newKdf()), key = await keyOf(fresh);
    await saveSync(ctx, (s) => ({ ...s, next: [fresh, ...(s.next ?? [])].slice(0, 3) })); // an earlier upload may still arrive
    let maybe = false, failed = null;
    try {
      for (let i = 0; i < ROUNDS; i++) {
        const r = await round(ctx, conn, false); // the new file starts with everything the others uploaded
        if (r.salt === fresh.kdf.salt) {
          await status({ at: now(), error: null });
          return { connected: true };
        }
        if (failed) throw failed;
        if (!r.done) continue;
        if (!r.got.settled) { await transport.pause(); continue; }
        try { maybe = (await transport.write(conn, await sealShared(key, fresh.kdf, r.state), r.got.tag)) || maybe; }
        catch (e) { failed = e; maybe ||= !REFUSED.includes(e?.reason); }
      }
      throw new InputError("sync-busy");
    } catch (e) {
      if (e?.code === "locked") throw e; // the next sync settles it
      if (maybe) throw new InputError("sync-rekey-unsure");
      await saveSync(ctx, ({ next: list = [], ...s }) => { const rest = list.filter((n) => n.kdf.salt !== fresh.kdf.salt); return rest.length ? { ...s, next: rest } : s; }).catch(() => {});
      if (NEEDS_USER.includes(e?.reason)) await status({ error: e.reason });
      throw e;
    }
  }

  // The shared password was changed on another device: the user enters it once here. The merge is the
  // normal sync afterwards, with all its questions. A wrong entry changes nothing.
  async function adopt({ password }) {
    enteredPassword(password);
    const { ctx, sync } = await exclusive(async () => {
      const c = await requireSession();
      return { ctx: c, sync: (await readVault(c)).payload.sync };
    });
    if (!sync) throw new InputError("sync-changed");
    const got = await transport.read(sync.conn);
    if (!got) throw new InputError("sync-missing");
    const file = parseShared(got.text), known = [sync.shared, ...(sync.next ?? [])].some((k) => k?.kdf.salt === file.kdf.salt);
    if (!known && !(sync.shared && sync.retired?.includes(file.kdf.salt))) {
      const fresh = await newShared(password, file.kdf);
      await openShared(await keyOf(fresh), file).catch((e) => { throw e.reason === "sync-decrypt" ? new InputError("sync-password") : e; });
      await saveSync(ctx, (s) => { if (s.conn.url !== sync.conn.url) throw new InputError("sync-changed"); return switched(s, fresh); });
    }
    await status({ error: null });
    return { connected: true };
  }

  // Vaults from test builds before the two passwords: there, the local password was the shared one. Called
  // at the unlock with that password, before the session starts; it stays valid for both from here on.
  async function upgrade(key, password, r) {
    const s = r.payload.sync;
    if (!s || s.shared) return r;
    try {
      const payload = { ...r.payload, sync: { ...s, shared: await newShared(password, (await store.read()).vault.kdf) } };
      return { ...r, payload, revision: await store.commit(key, payload, { expectedRevision: r.revision }) };
    } catch { return r; } // the vault is unchanged; the next unlock tries again
  }

  // One sync at a time; a request during a run is served by one more run afterwards.
  let running = null, again = false;
  function syncNow(options) {
    if (running) { again = true; return running; }
    running = run(options).finally(() => { running = null; });
    return running;
  }
  // A password change or its takeover never runs beside a sync.
  async function alone(fn) {
    while (running) await running.catch(() => {});
    running = fn().finally(() => { running = null; });
    return running;
  }
  // Automatic runs: after the unlock and every change, when a CTA page is opened or comes back to the front
  // (syncWake), by alarm every 15 minutes, and one minute after a run that did not finish.
  // They never disturb: no session, no connection or an open preview means nothing happens;
  // after a refused login or a question to the user only "Sync now" tries again.
  const NEEDS_USER = ["sync-login", "sync-confirm-in", "sync-confirm-out", "sync-password-changed", "sync-missing", "sync-damaged", "sync-newer", "sync-permission"];
  const ATTENTION = ["sync-full", "sync-too-large", "sync-unsafe"]; // still tried again, but only the user can solve them
  async function kick() {
    try {
      const s = await session.get(["session", "pendingImport", "pendingReplace"]);
      if (!s.session || s.session.level === "biometric" || s.pendingImport || s.pendingReplace) return;
      const { sync_status: st } = await local.get("sync_status");
      if (NEEDS_USER.includes(st?.error)) return;
      do {
        again = false;
        if (!(await syncNow()).connected) return void await alarms.clear("sync");
      } while (again);
    } catch { /* the status shows it */ }
  }

  const wake = async () => { if (!running) kick(); return {}; }; // the answer never waits for the network

  function info() {
    return exclusive(async () => {
      const ctx = await requireSession();
      const { payload, accounts } = await readVault(ctx);
      const { sync_status: st } = await local.get("sync_status");
      await recheck(ctx);
      if (!payload.sync) return { connected: false };
      const { conn, state, own = [] } = payload.sync;
      return { connected: true, host: new URL(conn.url).host, user: conn.user, unconfirmed: !!payload.sync.next, at: st?.at ?? null, error: st?.error ?? null,
        // For each kept version what decideReview() would do now, from this vault's entries (a change may
        // still wait for its sync); never a secret. "changed": it replaces name and address of `current`;
        // "secret": it becomes an entry of its own beside `current`; "deleted": it comes back.
        review: Object.entries(state.review).map(([rid, r]) => {
          const [id, edit] = rid.split(":"), target = accounts.find((a) => configOf(a) === configOf(r.account));
          const current = target ?? accounts.find((a) => a.id === id), shared = state.entries[current?.id ?? id]?.account;
          // Shown side by side: what the shared vault held at the last sync, and the kept version.
          const differs = (f) => f === "name" || (shared ? shared[f] !== r.account[f] : f === "url" && r.account.url);
          const fields = FIELDS.filter(differs).map((f) => ({ field: f, shared: shared ? String(shared[f]) : null, kept: String(r.account[f]) }));
          return { rid, name: r.account.name, url: r.account.url, fields, inShared: !!shared, otherKey: !!shared && shared.secret !== r.account.secret, local: own.includes(edit), kind: target ? "changed" : current ? "secret" : "deleted",
            current: current ? { name: current.name, url: current.url, waiting: !shared || !same(shared, current) } : null };
        }) };
    });
  }

  // The entries stay on this device, the file stays on the server.
  function stop() {
    return exclusive(async () => {
      const ctx = await requireSession();
      const { revision, accounts, payload } = await readVault(ctx);
      const { sync: _drop, ...rest } = payload;
      const r = await commitAccounts(ctx, ctx.s.key, accounts, revision, rest);
      await local.remove("sync_status");
      await alarms.clear("sync");
      return r;
    });
  }

  function decide({ rid, restore }) {
    return exclusive(async () => {
      const ctx = await requireSession();
      const { revision, accounts, payload } = await readVault(ctx);
      const mine = payload.sync && decideReview(payload.sync.state, accounts, rid, restore, randomId);
      if (!mine) throw new InputError("sync-changed");
      return commitAccounts(ctx, ctx.s.key, mine.accounts, revision, { ...payload, sync: { ...payload.sync, state: mine.state } });
    });
  }

  const s = (v) => (typeof v === "string" ? v : undefined);
  return {
    kick, upgrade,
    api: { syncInfo: info, syncCreate: create, syncPreview: preview, syncConnect: connect, syncCancel: cancel, syncWake: wake, syncNow, syncStop: stop, syncDecide: decide, syncAdopt: (m) => alone(() => adopt(m)), syncRekey: (m) => alone(() => rekey(m)) },
    args: {
      syncCreate: (m) => ({ address: s(m.address), user: s(m.user), appPassword: s(m.appPassword), masterPassword: s(m.masterPassword), sharedPassword: s(m.sharedPassword), sharedConfirm: s(m.sharedConfirm) }),
      syncPreview: (m) => ({ address: s(m.address), user: s(m.user), appPassword: s(m.appPassword), masterPassword: s(m.masterPassword), sharedPassword: s(m.sharedPassword) }),
      syncConnect: (m) => ({ token: s(m.token) }),
      syncAdopt: (m) => ({ password: s(m.password) }),
      syncRekey: (m) => ({ current: s(m.current), next: s(m.next), confirm: s(m.confirm) }),
      syncNow: (m) => ({ confirmed: m.confirmed === true }),
      syncDecide: (m) => ({ rid: s(m.rid), restore: m.restore === true }),
    },
  };
}
