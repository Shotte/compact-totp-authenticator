// Background service: the only code that touches the session key, the vault and secrets.
// Storage areas and the clock are injected so the same code runs in Node tests.
//
// C2: the vault lives encrypted in storage.local (createVaultStore); the session in
// storage.session holds only the non-extractable key, its key generation and deadlines.
import { newSession, checkSession, touch } from "./session-policy.js";
import { totp } from "./totp.js";
import { MAX_URI_LENGTH } from "./otpauth.js";
import { decodeBase32 } from "./base32.js";
import * as acc from "./accounts.js";
import { planImport, planEntries, MAX_IMPORT_BYTES, MAX_IMPORT_ENTRIES } from "./legacy.js";
import { loadSettings, validateSettings } from "./settings.js";
import { createVaultStore, validateVault, isValidKdf, VaultError, MAX_CIPHERTEXT_LENGTH } from "./vault.js";
import { deriveKey, newKdf, checkNewPassword, normalizePassword, MAX_PASSWORD_LENGTH } from "./kdf.js";
import { parseExport, sealExport, openExport, plainExport, legacyExport, uriListExport, accountsFromPortable, sameAccounts,
  MAX_EXPORT_BYTES } from "./export.js";
import { newAesKey, encryptJson, decryptJson, toB64, fromB64 } from "./crypto.js";
import * as cv from "./codeview.js";
import { createSync } from "./sync.js";

// #25 V2: a checked replacement stays valid for at most this long (operator decision 2), and
// its sealed copy of the backup may not exceed this size in storage.session. #166: the same bound
// as a stored vault, so the copy of any vault CTA could store (and export) fits; both browsers
// allow about 10 MB in storage.session.
export const REPLACE_TTL_MS = 180_000;
export const MAX_STAGED_CHARS = MAX_CIPHERTEXT_LENGTH;
const replaceAad = (p) => `cta-replace-v2|${p.sessionId}|${p.generation}|${p.revision}|${p.tokenHash}|${p.createdAt}|${p.expiresAt}`;

export class LockedError extends Error {
  constructor(reason) { super(`locked:${reason}`); this.code = "locked"; this.reason = reason; }
}
export class ConflictError extends Error {
  constructor() { super("conflict"); this.code = "conflict"; }
}
// A write failed and storage cannot show whether it took effect (C4 review, decision 1).
export class OutcomeUnknownError extends Error {
  constructor() { super("unknown"); this.code = "unknown"; }
}

// Session levels (1.2, docs/S2-ARCHITECTURE-1.2.md §3). "none": no session needed; "any": a
// session of either level; "biometric": a biometric or a password session; everything else,
// including any command missing here, needs a password session (default deny).
export const LEVELS = Object.freeze({
  status: "none", setup: "none", unlock: "none", restore: "none", bioRequest: "none", bioUnlock: "none",
  lock: "any", activity: "any", getCodes: "biometric", getSecuritySettings: "biometric",
});
export const levelOf = (cmd) => LEVELS[cmd] ?? "password";
// After these the shared vault is synced: the unlock and every change of entries (#24).
const SYNC_AFTER = new Set(["unlock", "restore", "addAccount", "updateAccount", "deleteAccount", "moveAccount", "setFavorite", "importExport",
  "importApply", "replaceApply", "replaceAdd", "restorePrevious", "syncConnect", "syncDecide"]);
const CV_RECORDS = ["cv_store", "cv_wrap_pw", "cv_wrap_bio", "cv_sign"];
const MIN_MS = 60_000;
// The security settings (S2 §5). Authoritative in the vault payload once written; until then
// the plain values in storage.local apply, exactly as in 1.1.
const SECURITY_KEYS = ["autoLockMinutes", "idleLock", "idleLockMinutes"];
const pickSecurity = (o) => Object.fromEntries(SECURITY_KEYS.map((k) => [k, o[k]]));
function validSecurity(sec) {
  if (!sec || typeof sec !== "object") return null;
  const v = pickSecurity(validateSettings(sec));
  return SECURITY_KEYS.every((k) => v[k] === sec[k]) ? v : null; // never repaired into other values
}
// The authenticated security block of a vault payload or code-view store, or null (missing or
// malformed: 1.1 behaviour, biometrics disabled; S2 §5, R-4).
function vaultSecurity(payload) {
  const v = validSecurity(payload?.security);
  if (!v) return null;
  const b = payload.security.biometric;
  const ok = b && typeof b.credentialId === "string" && /^[\w-]{1,1400}$/.test(b.credentialId) && /^[0-9a-f]{64}$/.test(b.spki);
  return { ...v, biometric: ok ? { credentialId: b.credentialId, spki: b.spki } : null };
}
// The code-view copy (S2 §2): what the biometric view needs, nothing for administration.
const reviewCount = (payload) => Object.keys(payload.sync?.state.review ?? {}).length; // open sync conflicts (#24)
const storeContent = (payload) => ({
  review: reviewCount(payload),
  accounts: payload.accounts.map(({ id, name, url, secret, algorithm, digits, period, favorite }) =>
    ({ id, name, url, secret, algorithm, digits, period, favorite: favorite === true })),
  security: payload.security,
});
function b64Bytes(v, n) {
  try { const b = typeof v === "string" && v.length <= 4 * Math.ceil(n / 3) ? fromB64(v) : null; return b?.length === n ? b : null; }
  catch { return null; }
}

async function sha256(text) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function createService({ session, local, alarms, now = Date.now,
  randomId = () => crypto.randomUUID(), onPolicy = () => {}, transport = null }) {
  const startedAt = now();
  const store = createVaultStore(local);
  // Bumped synchronously by lock/unlock/password change. An operation that started under
  // another epoch must not write or return anything, even if storage still looks valid.
  let epoch = 0;
  let chain = Promise.resolve();
  // The binding of the last import preview (C5, I6; operator feedback 01): session id, vault
  // revision and SHA-256 of the file text. No file text and no secret. Kept in storage.session
  // ("pendingImport") so that an event-page suspension between preview and apply (Firefox:
  // after about 30 s idle) does not turn a valid import into a false conflict. The page sends
  // the file text again with importApply; its hash must match. Dropped on apply, cancel, any
  // failed apply except a fixable input error, the next preview, and every session end:
  // wipe() (lock, expiry, idle lock, password change, changed key generation, damaged vault)
  // and startSession() (new session).
  const dropPending = () => session.remove("pendingImport");
  const loadPending = async () => (await session.get("pendingImport")).pendingImport ?? null;
  // The checked vault replacement (#25 V2, docs/PLAN-25-REPLACE-V2.md). storage.session holds
  // "pendingReplace": the bindings (session id, key generation, revision, SHA-256 of the
  // page's single-use token, creation and expiry time) and the backup's accounts sealed with
  // a fresh random non-extractable key. That key lives only in the session record
  // ("replaceKey"), so every lock or session end destroys it together with the session key,
  // whether or not "pendingReplace" itself was removed yet. No password, no derived key and
  // no plaintext entry is kept.
  const dropReplace = () => dropSealed("pendingReplace", "replaceKey");
  const dropConnect = () => dropSealed("pendingConnect", "connectKey"); // the same for a shared vault preview (#24)
  async function dropSealed(record, keyName) {
    const e = epoch;
    await session.remove(record);
    const { session: s } = await session.get("session");
    if (!s?.[keyName] || e !== epoch) return; // a lock meanwhile removed the whole session
    const { [keyName]: _drop, ...rest } = s;
    await session.set({ session: rest }); // no await between the epoch check and this write
  }
  // Expired (or from the future: the clock moved back) never counts, on any read.
  const loadReplace = async () => {
    const p = (await session.get("pendingReplace")).pendingReplace ?? null;
    const t = now();
    return p && Number.isFinite(p.expiresAt) && p.createdAt <= t && t < p.expiresAt ? p : null;
  };
  const exclusive = (fn) => { const run = chain.then(fn); chain = run.catch(() => {}); return run; };

  async function wipe() {
    epoch++;
    await session.remove(["session", "pendingImport", "pendingReplace", "pendingConnect"]);
    await alarms.clear("autolock");
  }

  // The enforced lock policy: the session's authenticated security settings (vault or signed
  // code-view store), otherwise the plain settings (1.1 behaviour, no vault.security yet).
  async function policy(s) {
    return s?.security ?? pickSecurity(await loadSettings(local));
  }

  // level "password": K_pw (+ K_cv, K_sign when enrolled); "biometric": K_cv, decrypt only.
  async function startSession(key, generation, extra = {}) {
    epoch++;
    await session.remove(["pendingImport", "pendingReplace", "pendingConnect"]);
    const { autoLockMinutes } = await policy(extra);
    const s = { ...newSession(key, now(), autoLockMinutes * MIN_MS), id: randomId(), generation, level: "password", ...extra };
    await session.set({ session: s });
    await alarms.create("autolock", { when: s.deadline });
    try { await onPolicy(); } catch { /* idle detection interval only */ }
  }

  // Gate: every sensitive operation starts here (B0-2). Fails closed and wipes. A session below
  // the required level is refused without being ended (1.2 §3); a record without a level is a
  // 1.1 password session.
  async function requireSession(level = "password") {
    const e = epoch;
    const { session: s } = await session.get("session");
    const state = checkSession(s, now());
    if (state !== "ok") {
      if (s) await wipe();
      throw new LockedError(state);
    }
    if (e !== epoch) throw new LockedError("changed");
    if (level === "password" && (s.level ?? "password") !== "password") throw new LockedError("password-required");
    return { s, e };
  }

  // Patches the running session record (no await between the epoch check and the write).
  async function patchSession(ctx, patch) {
    const { session: cur } = await session.get("session");
    if (ctx.e !== epoch || cur?.id !== ctx.s.id) throw new LockedError("changed");
    await session.set({ session: { ...cur, ...patch } });
    Object.assign(ctx.s, patch);
  }

  // After every vault commit of a password session with enrolment: rebuild and sign cv_store,
  // then verify it by reading it back (S2 §6). A failure never fails the commit: the store is
  // removed (stale) and rebuilt at the next password session; biometrics are unavailable meanwhile.
  async function refreshStore(ctx, revision, payload) {
    if (!ctx.s.cvKey || !vaultSecurity(payload)?.biometric) return;
    try {
      const st = await cv.sealStore({ cvKey: ctx.s.cvKey, signKey: ctx.s.signKey, spki: ctx.s.spki,
        vaultRevision: revision, createdAt: now(), content: storeContent(payload) });
      await local.set({ cv_store: st });
      const { cv_store: back } = await local.get("cv_store");
      await cv.openStore({ cvKey: ctx.s.cvKey, publicKey: ctx.s.publicKey, store: back });
    } catch {
      try { await local.remove("cv_store"); } catch { /* the stale store fails its checks anyway */ }
    }
  }

  // Password session start: the vault's anchor decides (S2 §4). Never blocks the password path:
  // any failure removes the code-view records (biometrics off until re-enabled) and the session
  // continues without K_cv.
  async function attachCodeView(ctx, payload, revision) {
    const anchor = vaultSecurity(payload)?.biometric;
    const recs = await local.get(CV_RECORDS);
    if (!anchor) { if (Object.keys(recs).length) await local.remove(CV_RECORDS); return; }
    let keys;
    try {
      if (recs.cv_wrap_bio?.credentialId !== anchor.credentialId) throw new Error("anchor");
      keys = await cv.openPw({ pwKey: ctx.s.key, generation: ctx.s.generation, spki: anchor.spki, records: recs });
    } catch { await local.remove(CV_RECORDS); return; }
    await patchSession(ctx, keys);
    if (recs.cv_store?.vaultRevision !== revision) await refreshStore(ctx, revision, payload);
  }

  // Start of a password session from an opened vault (unlock, restore).
  async function passwordSession(key, r) {
    const { vault } = await store.read();
    const security = vaultSecurity(r.payload);
    await startSession(key, vault.kdf.salt, security ? { security } : {});
    if (security) {
      // The plain copy is for display and for 1.1 after a downgrade; it never weakens anything.
      const plain = await loadSettings(local);
      if (SECURITY_KEYS.some((k) => plain[k] !== security[k])) await local.set({ settings: { ...plain, ...pickSecurity(security) } });
    }
    const ctx = await requireSession();
    await attachCodeView(ctx, r.payload, r.revision);
  }

  // A shorter auto-lock time applies to the running session at once, measured from the last
  // activity; a longer one only from the next qualifying activity (C3.1).
  async function shorten(e, timeoutMs) {
    const { session: s } = await session.get("session");
    if (!s) return;
    if (checkSession(s, now()) !== "ok") { await wipe(); return; }
    if (timeoutMs >= s.timeoutMs) return;
    const next = { ...s, timeoutMs, deadline: s.lastActivity + timeoutMs };
    if (checkSession(next, now()) !== "ok") { await wipe(); return; }
    if (e !== epoch) return; // locked or re-unlocked meanwhile
    await session.set({ session: next });
    await alarms.create("autolock", { when: next.deadline });
  }

  // Biometric session: the signed code-view store, checked against the key anchored at unlock.
  async function readCodeView(ctx) {
    const { cv_store: st } = await local.get("cv_store");
    let content;
    try { content = await cv.openStore({ cvKey: ctx.s.key, publicKey: ctx.s.publicKey, store: st }); } catch { content = null; }
    if (!Array.isArray(content?.accounts)) { await wipe(); throw new LockedError("codeview"); }
    return { revision: st.vaultRevision, accounts: content.accounts, asOf: st.createdAt, review: content.review };
  }

  async function recheck({ s, e }) {
    const cur = await requireSession(s.level === "biometric" ? "biometric" : "password");
    if (e !== epoch || cur.s.id !== s.id) throw new LockedError("changed");
    return cur;
  }

  // Opens the vault with the session key. A different key generation (password changed
  // elsewhere) or a vault that no longer opens locks the session: no stale key keeps working.
  async function readVault(ctx) {
    let r;
    try { r = await store.load(ctx.s.key); } catch { r = null; }
    if (r?.status !== "ok") { await wipe(); throw new LockedError("vault"); }
    const { vault } = await store.read();
    if (vault?.kdf?.salt !== ctx.s.generation) { await wipe(); throw new LockedError("generation"); }
    return { revision: r.revision, accounts: r.payload.accounts, payload: r.payload };
  }

  // Qualifying user activity. A changed auto-lock setting takes effect here (C3.1).
  async function activity(ctx) {
    const { session: s } = await session.get("session");
    const { autoLockMinutes } = await policy(s);
    const next = s && s.id === ctx.s.id ? touch(s, now(), autoLockMinutes * MIN_MS) : null;
    if (!next || ctx.e !== epoch) { await wipe(); throw new LockedError("expired"); }
    await session.set({ session: next });
    await alarms.create("autolock", { when: next.deadline });
  }

  // The one write path for account changes and restore (C4 review, decision 1). Three
  // outcomes: rejected before the write (throws; nothing written), committed
  // ({ revision, locked }), or unknown (OutcomeUnknownError). A lock that arrives during or
  // after a committed write is reported as locked: true next to the result; the session stays
  // locked and the write is never rolled back or repeated.
  // `base` is the payload the change started from: its other fields (1.2: `security`) are kept,
  // so no write path drops them (S2 §2, R-5).
  // `activity: false` (settings writes): the session is checked but never extended (C3.1).
  async function commitAccounts(ctx, key, accounts, expectedRevision, base, { activity: isActivity = true } = {}) {
    if (!base || typeof base !== "object") throw new TypeError("commitAccounts: base payload required");
    if (ctx.e !== epoch) throw new LockedError("changed"); // no await between this and the write
    const payload = { ...base, accounts };
    let revision;
    try { revision = await store.commit(key, payload, { expectedRevision }); }
    catch (e) {
      if (e instanceof VaultError && e.reason === "conflict") throw new ConflictError();
      if (e instanceof VaultError && e.reason === "auth") throw e; // refused before any write
      revision = await reconcile(key, accounts, expectedRevision, e);
    }
    await refreshStore(ctx, revision, payload);
    let locked = false;
    try { if (isActivity) await activity(ctx); else await recheck(ctx); } catch {
      locked = true;
      try { await wipe(); } catch { /* storage gone; the gate still fails closed */ }
    }
    return { revision, locked };
  }

  // After a failed commit the store has rolled back, but the rollback can fail as well, so
  // storage decides: old revision = not written, new revision with exactly these accounts =
  // written, anything else = unknown.
  async function reconcile(key, accounts, expectedRevision, error) {
    let r;
    try { r = await store.load(key); } catch { r = null; }
    if (r?.status === "ok" && r.revision === expectedRevision) throw error;
    if (r?.status === "ok" && r.revision === expectedRevision + 1
      && JSON.stringify(r.payload.accounts) === JSON.stringify(accounts)) return r.revision;
    throw new OutcomeUnknownError();
  }

  function mutate(expectedRevision, change) {
    return exclusive(async () => {
      const ctx = await requireSession();
      const { revision, accounts, payload } = await readVault(ctx);
      // A sync that stored only its own state left the list as the page knows it (sync.js, "quiet").
      const q = payload.sync?.quiet;
      if (revision !== expectedRevision && !(q?.to === revision && expectedRevision >= q.from && expectedRevision < revision)) throw new ConflictError();
      const next = change(accounts);
      await recheck(ctx);
      return commitAccounts(ctx, ctx.s.key, next, revision, payload);
    });
  }

  // KDF parameters for unlocking: from the current vault header, or – if that header is
  // unreadable – from a structurally valid copy. Untrusted until a ciphertext authenticates.
  function unlockKdf(state) {
    for (const v of [state.vault, state.backup, state.staged]) {
      try { validateVault(v); return v.kdf; } catch { /* next */ }
    }
    return null;
  }

  async function passwordToKey(password) {
    if (typeof password !== "string" || !password || [...password].length > MAX_PASSWORD_LENGTH) {
      throw new acc.InputError("password");
    }
    const state = await store.read();
    const kdf = unlockKdf(state);
    // Stored copies without one readable header are damaged, not missing (issue #8).
    if (!kdf || !isValidKdf(kdf)) throw new acc.InputError(state.vault || state.backup || state.staged ? "damaged" : "no-vault");
    try { return await deriveKey(password, kdf); } // bounded parameters validated before PBKDF2 (C2-A1)
    catch { throw new acc.InputError("unlock"); }
  }

  // Fresh password verification for sensitive operations (C3.3), e.g. the C4 export.
  // Requires a valid session AND the password: the key is derived anew from the password
  // and must open the CURRENT vault of the session's key generation. The session key is
  // never consulted, so holding an unlocked session is not enough. A wrong password does
  // not write and does not lock. Call it inside exclusive(); returns the verified state.
  async function authorizeSensitive(password) {
    const ctx = await requireSession();
    if (typeof password !== "string" || !password || [...password].length > MAX_PASSWORD_LENGTH) {
      throw new acc.InputError("current-password");
    }
    const { vault } = await store.read();
    try { validateVault(vault); } catch { await wipe(); throw new LockedError("vault"); }
    if (vault.kdf.salt !== ctx.s.generation) { await wipe(); throw new LockedError("generation"); }
    let key, r;
    try { key = await deriveKey(password, vault.kdf); r = await store.load(key); } catch { r = null; }
    await recheck(ctx); // lock, expiry or re-unlock during PBKDF2 aborts the operation
    if (r?.status !== "ok") throw new acc.InputError("current-password");
    const cur = await store.read();
    if (cur.vault?.kdf?.salt !== ctx.s.generation || r.revision !== cur.vault.revision) {
      throw new LockedError("changed");
    }
    return { ctx, key, revision: r.revision, payload: r.payload };
  }

  // Opens an encrypted backup with its export password (#25). Bounded parsing before any
  // PBKDF2; a wrong password and a damaged file are indistinguishable (AES-GCM).
  async function openBackup(text, password) {
    if (typeof password !== "string" || !password || [...password].length > MAX_PASSWORD_LENGTH) {
      throw new acc.InputError("password");
    }
    const file = parseExport(text);
    let payload;
    try { payload = await openExport(await deriveKey(password, file.kdf), file); }
    catch (e) { if (e.reason === "payload") throw e; throw new acc.InputError("import-decrypt"); }
    return accountsFromPortable(payload.accounts, randomId);
  }

  // BR1: the decrypted backup accounts as import entries (background only).
  const backupEntries = (incoming) => incoming.map((a) => ({ name: a.name, key: a.secret, url: a.url,
    params: { algorithm: a.algorithm, digits: a.digits, period: a.period }, ...(a.favorite === true ? { favorite: true } : {}) }));
  // BR1 (A-R1): appends the chosen candidates of a plan; selected: the row indexes the user ticked
  // (undefined = every importable row, the 1.1 behaviour of importApply). Names for rows without
  // one come from the page and are validated like manual entry. Favorites stay grouped first.
  // max: the 1,000-entry limit of files from other sources; CTA's own backups have none (#166).
  function appendSelected(accounts, candidates, selected, names, max = Infinity) {
    const chosen = selected === undefined ? candidates : candidates.filter((c) => selected.has(c.index));
    if (!chosen.length) throw new acc.InputError("import-nothing");
    let next = accounts;
    for (const c of chosen) {
      const { index, needsName, favorite, ...fields } = c;
      const name = needsName ? names[index] : fields.name;
      if (needsName && (typeof name !== "string" || !name.trim())) throw new acc.InputError("import-name");
      next = acc.addAccount(next, { ...fields, name }, randomId()); // validated like manual entry
      if (favorite) next[next.length - 1] = { ...next[next.length - 1], favorite: true };
    }
    if (next.length > max) throw new acc.InputError("import-too-many");
    return { next: acc.groupFavorites(next), imported: chosen.length };
  }

  // What a replacement changes, without secrets: counts and names. Identity is the
  // normalized secret, as for duplicates in the import (the name never proves identity).
  const LIST_MAX = 20;
  function replaceSummary(current, incoming) {
    const key = (a) => `${a.secret}|${a.algorithm}|${a.digits}|${a.period}`;
    const inBackup = new Set(incoming.map(key)), inCurrent = new Set(current.map(key));
    const onlyCurrent = current.filter((a) => !inBackup.has(key(a))).map((a) => a.name);
    const onlyBackup = incoming.filter((a) => !inCurrent.has(key(a))).map((a) => a.name);
    return {
      currentCount: current.length, backupCount: incoming.length,
      inBoth: incoming.length - onlyBackup.length,
      onlyCurrent: { count: onlyCurrent.length, names: onlyCurrent.slice(0, LIST_MAX) },
      onlyBackup: { count: onlyBackup.length, names: onlyBackup.slice(0, LIST_MAX) },
    };
  }

  // Replaces the vault contents with `next` after the authorization checks of the caller.
  // A populated vault is first copied (vault_previous, verified); then the one write path
  // commitAccounts with its truthful outcomes. A failure before the commit, or a commit the
  // store rolled back, changed nothing ("replace-failed"); an unresolved one is "unknown".
  async function replaceContents(auth, next, revision) {
    const populated = auth.payload.accounts.length > 0;
    if (auth.ctx.e !== epoch) throw new LockedError("changed");
    if (populated) {
      try { await store.keepPrevious(auth.key, revision, now()); }
      catch (e) {
        if (e instanceof VaultError && e.reason === "conflict") throw new ConflictError();
        throw new acc.InputError("replace-failed"); // the vault itself was not touched
      }
    }
    let r;
    try { r = await commitAccounts(auth.ctx, auth.key, next, revision, auth.payload); }
    catch (e) {
      if (e instanceof VaultError) throw new acc.InputError("replace-failed"); // reconciled: not written
      throw e;
    }
    return { ...r, replaced: next.length, previous: auth.payload.accounts.length, keptPrevious: populated };
  }

  // K_cv and K_sign move to the new K_pw (S2 §6); cv_wrap_bio stays valid. A failure only costs
  // biometrics (re-enable needed), never the new password.
  async function rewrapCodeView(payload, oldKey, newKey, oldGeneration, newGeneration) {
    const anchor = vaultSecurity(payload)?.biometric;
    if (!anchor) return;
    try {
      const recs = await local.get(["cv_wrap_pw", "cv_sign"]);
      await local.set(await cv.rewrap({ oldKey, newKey, oldGeneration, newGeneration, spki: anchor.spki, records: recs }));
    } catch { await local.remove(CV_RECORDS); }
  }

  async function checkChange(next, confirm, discardPrevious) {
    const p = checkNewPassword(next, confirm ?? "");
    // A kept previous vault (#25) belongs to the old password and is dropped by the
    // rotation. Never silently: the user must have been told and agreed (review B).
    if ((await local.get("vault_previous")).vault_previous && discardPrevious !== true) throw new acc.InputError("previous-exists");
    return p;
  }

  // Shared vault (#24): this device moves to the key of the shared master password, together with the
  // merged entries, in one rotation. Locked first, like a password change; both keys were verified.
  async function switchKey(ctx, { newKey, kdf, revision, payload }) {
    const { key: oldKey, generation } = ctx.s;
    if (ctx.e !== epoch) throw new LockedError("changed");
    await wipe();
    let r;
    try { r = await store.rotate(oldKey, newKey, { expectedRevision: revision, kdf, replace: payload }); }
    catch (e) { if (e instanceof VaultError && e.reason === "conflict") throw new ConflictError(); throw e; }
    await rewrapCodeView(payload, oldKey, newKey, generation, kdf.salt);
    await passwordSession(newKey, { payload, revision: r.revision });
    return { revision: r.revision, locked: false };
  }
  const sync = transport && createSync({ transport, store, session, local, alarms, now, randomId, exclusive, requireSession, recheck,
    readVault, commitAccounts, patchSession, dropConnect, authorizeSensitive, switchKey, lock: wipe });

  const api = {
    ...sync?.api,
    async status() {
      const { session: s } = await session.get("session");
      const valid = checkSession(s, now()) === "ok"; // read-only; sensitive commands wipe via the gate
      const st = await store.read();
      const { cv_wrap_bio: bio } = await local.get("cv_wrap_bio"); // a hint for the UI, not a check
      return { initialized: !!(st.vault || st.backup || st.staged), unlocked: valid, startedAt,
        level: valid ? s.level ?? "password" : null, bioEnrolled: !!bio?.credentialId };
    },

    setup({ password, confirm }) {
      return exclusive(async () => {
        const p = checkNewPassword(password, confirm ?? ""); // confirmation is mandatory
        const kdf = newKdf();
        const key = await deriveKey(p, kdf);
        try { await store.create(key, { accounts: [] }, { kdf }); }
        catch (e) { if (e instanceof VaultError && e.reason === "exists") throw new acc.InputError("exists"); throw e; }
        await startSession(key, kdf.salt);
        return { unlocked: true };
      });
    },

    // Wrong password and damaged vault are indistinguishable; both report "unlock" and
    // never write. A damaged vault with a verifiable same-generation copy reports
    // recoverable (no session, no write); restore() needs explicit confirmation.
    unlock({ password }) {
      return exclusive(async () => {
        const key = await passwordToKey(password);
        let r;
        // A structurally unreadable vault ("corrupt") is a fact about storage that does not
        // depend on the password, so it is reported as "damaged" for any password. A vault
        // whose ciphertext fails with an intact header stays "unlock": wrong password and
        // damage cannot be told apart there.
        try { r = await store.load(key); } catch (e) {
          throw new acc.InputError(e instanceof VaultError && e.reason === "corrupt" ? "damaged" : "unlock");
        }
        if (!r) throw new acc.InputError("no-vault");
        // Unreadable header plus an openable copy: restoring an unverified generation stays
        // disabled (issue #8), so the only safe way is an encrypted export. Same answer as
        // "corrupt", so the response does not reveal whether the password was right.
        if (r.status === "recoverable" && !r.generationVerified) throw new acc.InputError("damaged");
        if (r.status === "recoverable") {
          return { unlocked: false, recoverable: true, damage: r.damage, generationVerified: r.generationVerified };
        }
        await passwordSession(key, r);
        return { unlocked: true };
      });
    },

    // Explicit, confirmed recovery (same key generation only). The unverified-generation
    // path stays disabled (issue #8); unlock reports such a vault as "damaged" instead.
    restore({ password, confirmed }) {
      return exclusive(async () => {
        if (confirmed !== true) throw new acc.InputError("confirmation");
        const key = await passwordToKey(password);
        try { await store.restoreBackup(key); } catch { throw new acc.InputError("restore"); }
        let r;
        try { r = await store.load(key); } catch { r = null; }
        if (r?.status !== "ok") throw new acc.InputError("restore");
        await passwordSession(key, r);
        return { unlocked: true };
      });
    },

    async lock() { await wipe(); return { unlocked: false }; },

    activity() {
      return exclusive(async () => { await activity(await requireSession("biometric")); return {}; });
    },

    // Password change: requires a valid session AND the current password (re-derived from
    // the vault header). On success the session is locked (C2-A3): no key of the old
    // generation stays usable; the user unlocks again with the new password. On failure the
    // session is locked too, so it never looks unlocked while the vault state is uncertain.
    // Connected to a shared vault: the shared file changes with it (sync.js, rekey).
    async changePassword({ current, next, confirm, discardPrevious }) {
      if (sync && await exclusive(async () => {
        const { payload } = await readVault(await requireSession());
        if (payload.sync) await checkChange(next, confirm, discardPrevious);
        return !!payload.sync;
      })) return sync.changePassword({ current, next });
      return exclusive(async () => {
        const ctx = await requireSession();
        const p = await checkChange(next, confirm, discardPrevious);
        const { revision, payload } = await readVault(ctx);
        if (payload.sync) throw new ConflictError(); // connected since the check above
        // Lock before any key work: operations racing the change can no longer use the
        // old session key (their re-check fails); the user unlocks again afterwards.
        await wipe();
        const oldKey = await passwordToKey(current);
        const kdf = newKdf();
        const newKey = await deriveKey(p, kdf);
        try {
          await store.rotate(oldKey, newKey, { expectedRevision: revision, kdf });
        } catch (e) {
          if (e instanceof VaultError && e.reason === "auth") throw new acc.InputError("current-password");
          if (e instanceof VaultError && e.reason === "conflict") throw new ConflictError();
          throw e;
        }
        await rewrapCodeView(payload, oldKey, newKey, ctx.s.generation, kdf.salt);
        return { locked: true };
      });
    },

    // Codes only; secrets never leave this function.
    // Password session: from the vault. Biometric session: from the signed code-view store,
    // read-only, with its age (S2 §6 freshness).
    async getCodes() {
      const ctx = await requireSession("biometric");
      const bio = ctx.s.level === "biometric";
      const { revision, accounts, asOf, ...r } = bio ? await readCodeView(ctx) : await readVault(ctx);
      const review = (bio ? r.review : reviewCount(r.payload)) || 0; // a count only
      const time = now();
      const codes = await Promise.all(accounts.map(async (a) => {
        const { code, validUntil } = await totp(decodeBase32(a.secret),
          { time, period: a.period, digits: a.digits, algorithm: a.algorithm });
        return { id: a.id, name: a.name, url: a.url, period: a.period, ...(a.favorite === true ? { favorite: true } : {}), code, validUntil };
      }));
      await recheck(ctx);
      return { revision, codes, review, ...(bio ? { level: "biometric", asOf } : { level: "password" }) };
    },

    async listAccounts() {
      const ctx = await requireSession();
      const { revision, accounts } = await readVault(ctx);
      await recheck(ctx);
      return { revision, accounts: accounts.map(acc.publicView) };
    },

    // QR preview: is this TOTP configuration already stored? Answers with the stored name only.
    async findAccount({ account }) {
      const ctx = await requireSession();
      const { accounts } = await readVault(ctx);
      await recheck(ctx);
      return { name: acc.findDuplicate(accounts, account)?.name ?? null };
    },

    // warnings: ["short-secret"] for a weak but valid secret (shared policy, accounts.js).
    async addAccount({ account, revision }) {
      const r = await mutate(revision, (list) => acc.addAccount(list, account, randomId()));
      return { ...r, warnings: acc.secretWarnings(account?.secret) };
    },
    async updateAccount({ id, patch, revision }) {
      const r = await mutate(revision, (list) => acc.updateAccount(list, id, patch));
      return { ...r, warnings: patch?.secret ? acc.secretWarnings(patch.secret) : [] };
    },
    deleteAccount({ id, revision }) {
      return mutate(revision, (list) => acc.deleteAccount(list, id));
    },
    moveAccount({ id, toIndex, revision }) {
      return mutate(revision, (list) => acc.moveAccount(list, id, toIndex));
    },
    // U1: password session only (default level), like every vault write (S2 §3, R-7).
    setFavorite({ id, favorite, revision }) {
      return mutate(revision, (list) => acc.setFavorite(list, id, favorite));
    },

    // Export (C4): valid session + fresh master password (authorizeSensitive) for every
    // export. "encrypted" needs a NEW export password (confirmed, different from the master
    // password unless useMasterPassword is chosen explicitly); "plain" and "legacy" need
    // confirmed === true. The encrypted file is decrypted again with a fresh derivation
    // before it is handed out (self-check). Only the file text leaves the background.
    exportVault({ password, kind, exportPassword, confirm, useMasterPassword, confirmed }) {
      return exclusive(async () => {
        let exportPw = null;
        if (kind === "encrypted") {
          if (!useMasterPassword) {
            exportPw = checkNewPassword(exportPassword, confirm ?? "");
            if (typeof password === "string" && exportPw === normalizePassword(password)) {
              throw new acc.InputError("export-password-same");
            }
          }
        } else if (kind === "plain" || kind === "legacy" || kind === "uris") {
          if (confirmed !== true) throw new acc.InputError("confirmation");
        } else throw new acc.InputError("kind");
        const auth = await authorizeSensitive(password);
        const { accounts } = auth.payload;
        const exportTime = now();
        const exportedAt = new Date(exportTime).toISOString();
        let file;
        if (kind === "encrypted") {
          const pw = exportPw ?? password;
          const kdf = newKdf();
          const text = JSON.stringify(await sealExport(await deriveKey(pw, kdf), kdf, accounts, exportedAt), null, 2);
          let verified = false;
          try {
            const back = parseExport(text);
            verified = sameAccounts((await openExport(await deriveKey(pw, back.kdf), back)).accounts, accounts);
          } catch { /* reported below */ }
          if (!verified) throw new acc.InputError("export-verify"); // no file is handed out
          file = { name: `cta-export-${exportedAt.slice(0, 10)}.json`, text };
        } else if (kind === "plain") {
          file = { name: `cta-plaintext-${exportedAt.slice(0, 10)}.json`, text: JSON.stringify(plainExport(accounts, exportedAt), null, 2) };
        } else if (kind === "uris") {
          file = { name: `cta-otpauth-links-${exportedAt.slice(0, 10)}.txt`, text: uriListExport(accounts) };
        } else {
          file = { name: "totp.json", text: JSON.stringify(legacyExport(accounts), null, 2) };
        }
        await recheck(auth.ctx); // lock or expiry during the export work: nothing is returned
        // Backup reminder (#106): handing out the file is no proof it was saved, so nothing is
        // recorded here; the page records this mark only after the user confirms the save.
        const r = { fileName: file.name, text: file.text, count: accounts.length };
        if (kind === "encrypted") r.backup = { exportedAt: exportTime, revision: auth.revision };
        return r;
      });
    },

    // Restore of a cta-export into an EMPTY vault (C4.4, C4 review). A persistent,
    // security-sensitive write, so it needs: a valid session and the destination's master
    // password, freshly verified (authorizeSensitive); the separate export password must
    // decrypt and authenticate the file and every account must validate; the destination
    // must still be empty and at the verified revision right before the single commit.
    // Wrong export password and modified file both report "import-decrypt"; nothing is
    // written on any failure.
    importExport({ text, password, masterPassword }) {
      return exclusive(async () => {
        if (typeof password !== "string" || !password || [...password].length > MAX_PASSWORD_LENGTH) {
          throw new acc.InputError("password");
        }
        const file = parseExport(text); // bounded, before any PBKDF2
        const auth = await authorizeSensitive(masterPassword);
        if (auth.payload.accounts.length) throw new acc.InputError("vault-not-empty");
        let payload;
        try { payload = await openExport(await deriveKey(password, file.kdf), file); }
        catch (e) { if (e.reason === "payload") throw e; throw new acc.InputError("import-decrypt"); }
        const next = accountsFromPortable(payload.accounts, randomId);
        await recheck(auth.ctx); // lock, expiry or re-unlock during PBKDF2 aborts
        const current = await readVault(auth.ctx); // another writer may have changed the vault
        if (current.revision !== auth.revision || current.accounts.length) throw new ConflictError();
        // Same write path and outcome reporting as account changes: a lock during the reads
        // above aborts without writing; a lock during the commit reports locked: true.
        const r = await commitAccounts(auth.ctx, auth.key, next, auth.revision, auth.payload);
        return { ...r, imported: next.length };
      });
    },

    // Restore or replace from an encrypted backup (#25 V2), check: the master password (fresh
    // proof against the current vault) and the export password are verified once, here. The
    // backup's accounts are sealed with a new random key kept in the session record; the page
    // receives a single-use token that alone authorizes replaceApply for REPLACE_TTL_MS. Not
    // an activity: a check never extends the session.
    replacePreview({ text, password, masterPassword }) {
      return exclusive(async () => {
        await dropReplace();
        const auth = await authorizeSensitive(masterPassword);
        const incoming = await openBackup(text, password);
        await recheck(auth.ctx); // lock, expiry or re-unlock during PBKDF2 aborts
        const { revision, accounts } = await readVault(auth.ctx);
        if (revision !== auth.revision) throw new ConflictError();
        const token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
        const createdAt = now();
        const pending = { sessionId: auth.ctx.s.id, generation: auth.ctx.s.generation, revision,
          tokenHash: await sha256(token), createdAt, expiresAt: createdAt + REPLACE_TTL_MS, backupCount: incoming.length };
        const replaceKey = await newAesKey();
        pending.staged = await encryptJson(replaceKey, incoming, replaceAad(pending));
        if (pending.staged.ct.length > MAX_STAGED_CHARS) throw new acc.InputError("replace-too-large");
        const { session: cur } = await session.get("session");
        if (auth.ctx.e !== epoch || cur?.id !== auth.ctx.s.id) throw new LockedError("changed");
        await session.set({ session: { ...cur, replaceKey }, pendingReplace: pending }); // no await since the epoch check
        await alarms.create("replace-expiry", { when: pending.expiresAt });
        const { vault_previous: kept } = await local.get("vault_previous");
        const { rows, counts } = planEntries(backupEntries(incoming), accounts); // BR1 selection preview, no secrets
        return { token, expiresAt: pending.expiresAt, revision, rows, counts, ...replaceSummary(accounts, incoming),
          keptCopy: kept ? { exists: true, replacedAt: kept.replacedAt } : { exists: false } };
      });
    },

    // Replace: only the token. It is consumed first (single use, whatever happens next); then
    // every binding must still hold: same session and key generation, token, not expired,
    // the sealed copy opens with its key and bindings, and the vault is still at the checked
    // revision. The write itself is the existing path: verified previous copy, one commit,
    // truthful outcome. The destination keeps its master password and key generation.
    replaceApply({ token }) {
      return exclusive(async () => {
        const ctx = await requireSession();
        const raw = (await session.get("pendingReplace")).pendingReplace ?? null;
        const pending = await loadReplace();
        const key = ctx.s.replaceKey;
        await dropReplace();
        if (raw && !pending) throw new acc.InputError("replace-expired");
        if (!pending || !key || pending.sessionId !== ctx.s.id || pending.generation !== ctx.s.generation
          || typeof token !== "string" || await sha256(token) !== pending.tokenHash) throw new ConflictError();
        let next;
        try { next = await decryptJson(key, pending.staged, replaceAad(pending)); } catch { throw new ConflictError(); }
        if (!Array.isArray(next) || next.length !== pending.backupCount) throw new ConflictError();
        await recheck(ctx);
        const current = await readVault(ctx); // another writer may have changed the vault
        if (current.revision !== pending.revision) throw new ConflictError();
        const t = now(); // once more right before the write: the work above takes time
        if (!(pending.createdAt <= t && t < pending.expiresAt)) throw new acc.InputError("replace-expired");
        return replaceContents({ ctx, key: ctx.s.key, payload: current.payload }, next, pending.revision);
      });
    },

    // BR1 (#17): instead of replacing, append the ticked accounts of the checked backup. Same
    // token rules as replaceApply (single use, same session and key generation, not expired,
    // sealed copy opens, vault still at the checked revision); the master password and the
    // export password were verified by the check (D-I2). Append-only: existing accounts are
    // never changed; duplicates and conflicts are never importable (D-I1).
    replaceAdd({ token, selected, names }) {
      return exclusive(async () => {
        const ctx = await requireSession();
        const raw = (await session.get("pendingReplace")).pendingReplace ?? null;
        const pending = await loadReplace();
        const key = ctx.s.replaceKey;
        await dropReplace();
        if (raw && !pending) throw new acc.InputError("replace-expired");
        if (!pending || !key || pending.sessionId !== ctx.s.id || pending.generation !== ctx.s.generation
          || typeof token !== "string" || await sha256(token) !== pending.tokenHash) throw new ConflictError();
        let incoming;
        try { incoming = await decryptJson(key, pending.staged, replaceAad(pending)); } catch { throw new ConflictError(); }
        if (!Array.isArray(incoming) || incoming.length !== pending.backupCount) throw new ConflictError();
        await recheck(ctx);
        const current = await readVault(ctx); // another writer may have changed the vault
        if (current.revision !== pending.revision) throw new ConflictError();
        const { candidates } = planEntries(backupEntries(incoming), current.accounts);
        const { next, imported } = appendSelected(current.accounts, candidates, selected, names);
        const t = now(); // once more right before the write: the work above takes time
        if (!(pending.createdAt <= t && t < pending.expiresAt)) throw new acc.InputError("replace-expired");
        const r = await commitAccounts(ctx, ctx.s.key, next, pending.revision, current.payload);
        return { ...r, imported };
      });
    },

    // The user cancelled the check, chose another file or left the preview.
    replaceCancel() { return exclusive(async () => { await dropReplace(); return {}; }); },

    // The kept copy of the vault before the last replacement: time and number of entries.
    previousStatus() {
      return exclusive(async () => {
        const ctx = await requireSession();
        await readVault(ctx);
        const p = await store.previous(ctx.s.key);
        return p ? { exists: true, replacedAt: p.replacedAt, count: p.payload?.accounts.length ?? null } : { exists: false };
      });
    },

    // Brings the kept copy back. Same rules as a replacement: fresh master password, explicit
    // confirmation; the replaced contents become the kept copy in turn (nothing is lost).
    restorePrevious({ masterPassword, confirmed }) {
      return exclusive(async () => {
        const auth = await authorizeSensitive(masterPassword);
        if (confirmed !== true) throw new acc.InputError("replace-confirmation");
        const p = await store.previous(auth.key);
        if (!p?.payload) throw new acc.InputError("no-previous");
        await recheck(auth.ctx);
        return replaceContents(auth, p.payload.accounts, auth.revision);
      });
    },

    // Deletes the kept copy: only explicitly, with a fresh master password.
    discardPrevious({ masterPassword, confirmed }) {
      return exclusive(async () => {
        const auth = await authorizeSensitive(masterPassword);
        if (confirmed !== true) throw new acc.InputError("confirmation");
        await recheck(auth.ctx);
        await store.discardPrevious();
        return {};
      });
    },

    // Import step 1 (C5): preview of a legacy totp.json or a cta-plain v1 file. Writes
    // nothing. Returns rows without secrets plus the vault revision and a SHA-256 of the
    // file text; both must come back with importApply (I1).
    importPreview({ text }) {
      return exclusive(async () => {
        await dropPending();
        const ctx = await requireSession();
        const { revision, accounts } = await readVault(ctx);
        const { candidates, ...preview } = planImport(text, accounts);
        const fileHash = await sha256(text);
        await recheck(ctx);
        if (ctx.e !== epoch) throw new LockedError("changed"); // never cache for an ended session
        await session.set({ pendingImport: { sessionId: ctx.s.id, revision, fileHash } });
        return { ...preview, revision, fileHash };
      });
    },

    // Import step 2 (C5, C5 review): appends exactly the importable rows of that preview
    // (new, name-conflict, needs-name with a replacement name) in one commit. Order: valid
    // session and fresh master password (authorizeSensitive), preview bound to this session,
    // same file hash, same vault revision, re-read right before the write, epoch check and
    // compare-and-set in commitAccounts. Wrong password, lock, expiry, other file or a
    // changed vault abort without writing. Duplicates and invalid rows are skipped; existing
    // accounts are never changed.
    importApply({ revision, fileHash, text, names, masterPassword, selected }) {
      return exclusive(async () => {
        try {
          const auth = await authorizeSensitive(masterPassword);
          const pending = await loadPending();
          if (!pending || pending.sessionId !== auth.ctx.s.id || pending.fileHash !== fileHash
            || pending.revision !== revision || auth.revision !== revision) throw new ConflictError();
          if (await sha256(text) !== pending.fileHash) throw new ConflictError(); // not the previewed file
          const { accounts } = auth.payload;
          const { candidates } = planImport(text, accounts);
          const { next, imported } = appendSelected(accounts, candidates, selected, names, MAX_IMPORT_ENTRIES);
          await recheck(auth.ctx);
          const current = await readVault(auth.ctx); // another writer may have changed the vault
          if (current.revision !== revision) throw new ConflictError();
          await dropPending();
          const r = await commitAccounts(auth.ctx, auth.key, next, revision, auth.payload);
          return { ...r, imported };
        } catch (e) {
          // A fixable input (wrong password, missing name) keeps the preview; anything else
          // (conflict, lock, unknown outcome) makes it stale.
          if (e?.code !== "invalid") await dropPending();
          throw e;
        }
      });
    },

    // Drops the pending import text (user cancelled the preview).
    async importCancel() { await dropPending(); return {}; },

    // Effective security settings (S2 §5): the authenticated values, never the plain mirror
    // once the vault holds them. managed: false means 1.1 behaviour (plain values).
    async getSecuritySettings() {
      const ctx = await requireSession("biometric");
      const sec = ctx.s.security ?? null;
      return { managed: !!sec, ...(await policy(ctx.s)), level: ctx.s.level ?? "password",
        biometric: { enrolled: !!sec?.biometric, active: ctx.s.level === "biometric" || !!ctx.s.cvKey } };
    },

    // The only writer of vault.security (S2 §5). Password session, normal write protocol.
    setSecuritySettings(values) {
      return exclusive(async () => {
        const ctx = await requireSession();
        const v = validSecurity(values);
        if (!v) throw new acc.InputError("settings");
        const { revision, accounts, payload } = await readVault(ctx);
        const security = { ...v, biometric: vaultSecurity(payload)?.biometric ?? null };
        await recheck(ctx);
        const r = await commitAccounts(ctx, ctx.s.key, accounts, revision, { ...payload, security }, { activity: false });
        if (!r.locked) {
          await patchSession(ctx, { security });
          await shorten(ctx.e, v.autoLockMinutes * MIN_MS);
          try { await onPolicy(); } catch { /* idle detection interval only */ }
        }
        const plain = await loadSettings(local);
        await local.set({ settings: { ...plain, ...v } }); // display copy; ignored for enforcement
        return r;
      });
    },

    // Public data the unlock page needs for navigator.credentials.get() (no secret).
    async bioRequest() {
      const { cv_wrap_bio: b } = await local.get("cv_wrap_bio");
      return b?.credentialId ? { enrolled: true, rpId: cv.RP_ID, credentialId: b.credentialId, prfSalt: b.prfSalt }
        : { enrolled: false, rpId: cv.RP_ID };
    },

    // Checks the master password before the page creates a passkey, so a typo leaves no
    // orphan passkey at the provider. No state change; bioEnrol checks the password again.
    bioCheck({ masterPassword }) {
      return exclusive(async () => { await authorizeSensitive(masterPassword); return { ok: true }; });
    },

    // Enrolment (S2 §1.1): password session plus the fresh master password. The page has run
    // the WebAuthn ceremony and sends the credential id, its PRF salt and the PRF output.
    bioEnrol({ masterPassword, credentialId, prfSalt, prf, backupEligible, backedUp }) {
      return exclusive(async () => {
        const auth = await authorizeSensitive(masterPassword);
        const prfBytes = b64Bytes(prf, 32);
        if (!prfBytes || !b64Bytes(prfSalt, 32) || typeof credentialId !== "string" || !/^[\w-]{1,1400}$/.test(credentialId)) {
          throw new acc.InputError("bio-data");
        }
        const e = await cv.enrol({ pwKey: auth.key, generation: auth.ctx.s.generation, prf: prfBytes, credentialId, prfSalt,
          backupEligible, backedUp, now: now() });
        const base = auth.payload;
        const security = { ...(vaultSecurity(base) ?? pickSecurity(await loadSettings(local))), biometric: e.anchor };
        await recheck(auth.ctx);
        const before = { cvKey: auth.ctx.s.cvKey ?? null, signKey: auth.ctx.s.signKey ?? null, spki: auth.ctx.s.spki ?? null,
          publicKey: auth.ctx.s.publicKey ?? null, security: auth.ctx.s.security ?? null };
        await local.remove(CV_RECORDS);
        await local.set(e.records);
        await patchSession(auth.ctx, { cvKey: e.cvKey, signKey: e.signKey, spki: e.spki, publicKey: e.publicKey, security });
        try {
          const r = await commitAccounts(auth.ctx, auth.key, base.accounts, auth.revision, { ...base, security });
          return { ...r, enrolled: true };
        } catch (err) {
          // Not anchored in the vault: the records are useless and go (fail-closed).
          try { await local.remove(CV_RECORDS); } catch { /* the anchor check refuses them anyway */ }
          try { await patchSession(auth.ctx, before); } catch { /* session already ended */ }
          throw err;
        }
      });
    },

    // Biometric unlock (S2 §1.1, §4): the PRF output from the unlock page opens K_cv
    // (decrypt-only); the signed store must verify against the anchored key. Read-only session.
    bioUnlock({ prf }) {
      return exclusive(async () => {
        const prfBytes = b64Bytes(prf, 32);
        if (!prfBytes) throw new acc.InputError("bio-data");
        const recs = await local.get(["cv_wrap_bio", "cv_sign", "cv_store"]);
        let opened, content;
        try {
          opened = await cv.openBio({ prf: prfBytes, records: recs });
          content = await cv.openStore({ cvKey: opened.cvKey, publicKey: opened.publicKey, store: recs.cv_store });
        } catch { throw new acc.InputError("bio-failed"); }
        const security = vaultSecurity(content);
        if (!security?.biometric || security.biometric.credentialId !== opened.credentialId
          || security.biometric.spki !== opened.spki || !Array.isArray(content.accounts)) throw new acc.InputError("bio-failed");
        await startSession(opened.cvKey, null, { level: "biometric", publicKey: opened.publicKey, security });
        return { unlocked: true, level: "biometric", asOf: recs.cv_store.createdAt };
      });
    },

    // Turns biometrics off: password session plus the fresh master password. The code-view
    // records go first (fail-closed), then the vault anchor. Re-enabling enrols new keys.
    bioDisable({ masterPassword }) {
      return exclusive(async () => {
        const auth = await authorizeSensitive(masterPassword);
        const sec = vaultSecurity(auth.payload);
        await recheck(auth.ctx);
        await local.remove(CV_RECORDS);
        await patchSession(auth.ctx, { cvKey: null, signKey: null, spki: null, publicKey: null });
        if (!sec?.biometric) return { disabled: true };
        const security = { ...sec, biometric: null };
        const r = await commitAccounts(auth.ctx, auth.key, auth.payload.accounts, auth.revision, { ...auth.payload, security });
        if (!r.locked) await patchSession(auth.ctx, { security });
        return { ...r, disabled: true };
      });
    },
  };

  const str = (v) => (typeof v === "string" ? v : undefined);
  const ARGS = {
    ...sync?.args,
    setup: (m) => ({ password: str(m.password), confirm: str(m.confirm) }),
    unlock: (m) => ({ password: str(m.password) }),
    restore: (m) => ({ password: str(m.password), confirmed: m.confirmed === true }),
    changePassword: (m) => ({ current: str(m.current), next: str(m.next), confirm: str(m.confirm), discardPrevious: m.discardPrevious === true }),
    addAccount: (m) => ({ account: m.account, revision: rev(m) }),
    findAccount: (m) => {
      const a = m.account;
      if (!a || typeof a !== "object" || typeof a.secret !== "string" || a.secret.length > MAX_URI_LENGTH) throw new acc.InputError("secret-format");
      return { account: { secret: a.secret, algorithm: a.algorithm, digits: a.digits, period: a.period } };
    },
    updateAccount: (m) => ({ id: id(m), patch: m.patch, revision: rev(m) }),
    deleteAccount: (m) => ({ id: id(m), revision: rev(m) }),
    moveAccount: (m) => ({ id: id(m), toIndex: m.toIndex, revision: rev(m) }),
    setFavorite: (m) => ({ id: id(m), favorite: m.favorite, revision: rev(m) }),
    exportVault: (m) => ({ password: str(m.password), kind: str(m.kind), exportPassword: str(m.exportPassword),
      confirm: str(m.confirm), useMasterPassword: m.useMasterPassword === true, confirmed: m.confirmed === true }),
    importExport: (m) => {
      if (typeof m.text !== "string" || m.text.length > MAX_EXPORT_BYTES) throw new acc.InputError("text");
      return { text: m.text, password: str(m.password), masterPassword: str(m.masterPassword) };
    },
    importPreview: (m) => {
      if (typeof m.text !== "string" || m.text.length > MAX_IMPORT_BYTES) throw new acc.InputError("text");
      return { text: m.text };
    },
    replacePreview: (m) => {
      if (typeof m.text !== "string" || m.text.length > MAX_EXPORT_BYTES) throw new acc.InputError("text");
      return { text: m.text, password: str(m.password), masterPassword: str(m.masterPassword) };
    },
    replaceApply: (m) => ({ token: str(m.token) }),
    replaceAdd: (m) => ({ token: str(m.token), selected: selection(m, Infinity), names: importNames(m) }),
    setSecuritySettings: (m) => ({ autoLockMinutes: m.autoLockMinutes, idleLock: m.idleLock, idleLockMinutes: m.idleLockMinutes }),
    bioEnrol: (m) => ({ masterPassword: str(m.masterPassword), credentialId: str(m.credentialId), prfSalt: str(m.prfSalt),
      prf: str(m.prf), backupEligible: m.backupEligible === true, backedUp: m.backedUp === true }),
    bioUnlock: (m) => ({ prf: str(m.prf) }),
    bioCheck: (m) => ({ masterPassword: str(m.masterPassword) }),
    bioDisable: (m) => ({ masterPassword: str(m.masterPassword) }),
    restorePrevious: (m) => ({ masterPassword: str(m.masterPassword), confirmed: m.confirmed === true }),
    discardPrevious: (m) => ({ masterPassword: str(m.masterPassword), confirmed: m.confirmed === true }),
    importApply: (m) => {
      if (typeof m.fileHash !== "string") throw new acc.InputError("file-hash");
      const names = m.names ?? {};
      if (typeof names !== "object" || Array.isArray(names) || Object.values(names).some((v) => typeof v !== "string")) {
        throw new acc.InputError("import-name");
      }
      if (typeof m.text !== "string" || m.text.length > MAX_IMPORT_BYTES) throw new acc.InputError("text");
      return { revision: rev(m), fileHash: m.fileHash, text: m.text, names: Object.assign(Object.create(null), names),
        masterPassword: str(m.masterPassword), selected: selection(m) };
    },
  };
  // BR1: the ticked row indexes; absent = all importable rows (1.1 callers).
  function selection(m, max = MAX_IMPORT_ENTRIES) {
    if (m.selected === undefined) return undefined;
    if (!Array.isArray(m.selected) || m.selected.length > max || !m.selected.every((i) => Number.isInteger(i) && i >= 0)) {
      throw new acc.InputError("import-selection");
    }
    return new Set(m.selected);
  }
  function importNames(m) {
    const names = m.names ?? {};
    if (typeof names !== "object" || Array.isArray(names) || Object.values(names).some((v) => typeof v !== "string")) throw new acc.InputError("import-name");
    return Object.assign(Object.create(null), names);
  }
  function rev(m) {
    if (!Number.isInteger(m.revision)) throw new acc.InputError("revision");
    return m.revision;
  }
  function id(m) {
    if (typeof m.id !== "string" || !m.id) throw new acc.InputError("id");
    return m.id;
  }

  return {
    // Message entry point. Errors are reduced to a code; messages never carry data.
    async handle(msg) {
      try {
        if (!msg || typeof msg.cmd !== "string" || !Object.hasOwn(api, msg.cmd)) {
          throw new acc.InputError("cmd");
        }
        // Policy layer of the session levels (S2 §3); the commands enforce it again, and a
        // biometric session holds no vault key in the first place.
        if (levelOf(msg.cmd) === "password") {
          const { session: s } = await session.get("session");
          if (s?.level === "biometric" && checkSession(s, now()) === "ok") throw new LockedError("password-required");
        }
        const args = ARGS[msg.cmd] ? ARGS[msg.cmd](msg) : undefined;
        const result = await api[msg.cmd](args);
        if (SYNC_AFTER.has(msg.cmd)) sync?.kick(); // in the background; the answer never waits for it
        return { ok: true, result };
      } catch (e) {
        const known = ["locked", "conflict", "invalid", "malformed", "unknown"].includes(e?.code);
        return { ok: false, error: known ? e.code : "internal", reason: known ? e.reason : undefined };
      }
    },

    // Alarm "replace-expiry": removes an expired checked replacement. Cleanup only; validity is
    // decided by the expiry check on every read (loadReplace), never by this alarm.
    onReplaceExpiry() {
      return exclusive(async () => { if (!(await loadReplace())) await dropReplace(); });
    },

    // Alarm "sync" (#24): every 15 minutes while unlocked.
    onSyncAlarm: () => sync?.kick(),

    async onAlarm() {
      const { session: s } = await session.get("session");
      if (checkSession(s, now()) !== "ok") await wipe();
      else await alarms.create("autolock", { when: s.deadline });
    },

    // Settings changed (storage.onChanged, C3.1): a shorter auto-lock time applies to the
    // running session at once, measured from the last activity; a longer one only from the
    // next qualifying activity, so a settings write never extends a session by itself.
    // 1.2: once the session has authenticated security settings, the plain copy is display
    // only and a change to it does nothing (S2 §5, R-3).
    onSettingsChanged() {
      return exclusive(async () => {
        const e = epoch;
        const { session: s } = await session.get("session");
        if (!s) return;
        if (checkSession(s, now()) !== "ok") { await wipe(); return; }
        if (s.security) return;
        await shorten(e, (await loadSettings(local)).autoLockMinutes * MIN_MS);
      });
    },

    // System idle (C3.4, optional "idle" permission): locks if the user enabled it.
    // Only ever shortens a session; the deadline gate stays the security boundary.
    async onIdleState(state) {
      if (state !== "idle" && state !== "locked") return;
      const { session: s } = await session.get("session");
      if ((await policy(s)).idleLock) await wipe();
    },

    // The enforced settings for the idle detection interval (background.js).
    effectiveSecurity: async () => policy((await session.get("session")).session),

    // The user revoked the passkey host permission (S2 §7, R-8): a biometric session ends; the
    // password path is unaffected. Nothing is re-requested.
    onBioPermissionRemoved() {
      return exclusive(async () => {
        const { session: s } = await session.get("session");
        if (s?.level === "biometric") await wipe();
      });
    },

    // Not reachable by messages (handle() dispatches only api): tests check the cache lifetime.
    hasPendingImport: async () => (await loadPending()) !== null,

    // Every message command, for the session-level test (R-1). Not reachable by messages.
    commands: Object.keys(api),

    // Not reachable by messages (handle() dispatches only api); for sensitive features.
    authorizeSensitive: (password) => exclusive(() => authorizeSensitive(password)),
  };
}
