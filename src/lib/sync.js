// Shared vault (#24, KeePass 2 model): create, connect, sync, disconnect. Background only.
// The vault payload holds `sync: { conn, state }`: the server access and the state of the last sync.
// Both exist only inside the encrypted vault; every write path keeps them (commitAccounts, base).
// All of this needs a password session: these commands are missing in LEVELS on purpose.
//
// A sync downloads the file, merges it into the vault, and uploads only if the file differs. Every
// upload is conditional on the downloaded version; if another device was faster, it starts over. The
// network is never used while the vault is held (exclusive), so codes and edits do not wait for it.
import { InputError } from "./accounts.js";
import { encryptJson, decryptJson } from "./crypto.js";
import { deriveKey, MAX_PASSWORD_LENGTH } from "./kdf.js";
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
  readVault, commitAccounts, patchSession, dropConnect, authorizeSensitive, switchKey }) {
  const status = async (patch) => {
    const { sync_status: old } = await local.get("sync_status");
    await local.set({ sync_status: { ...old, ...patch } }); // times and an error code only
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

  // A new shared vault from this device's entries, with this device's master password.
  async function create(m) {
    const conn = connection(m);
    const auth = await authorized(m.masterPassword);
    if (await transport.read(conn)) throw new InputError("sync-exists");
    await transport.check(conn);
    return exclusive(async () => {
      const cur = await still(auth);
      const { vault } = await store.read();
      const mine = await capture(emptyState(), cur.accounts, { at: now(), newId: randomId });
      const state = place(mine.state, mine.accounts.map((a) => a.id)), accounts = project(state);
      const text = await sealShared(auth.key, vault.kdf, state);
      const r = await commitAccounts(auth.ctx, auth.key, accounts, cur.revision, { ...cur.payload, sync: { conn, state, own: newEdits(emptyState(), state) } });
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
    const conn = connection(m);
    if (typeof m.sharedPassword !== "string" || !m.sharedPassword || [...m.sharedPassword].length > MAX_PASSWORD_LENGTH) throw new InputError("sync-password");
    const auth = await authorized(m.masterPassword);
    if ((await local.get("vault_previous")).vault_previous) throw new InputError("sync-previous"); // the new key could not open it
    const got = await transport.read(conn);
    if (!got) throw new InputError("sync-missing");
    const file = parseShared(got.text);
    const key = await deriveKey(m.sharedPassword, file.kdf);
    const shared = await openShared(key, file).catch((e) => { throw e.reason === "sync-decrypt" ? new InputError("sync-password") : e; });
    await transport.check(conn);
    return exclusive(async () => {
      const cur = await still(auth);
      const { info } = await join(shared, cur.accounts, { at: now(), newId: randomId });
      const p = { sessionId: auth.ctx.s.id, generation: auth.ctx.s.generation, revision: cur.revision, token: randomId(), expiresAt: now() + CONNECT_TTL_MS };
      p.conn = await encryptJson(key, conn, pendingAad(p));
      p.file = file; // still encrypted
      await patchSession(auth.ctx, { connectKey: key }); // non-extractable; ends with the session
      await session.set({ pendingConnect: p });
      const list = (names) => ({ count: names.length, names: names.slice(0, NAMES) });
      return { token: p.token, expiresAt: p.expiresAt, total: cur.accounts.length,
        incoming: list(info.incoming), added: list(info.added), both: list(info.both), review: list(info.review) };
    });
  }

  // Step 2: one write replaces the vault with the merged entries under the shared master password.
  function connect({ token }) {
    return exclusive(async () => {
      const ctx = await requireSession();
      const { pendingConnect: p } = await session.get("pendingConnect");
      const key = ctx.s.connectKey;
      await dropConnect(); // single use
      if (!p || !key || p.token !== token || p.sessionId !== ctx.s.id || p.generation !== ctx.s.generation || !(now() < p.expiresAt)) throw new InputError("sync-changed");
      const conn = await decryptJson(key, p.conn, pendingAad(p));
      const shared = await openShared(key, p.file);
      await recheck(ctx);
      const cur = await readVault(ctx);
      if (cur.revision !== p.revision || cur.payload.sync) throw new InputError("sync-changed");
      const { state, accounts } = await join(shared, cur.accounts, { at: now(), newId: randomId });
      const own = Object.keys(state.review).filter((rid) => !Object.hasOwn(shared.review, rid)).map((rid) => rid.split(":")[1]).filter((e) => e.startsWith("00000000-")); // join()
      const payload = { ...cur.payload, accounts, sync: { conn, state, own } };
      await local.remove("sync_status");
      const r = p.file.kdf.salt === ctx.s.generation // this device already uses the shared password
        ? await commitAccounts(ctx, ctx.s.key, accounts, cur.revision, payload)
        : await switchKey(ctx, { newKey: key, kdf: p.file.kdf, revision: cur.revision, payload });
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
      if (file.kdf.salt !== ctx.s.generation) throw new InputError("sync-password-changed");
      const shared = await openShared(ctx.s.key, file).catch((e) => { throw e.reason === "sync-decrypt" ? new InputError("sync-damaged") : e; });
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
      if (changed || !sameState(state, base)) {
        // The entry list is the same from revision `from` to `to`: an open page may go on with either (mutate()).
        const q = cur.payload.sync.quiet, quiet = moved ? undefined : { from: q?.to === cur.revision ? q.from : cur.revision, to: cur.revision + 1 };
        await commitAccounts(ctx, ctx.s.key, accounts, cur.revision, { ...cur.payload, sync: { conn, state, own, ...(quiet ? { quiet } : {}) } }, { activity: false });
      }
      return { changed, text: sameState(state, shared) ? null : await sealShared(ctx.s.key, file.kdf, state) };
    });
    // Written or refused: the next round looks again. Changed a moment ago: wait, then look again (webdav.js).
    if (step.text) await (got.settled ? transport.write(conn, step.text, got.tag) : transport.pause());
    return { changed: step.changed, done: !step.text };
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

  // One sync at a time; a request during a run is served by one more run afterwards.
  let running = null, again = false;
  function syncNow(options) {
    if (running) { again = true; return running; }
    running = run(options).finally(() => { running = null; });
    return running;
  }
  // Automatic runs: after the unlock and every change, when a CTA page is opened or comes back to the front
  // (syncWake), by alarm every 15 minutes, and one minute after a run that did not finish.
  // They never disturb: no session, no connection or an open preview means nothing happens;
  // after a refused login or a question to the user only "Sync now" tries again.
  const NEEDS_USER = ["sync-login", "sync-confirm-in", "sync-confirm-out", "sync-password-changed", "sync-missing", "sync-damaged", "sync-newer"];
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
      return { connected: true, host: new URL(conn.url).host, user: conn.user, at: st?.at ?? null, error: st?.error ?? null,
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
    kick,
    api: { syncInfo: info, syncCreate: create, syncPreview: preview, syncConnect: connect, syncCancel: cancel, syncWake: wake, syncNow, syncStop: stop, syncDecide: decide },
    args: {
      syncCreate: (m) => ({ address: s(m.address), user: s(m.user), appPassword: s(m.appPassword), masterPassword: s(m.masterPassword) }),
      syncPreview: (m) => ({ address: s(m.address), user: s(m.user), appPassword: s(m.appPassword), masterPassword: s(m.masterPassword), sharedPassword: s(m.sharedPassword) }),
      syncConnect: (m) => ({ token: s(m.token) }),
      syncNow: (m) => ({ confirmed: m.confirmed === true }),
      syncDecide: (m) => ({ rid: s(m.rid), restore: m.restore === true }),
    },
  };
}
