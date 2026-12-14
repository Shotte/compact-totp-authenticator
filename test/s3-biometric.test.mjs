// S3 biometric code view (CTA 1.2.0, docs/S2-ARCHITECTURE-1.2.md §9, gates G-S3-1..4): the
// session levels, the trust anchor, fail-closed security settings and every write path, at the
// service boundary. The WebAuthn ceremony is replaced by a synthetic 32-byte PRF output; the
// browser part (unlock tab, permission revocation in a real browser) is tested separately.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createService, LEVELS, levelOf } from "../src/lib/service.js";
import { createVaultStore, openVault } from "../src/lib/vault.js";
import { deriveKey } from "../src/lib/kdf.js";
import { toB64 } from "../src/lib/crypto.js";
import { readFileSync } from "node:fs";
import { enrolBiometric, unlockPageFirst, autoStart } from "../src/lib/biometric.js";
import { syntheticSecret } from "./helpers/fixtures.mjs";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";

const MIN = 60_000;
const PW = "correct horse battery staple", PW2 = "a completely different passphrase", EXPORT_PW = "export passphrase for tests";
const SECRETS = Array.from({ length: 6 }, (_, i) => syntheticSecret(i + 1));
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r.result; };
const err = (r) => { assert.equal(r.ok, false, JSON.stringify(r)); return r.reason ? `${r.error}:${r.reason}` : r.error; };
const b64 = (bytes) => toB64(bytes);
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));

function setup() {
  const env = { session: fakeArea(), local: fakeArea(), alarms: fakeAlarms(), clk: clock() };
  env.svc = createService({ session: env.session, local: env.local, alarms: env.alarms, now: env.clk.now });
  env.call = (cmd, args = {}) => env.svc.handle({ cmd, ...args });
  env.payload = async (pw = PW) => {
    const { vault } = await env.local.get("vault");
    return openVault(await deriveKey(pw, vault.kdf), vault);
  };
  env.sess = async () => (await env.session.get("session")).session;
  return env;
}
async function ready(n = 3) {
  const env = setup();
  ok(await env.call("setup", { password: PW, confirm: PW }));
  let revision = 1;
  for (let i = 0; i < n; i++) {
    ({ revision } = ok(await env.call("addAccount", { revision, account: { name: `Account ${i + 1}`, secret: SECRETS[i], url: "example.com" } })));
  }
  return env;
}
async function enrolled(n = 3) {
  const env = await ready(n);
  env.prf = rnd(32);
  env.credentialId = "Y3JlZGVudGlhbC0x";
  ok(await env.call("bioEnrol", { masterPassword: PW, credentialId: env.credentialId, prfSalt: b64(rnd(32)), prf: b64(env.prf) }));
  return env;
}
const bioUnlock = (env, prf = env.prf) => env.call("bioUnlock", { prf: b64(prf) });
async function bioSession(env) {
  ok(await env.call("lock"));
  return ok(await bioUnlock(env));
}

// Every message command and its level. A new command fails here until it is classified (R-1).
const EXPECTED = {
  status: "none", setup: "none", unlock: "none", restore: "none", bioRequest: "none", bioUnlock: "none",
  lock: "any", activity: "any", getCodes: "biometric", getSecuritySettings: "biometric",
  changePassword: "password", listAccounts: "password", findAccount: "password", addAccount: "password",
  updateAccount: "password", deleteAccount: "password", moveAccount: "password", setFavorite: "password", exportVault: "password",
  importExport: "password", replacePreview: "password", replaceApply: "password", replaceCancel: "password",
  previousStatus: "password", restorePrevious: "password", discardPrevious: "password", importPreview: "password",
  importApply: "password", importCancel: "password", replaceAdd: "password", setSecuritySettings: "password", bioCheck: "password",
  bioEnrol: "password", bioDisable: "password",
};

test("R-1: every command is classified; a biometric session is refused every password command", async () => {
  const env = await enrolled();
  assert.deepEqual(Object.fromEntries(env.svc.commands.map((c) => [c, levelOf(c)])), EXPECTED);
  for (const [cmd, level] of Object.entries(LEVELS)) assert.equal(EXPECTED[cmd], level, cmd);
  assert.equal(levelOf("someFutureCommand"), "password", "default deny");
  await bioSession(env);
  for (const [cmd, level] of Object.entries(EXPECTED)) {
    if (level !== "password") continue;
    assert.equal(err(await env.call(cmd, { masterPassword: PW, password: PW, revision: 1, id: "x", text: "{}", fileHash: "x" })),
      "locked:password-required", cmd);
  }
  assert.equal((await env.sess()).level, "biometric", "a refused command does not end the session");
  ok(await env.call("getCodes"));
  ok(await env.call("activity"));
});

test("biometric session: K_cv only, decrypt-only and non-extractable; same codes as the password view", async () => {
  const env = await enrolled();
  const pwCodes = ok(await env.call("getCodes"));
  assert.equal(pwCodes.level, "password");
  const r = await bioSession(env);
  assert.equal(r.level, "biometric");
  const s = await env.sess();
  assert.equal(s.key.extractable, false);
  assert.deepEqual(s.key.usages, ["decrypt"]);
  assert.equal(s.cvKey, undefined);
  assert.equal(s.signKey, undefined);
  const bioCodes = ok(await env.call("getCodes"));
  assert.equal(bioCodes.level, "biometric");
  assert.ok(Number.isFinite(bioCodes.asOf));
  assert.deepEqual(bioCodes.codes.map((c) => [c.name, c.code]), pwCodes.codes.map((c) => [c.name, c.code]));
  assert.equal(JSON.stringify(bioCodes).includes(SECRETS[0]), false, "codes only");
  const st = ok(await env.call("status"));
  assert.deepEqual([st.unlocked, st.level, st.bioEnrolled], [true, "biometric", true]);
});

test("step-up: the password in a biometric session gives a password session (A-B4)", async () => {
  const env = await enrolled();
  await bioSession(env);
  ok(await env.call("unlock", { password: PW }));
  const s = await env.sess();
  assert.equal(s.level, "password");
  assert.ok(s.cvKey && s.signKey, "K_cv and K_sign are attached in a password session");
  ok(await env.call("listAccounts"));
});

test("R-2: a swapped store, public key, signature or wrap gives 'biometric unavailable'; the password still unlocks", async () => {
  const other = await enrolled(1); // a genuine store and wrap from another enrolment
  const attacker = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const attackerSpki = b64(new Uint8Array(await crypto.subtle.exportKey("spki", attacker.publicKey)));
  const swaps = {
    "cv_store from another enrolment": async (l) => l.set({ cv_store: (await other.local.get("cv_store")).cv_store }),
    "cv_sign.publicKey": async (l) => { const { cv_sign } = await l.get("cv_sign"); await l.set({ cv_sign: { ...cv_sign, publicKey: attackerSpki } }); },
    "cv_store.sig": async (l) => { const { cv_store } = await l.get("cv_store"); const sig = cv_store.sig; await l.set({ cv_store: { ...cv_store, sig: (sig[0] === "A" ? "B" : "A") + sig.slice(1) } }); },
    "cv_store.ct": async (l) => { const { cv_store } = await l.get("cv_store"); const ct = cv_store.ct; await l.set({ cv_store: { ...cv_store, ct: (ct[0] === "A" ? "B" : "A") + ct.slice(1) } }); },
    "cv_wrap_bio from another enrolment": async (l) => l.set({ cv_wrap_bio: (await other.local.get("cv_wrap_bio")).cv_wrap_bio }),
    "cv_wrap_bio removed": async (l) => l.remove("cv_wrap_bio"),
  };
  for (const [name, swap] of Object.entries(swaps)) {
    const env = await enrolled();
    ok(await env.call("lock"));
    await swap(env.local);
    assert.equal(err(await bioUnlock(env)), "invalid:bio-failed", name);
    assert.equal(ok(await env.call("status")).unlocked, false, name);
    ok(await env.call("unlock", { password: PW }));
    assert.equal((await env.sess()).level, "password", name);
    assert.equal(ok(await env.call("getCodes")).codes.length, 3, name);
  }
  const env = await enrolled();
  ok(await env.call("lock"));
  assert.equal(err(await bioUnlock(env, rnd(32))), "invalid:bio-failed", "another PRF output");
  assert.equal(err(await env.call("bioUnlock", { prf: "short" })), "invalid:bio-data");
});

test("R-2: a store swapped during a biometric session ends it (fail-closed)", async () => {
  const other = await enrolled(1);
  const env = await enrolled();
  await bioSession(env);
  await env.local.set({ cv_store: (await other.local.get("cv_store")).cv_store });
  assert.equal(err(await env.call("getCodes")), "locked:codeview");
  assert.equal(ok(await env.call("status")).unlocked, false);
});

test("R-3: laxer plain settings never change the enforced values once the vault holds them", async () => {
  const env = await enrolled();
  ok(await env.call("setSecuritySettings", { autoLockMinutes: 5, idleLock: true, idleLockMinutes: 2 }));
  assert.equal((await env.sess()).timeoutMs, 5 * MIN, "a shorter time applies at once");
  {
    const before = await env.sess();
    ok(await env.call("setSecuritySettings", { autoLockMinutes: 30, idleLock: true, idleLockMinutes: 2 }));
    const after = await env.sess();
    assert.deepEqual([after.lastActivity, after.deadline, after.timeoutMs], [before.lastActivity, before.deadline, before.timeoutMs],
      "a longer time never extends the session without activity (C3.1)");
    ok(await env.call("setSecuritySettings", { autoLockMinutes: 5, idleLock: true, idleLockMinutes: 2 }));
  }
  assert.deepEqual((await env.payload()).security, { autoLockMinutes: 5, idleLock: true, idleLockMinutes: 2,
    biometric: (await env.payload()).security.biometric });
  const plain = (await env.local.get("settings")).settings;
  await env.local.set({ settings: { ...plain, autoLockMinutes: 240, idleLock: false, idleLockMinutes: 60 } });
  await env.svc.onSettingsChanged();
  ok(await env.call("activity"));
  assert.equal((await env.sess()).timeoutMs, 5 * MIN, "activity keeps the vault value");
  assert.deepEqual(await env.svc.effectiveSecurity(), { autoLockMinutes: 5, idleLock: true, idleLockMinutes: 2, biometric: (await env.payload()).security.biometric });
  const eff = ok(await env.call("getSecuritySettings"));
  assert.deepEqual([eff.managed, eff.autoLockMinutes, eff.idleLock], [true, 5, true]);
  // The same in the biometric session, from the signed store.
  await bioSession(env);
  assert.equal((await env.sess()).timeoutMs, 5 * MIN);
  await env.svc.onIdleState("idle");
  assert.equal(ok(await env.call("status")).unlocked, false, "the idle lock from the vault applies");
  // Alarms follow the enforced deadline.
  ok(await bioUnlock(env));
  assert.equal(env.alarms.alarms.get("autolock").when, (await env.sess()).deadline);
  assert.equal(err(await env.call("setSecuritySettings", { autoLockMinutes: 240, idleLock: false, idleLockMinutes: 60 })), "locked:password-required");
});

test("R-3: invalid security values are refused, never repaired", async () => {
  const env = await ready();
  for (const bad of [{ autoLockMinutes: 0, idleLock: false, idleLockMinutes: 5 }, { autoLockMinutes: "15", idleLock: false, idleLockMinutes: 5 },
    { autoLockMinutes: 15, idleLock: "yes", idleLockMinutes: 5 }, { autoLockMinutes: 15, idleLock: false, idleLockMinutes: 61 }]) {
    assert.equal(err(await env.call("setSecuritySettings", bad)), "invalid:settings", JSON.stringify(bad));
  }
  assert.equal((await env.payload()).security, undefined, "nothing written");
});

test("R-4: without vault.security (1.1 rewrote the vault) the 1.1 behaviour applies and biometrics are off", async () => {
  const env = await enrolled();
  ok(await env.call("setSecuritySettings", { autoLockMinutes: 5, idleLock: false, idleLockMinutes: 5 }));
  ok(await env.call("lock"));
  // What 1.1 does at its first account change: seal { accounts } only (service.js 1.1 commitAccounts).
  const { vault } = await env.local.get("vault");
  const key = await deriveKey(PW, vault.kdf);
  const p = await openVault(key, vault);
  await createVaultStore(env.local).commit(key, { accounts: p.accounts }, { expectedRevision: vault.revision });
  const plain = (await env.local.get("settings")).settings;
  await env.local.set({ settings: { ...plain, autoLockMinutes: 30 } });
  ok(await env.call("unlock", { password: PW }));
  const s = await env.sess();
  assert.equal(s.security, undefined);
  assert.equal(s.timeoutMs, 30 * MIN, "plain values, as in 1.1");
  assert.equal(s.cvKey, undefined);
  for (const k of ["cv_store", "cv_wrap_pw", "cv_wrap_bio", "cv_sign"]) assert.equal(env.local.map.has(k), false, k);
  ok(await env.call("lock"));
  assert.equal(err(await bioUnlock(env)), "invalid:bio-failed");
  ok(await env.call("unlock", { password: PW }));
  assert.equal(ok(await env.call("getSecuritySettings")).managed, false);
});

test("R-5: every write path keeps vault.security and the favorite flag, and refreshes the code-view store", async () => {
  const env = await enrolled(3);
  ok(await env.call("setSecuritySettings", { autoLockMinutes: 7, idleLock: false, idleLockMinutes: 5 }));
  // U1: mark the first account as a favorite through its command (a vault write itself).
  {
    const l = ok(await env.call("listAccounts"));
    ok(await env.call("setFavorite", { id: l.accounts[0].id, favorite: true, revision: l.revision }));
  }
  const security = (await env.payload()).security;
  const rev = async () => ok(await env.call("listAccounts")).revision;
  const check = async (label, pw = PW) => {
    const p = await env.payload(pw);
    assert.deepEqual(p.security, security, `${label}: security kept`);
    const fav = p.accounts.find((a) => a.name === "Account 1 edited" || a.name === "Account 1");
    if (fav) assert.equal(fav.favorite, true, `${label}: favorite kept`); // U1: the encrypted export carries it
    const { cv_store } = await env.local.get("cv_store");
    assert.equal(cv_store.vaultRevision, (await env.local.get("vault")).vault.revision, `${label}: code-view store refreshed`);
  };
  const id0 = ok(await env.call("listAccounts")).accounts[0].id;
  ok(await env.call("updateAccount", { id: id0, revision: await rev(), patch: { name: "Account 1 edited" } })); await check("edit");
  ok(await env.call("addAccount", { revision: await rev(), account: { name: "Account 4", secret: SECRETS[3] } })); await check("add");
  const id3 = ok(await env.call("listAccounts")).accounts[3].id;
  ok(await env.call("moveAccount", { id: id3, toIndex: 1, revision: await rev() })); await check("move");
  ok(await env.call("deleteAccount", { id: id3, revision: await rev() })); await check("delete");
  const text = JSON.stringify({ otp_list: [{ name: "Imported", key: SECRETS[4] }] });
  const pre = ok(await env.call("importPreview", { text }));
  ok(await env.call("importApply", { revision: pre.revision, fileHash: pre.fileHash, text, masterPassword: PW })); await check("import");
  const exp = ok(await env.call("exportVault", { password: PW, kind: "encrypted", exportPassword: EXPORT_PW, confirm: EXPORT_PW }));
  ok(await env.call("addAccount", { revision: await rev(), account: { name: "Account 6", secret: SECRETS[5] } }));
  const rp = ok(await env.call("replacePreview", { text: exp.text, password: EXPORT_PW, masterPassword: PW }));
  ok(await env.call("replaceApply", { token: rp.token })); await check("replace");
  { // BR1: adding from a checked backup is a vault write too
    const extra = ok(await env.call("exportVault", { password: PW, kind: "encrypted", exportPassword: EXPORT_PW, confirm: EXPORT_PW }));
    ok(await env.call("deleteAccount", { id: ok(await env.call("listAccounts")).accounts.at(-1).id, revision: await rev() }));
    const ap = ok(await env.call("replacePreview", { text: extra.text, password: EXPORT_PW, masterPassword: PW }));
    ok(await env.call("replaceAdd", { token: ap.token, selected: ap.rows.filter((r) => r.status === "new").map((r) => r.index) })); await check("add from backup");
  }
  ok(await env.call("restorePrevious", { masterPassword: PW, confirmed: true })); await check("restore previous");
  ok(await env.call("changePassword", { current: PW, next: PW2, confirm: PW2, discardPrevious: true }));
  assert.deepEqual((await env.payload(PW2)).security, security, "change password: security kept");
  ok(await env.call("unlock", { password: PW2 }));
  await check("change password", PW2);
  // The biometric view shows the state of the last commit.
  ok(await env.call("lock"));
  const bio = ok(await bioUnlock(env));
  assert.equal(bio.level, "biometric");
  assert.deepEqual(ok(await env.call("getCodes")).codes.map((c) => c.name),
    (await env.payload(PW2)).accounts.map((a) => a.name));
});

test("R-6: a 1.2 vault with the new fields stays a valid v1 vault; a 1.1 vault opens in 1.2", async () => {
  const env = await enrolled();
  ok(await env.call("setSecuritySettings", { autoLockMinutes: 9, idleLock: false, idleLockMinutes: 5 }));
  const { vault } = await env.local.get("vault");
  assert.deepEqual(Object.keys(vault), ["format", "version", "revision", "kdf", "cipher", "ciphertext"]);
  assert.equal(vault.version, 1);
  // 1.1 opens with the same derivation and usages ["encrypt", "decrypt"] (no wrap usages).
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(PW), "PBKDF2", false, ["deriveKey"]);
  const key11 = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", iterations: vault.kdf.iterations,
    salt: Uint8Array.from(atob(vault.kdf.salt), (c) => c.charCodeAt(0)) }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const p = await openVault(key11, vault);
  assert.equal(p.accounts.length, 3);
  assert.equal(p.security.autoLockMinutes, 9);
  // A vault sealed by a 1.1 key opens in 1.2.
  const env11 = setup();
  ok(await env11.call("setup", { password: PW, confirm: PW }));
  ok(await env11.call("lock"));
  ok(await env11.call("unlock", { password: PW }));
  assert.equal((await env11.sess()).level, "password");
});

test("R-7: a biometric session cannot change settings, export or list secrets", async () => {
  const env = await enrolled();
  await bioSession(env);
  for (const [cmd, args] of [["setSecuritySettings", { autoLockMinutes: 240, idleLock: false, idleLockMinutes: 60 }],
    ["exportVault", { password: PW, kind: "plain", confirmed: true }], ["listAccounts", {}], ["bioEnrol", { masterPassword: PW }],
    ["bioDisable", { masterPassword: PW }], ["changePassword", { current: PW, next: PW2, confirm: PW2 }]]) {
    assert.equal(err(await env.call(cmd, args)), "locked:password-required", cmd);
  }
  assert.equal(err(await env.call("setFavorite", { id: "x", favorite: true, revision: 1 })), "locked:password-required", "setFavorite (U1)");
});

test("R-8 (service part): revoking the host permission ends a biometric session, not a password session", async () => {
  const env = await enrolled();
  await env.svc.onBioPermissionRemoved();
  assert.equal(ok(await env.call("status")).unlocked, true, "password session unaffected");
  await bioSession(env);
  await env.svc.onBioPermissionRemoved();
  assert.equal(ok(await env.call("status")).unlocked, false);
  ok(await env.call("unlock", { password: PW }));
});

test("R-9: the PRF output is stored nowhere", async () => {
  const env = await enrolled();
  await bioSession(env);
  ok(await env.call("getCodes"));
  const prfB64 = b64(env.prf), prfHex = Buffer.from(env.prf).toString("hex");
  const all = JSON.stringify([[...env.local.map], [...env.session.map].map(([k, v]) => [k, k === "session" ? { ...v, key: "<key>" } : v])]);
  assert.equal(all.includes(prfB64), false);
  assert.equal(all.includes(prfHex), false);
  for (const s of SECRETS.slice(0, 3)) assert.equal(all.includes(s), false, "no plaintext secret at rest");
});

test("R-10: password change with biometrics: old password refused, new one works, biometric view unchanged", async () => {
  const env = await enrolled();
  const before = ok(await env.call("getCodes")).codes.map((c) => [c.name, c.code]);
  ok(await env.call("changePassword", { current: PW, next: PW2, confirm: PW2 }));
  assert.equal(err(await env.call("unlock", { password: PW })), "invalid:unlock");
  ok(await env.call("unlock", { password: PW2 }));
  assert.ok((await env.sess()).cvKey, "K_cv re-wrapped under the new password");
  ok(await env.call("lock"));
  ok(await bioUnlock(env));
  assert.deepEqual(ok(await env.call("getCodes")).codes.map((c) => [c.name, c.code]), before);
});

test("disable: records and anchor go; re-enabling needs the password and enrols new keys", async () => {
  const env = await enrolled();
  const oldSpki = (await env.payload()).security.biometric.spki;
  assert.equal(err(await env.call("bioDisable", { masterPassword: PW2 })), "invalid:current-password");
  ok(await env.call("bioDisable", { masterPassword: PW }));
  for (const k of ["cv_store", "cv_wrap_pw", "cv_wrap_bio", "cv_sign"]) assert.equal(env.local.map.has(k), false, k);
  assert.equal((await env.payload()).security.biometric, null);
  ok(await env.call("lock"));
  assert.equal(err(await bioUnlock(env)), "invalid:bio-failed");
  ok(await env.call("unlock", { password: PW }));
  const prf = rnd(32);
  ok(await env.call("bioEnrol", { masterPassword: PW, credentialId: "bmV3LWNyZWQ", prfSalt: b64(rnd(32)), prf: b64(prf) }));
  assert.notEqual((await env.payload()).security.biometric.spki, oldSpki);
  ok(await env.call("lock"));
  ok(await bioUnlock(env, prf));
});

test("enrolment needs the fresh master password and valid ceremony data; nothing is written otherwise", async () => {
  const env = await ready();
  const args = { credentialId: "Y3JlZA", prfSalt: b64(rnd(32)), prf: b64(rnd(32)) };
  assert.equal(err(await env.call("bioEnrol", { ...args, masterPassword: PW2 })), "invalid:current-password");
  assert.equal(err(await env.call("bioEnrol", { ...args, masterPassword: PW, prf: b64(rnd(16)) })), "invalid:bio-data");
  assert.equal(err(await env.call("bioEnrol", { ...args, masterPassword: PW, credentialId: "has space" })), "invalid:bio-data");
  for (const k of ["cv_store", "cv_wrap_pw", "cv_wrap_bio", "cv_sign"]) assert.equal(env.local.map.has(k), false, k);
  assert.equal((await env.payload()).security, undefined);
  ok(await env.call("lock"));
  assert.equal(err(await env.call("bioEnrol", { ...args, masterPassword: PW })), "locked:none");
  assert.deepEqual(ok(await env.call("bioRequest")), { enrolled: false, rpId: "compact-totp-auth.github.io" });
});

test("a stale code-view store after a failed refresh is rebuilt at the next password unlock", async () => {
  const env = await enrolled();
  await env.local.remove("cv_store");
  ok(await env.call("lock"));
  assert.equal(err(await bioUnlock(env)), "invalid:bio-failed");
  ok(await env.call("unlock", { password: PW }));
  ok(await env.call("lock"));
  ok(await bioUnlock(env));
});

test("upgrade gate: 1.1.0 strict settings survive enrolment; later plaintext tampering weakens nothing", async () => {
  // 1.1.0 state: a v1 vault without `security`, strict plain settings in storage.local.
  const env = await ready();
  const plain0 = (await env.local.get("settings")).settings ?? {};
  await env.local.set({ settings: { ...plain0, autoLockMinutes: 2, idleLock: true, idleLockMinutes: 1 } });
  ok(await env.call("lock"));
  ok(await env.call("unlock", { password: PW })); // first 1.2 unlock: 1.1 behaviour, nothing written
  assert.equal((await env.payload()).security, undefined, "an unlock never writes the vault");
  assert.equal((await env.sess()).timeoutMs, 2 * MIN);
  env.prf = rnd(32);
  ok(await env.call("bioEnrol", { masterPassword: PW, credentialId: "dXBncmFkZQ", prfSalt: b64(rnd(32)), prf: b64(env.prf) }));
  const sec = (await env.payload()).security;
  assert.deepEqual([sec.autoLockMinutes, sec.idleLock, sec.idleLockMinutes], [2, true, 1], "enrolment migrates the strict values");
  // An attacker with storage.local write access relaxes the plaintext copy.
  const lax = { ...(await env.local.get("settings")).settings, autoLockMinutes: 240, idleLock: false, idleLockMinutes: 60 };
  await env.local.set({ settings: lax });
  await env.svc.onSettingsChanged();
  ok(await env.call("activity"));
  assert.equal((await env.sess()).timeoutMs, 2 * MIN, "password session: vault value");
  assert.equal((await env.svc.effectiveSecurity()).idleLock, true);
  await bioSession(env);
  assert.equal((await env.sess()).timeoutMs, 2 * MIN, "biometric session: signed value");
  await env.svc.onIdleState("idle");
  assert.equal(ok(await env.call("status")).unlocked, false, "idle lock still enforced");
  ok(await env.call("unlock", { password: PW }));
  const mirror = (await env.local.get("settings")).settings;
  assert.deepEqual([mirror.autoLockMinutes, mirror.idleLock, mirror.idleLockMinutes], [2, true, 1], "the display copy is repaired");
});

const CV = ["cv_store", "cv_wrap_pw", "cv_wrap_bio", "cv_sign"];
const noRecords = (env) => { for (const k of CV) assert.equal(env.local.map.has(k), false, k); };

// Enrolment sequence (src/lib/biometric.js enrolBiometric, UX-S3-01). Every step is recorded.
function enrolSteps({ granted = true, checkFails = false, createFails = null, enrolFails = false } = {}) {
  const log = [];
  return {
    log,
    deps: {
      request: async () => { log.push("request"); return granted; },
      check: async () => { log.push("check"); if (checkFails) throw Object.assign(new Error("wrong"), { reason: "current-password" }); },
      create: async () => { log.push("create"); if (createFails) throw createFails; return { credentialId: "c" }; },
      enrol: async (c) => { log.push(`enrol:${c.credentialId}`); if (enrolFails) throw new Error("store"); },
      remove: async () => { log.push("remove"); },
    },
  };
}

test("enrolment: the permission request is the first, synchronous step of the click", () => {
  const { log, deps } = enrolSteps();
  const pending = enrolBiometric({ hadPermission: false, ...deps });
  assert.deepEqual(log, ["request"], "requested before the first await, so user activation is kept");
  return pending;
});

test("enrolment success: request, password check, passkey, enrolment; the permission stays", async () => {
  const { log, deps } = enrolSteps();
  assert.deepEqual(await enrolBiometric({ hadPermission: false, ...deps }), { result: "done" });
  assert.deepEqual(log, ["request", "check", "create", "enrol:c"]);
});

test("enrolment, wrong password: no passkey, and a newly granted permission is removed", async () => {
  const { log, deps } = enrolSteps({ checkFails: true });
  await assert.rejects(enrolBiometric({ hadPermission: false, ...deps }), (e) => e.reason === "current-password");
  assert.deepEqual(log, ["request", "check", "remove"]);
});

test("enrolment, cancelled or failed passkey creation: newly granted permission removed", async () => {
  for (const failure of [Object.assign(new Error("x"), { name: "NotAllowedError" }), Object.assign(new Error("y"), { reason: "no-prf" })]) {
    const { log, deps } = enrolSteps({ createFails: failure });
    const r = await enrolBiometric({ hadPermission: false, ...deps });
    assert.equal(r.result, "ceremony");
    assert.equal(r.error, failure);
    assert.deepEqual(log, ["request", "check", "create", "remove"]);
  }
});

test("enrolment, failed vault write: newly granted permission removed", async () => {
  const { log, deps } = enrolSteps({ enrolFails: true });
  await assert.rejects(enrolBiometric({ hadPermission: false, ...deps }));
  assert.deepEqual(log, ["request", "check", "create", "enrol:c", "remove"]);
});

test("enrolment: a permission that existed before is never revoked on failure", async () => {
  for (const opts of [{ checkFails: true }, { createFails: new Error("x") }, { enrolFails: true }]) {
    const { log, deps } = enrolSteps(opts);
    await enrolBiometric({ hadPermission: true, ...deps }).catch(() => {});
    assert.equal(log.includes("remove"), false, JSON.stringify(opts));
  }
});

test("enrolment, permission refused: nothing else runs", async () => {
  const { log, deps } = enrolSteps({ granted: false });
  assert.deepEqual(await enrolBiometric({ hadPermission: false, ...deps }), { result: "denied" });
  assert.deepEqual(log, ["request"]);
});

test("options page uses enrolBiometric and shows the permission note only before a new prompt", () => {
  const src = readFileSync(new URL("../src/options/options.js", import.meta.url), "utf8");
  const form = src.slice(src.indexOf('passwordForm("bioForm"'));
  assert.ok(form.indexOf("enrolBiometric(") > 0 && form.indexOf("enrolBiometric(") < form.indexOf('call("bioCheck"'));
  assert.match(src, /\$\("bioPermNote"\)\.hidden = had;/);
  const html = readFileSync(new URL("../src/options/options.html", import.meta.url), "utf8");
  const bioForm = html.slice(html.indexOf('id="bioForm"'), html.indexOf("</form>", html.indexOf('id="bioForm"')));
  assert.match(bioForm, /id="bioPermNote"[^>]*hidden/, "the note lives inside the enrolment form, hidden by default");
});

// Android biometric-first unlock (docs/S3-UI-PROPOSAL-1.2.md §1a).
test("unlock page first: only on Android with a ready enrolment, never after choosing the password", () => {
  assert.equal(unlockPageFirst({ android: true, bioReady: true, hash: "" }), true);
  assert.equal(unlockPageFirst({ android: true, bioReady: true, hash: "#password" }), false);
  assert.equal(unlockPageFirst({ android: true, bioReady: false, hash: "" }), false, "not enrolled or permission revoked");
  assert.equal(unlockPageFirst({ android: false, bioReady: true, hash: "" }), false, "desktop unchanged");
});

test("automatic prompt only on a fresh, visible open; never on reload, restore, hidden or #manual", () => {
  assert.equal(autoStart({ hash: "", navType: "navigate", visibility: "visible" }), true);
  assert.equal(autoStart({ hash: "", navType: undefined, visibility: "visible" }), true);
  for (const navType of ["reload", "back_forward", "prerender"]) assert.equal(autoStart({ hash: "", navType, visibility: "visible" }), false, navType);
  assert.equal(autoStart({ hash: "", navType: "navigate", visibility: "hidden" }), false);
  assert.equal(autoStart({ hash: "#manual", navType: "navigate", visibility: "visible" }), false, "locked in place");
});

test("unlock page: no silent retry; cancel and failure offer retry and the password", () => {
  const src = readFileSync(new URL("../src/unlock/unlock.js", import.meta.url), "utf8");
  assert.equal((src.match(/\brun\(\);/g) || []).length, 1, "run() is started once, by autoStart; retry only by click");
  assert.match(src, /addEventListener\("click", run\)/);
  assert.doesNotMatch(src, /addEventListener\("(focus|visibilitychange|pageshow)"/, "no prompt on focus or tab return");
  assert.match(src, /back\(true\)/, "the fallback opens the password form (#password)");
  assert.match(src, /\$\("retry"\)\.hidden = \$\("usePassword"\)\.hidden = true;/, "no competing action while the prompt runs");
  const popup = readFileSync(new URL("../src/popup/popup.js", import.meta.url), "utf8");
  assert.match(popup, /fresh \? "" : "#manual"/);
  assert.match(popup, /const fresh = onOpen && autoStart\(/, "only an opening popup may start the prompt");
  // Regression (1.1.0.7, owner report): the lock icon started the prompt when the popup had been
  // opened unlocked. Only init() may pass onOpen; the lock button and session ends never do.
  const onOpenCalls = [...popup.matchAll(/showLocked\([^)]*onOpen: true/g)];
  assert.equal(onOpenCalls.length, 1, "exactly one caller passes onOpen");
  const init = popup.slice(popup.lastIndexOf("async function init("));
  assert.match(init, /showLocked\(st\.initialized \? "unlock" : "setup", "", \{ onOpen: true \}\)/);
  assert.match(popup, /\$\("lock"\)\.addEventListener\("click", async \(\) => \{ await call\("lock"\); showLocked\("unlock"\); \}\)/, "lock in place: no onOpen");
});

test("unlock page layout (Android): the password fallback is spatially separated from the retry button", () => {
  const css = readFileSync(new URL("../src/unlock/unlock.css", import.meta.url), "utf8");
  const rule = (sel) => (css.match(new RegExp(`:root\\[data-platform="android"\\] ${sel} \\{([^}]*)\\}`)) || [])[1] || "";
  assert.match(rule("#retry"), /margin-top: auto/, "retry sits at the bottom, within thumb reach");
  assert.match(rule("#usePassword"), /order: 1/);
  assert.match(rule("#retry"), /order: 2/);
  const gap = rule("#usePassword").match(/margin: [\d.]+rem 0 ([\d.]+)rem/);
  assert.ok(gap && Number(gap[1]) >= 4, "at least 4rem between the fallback and the primary button");
  assert.match(rule("button"), /min-height: 48px/, "touch targets");
});

test("bioCheck: a wrong password is refused with no state change; the right one changes nothing either", async () => {
  const env = await ready();
  const vaultBefore = JSON.stringify((await env.local.get("vault")).vault);
  const sessBefore = await env.sess();
  assert.equal(err(await env.call("bioCheck", { masterPassword: PW2 })), "invalid:current-password");
  assert.equal(err(await env.call("bioCheck", { masterPassword: "" })), "invalid:current-password");
  assert.deepEqual(ok(await env.call("bioCheck", { masterPassword: PW })), { ok: true });
  noRecords(env);
  assert.equal(JSON.stringify((await env.local.get("vault")).vault), vaultBefore, "vault untouched");
  assert.equal((await env.sess()).expiresAt, sessBefore.expiresAt, "not user activity, no session extension");
  assert.equal(ok(await env.call("status")).bioEnrolled, false);
  ok(await env.call("lock"));
  assert.equal(err(await env.call("bioCheck", { masterPassword: PW })), "locked:none");
});

test("bioCheck is refused in a biometric session", async () => {
  const env = await enrolled();
  await bioSession(env);
  assert.equal(err(await env.call("bioCheck", { masterPassword: PW })), "locked:password-required");
});

test("cancelled enrolment (password checked, passkey ceremony cancelled): nothing is stored", async () => {
  const env = await ready();
  ok(await env.call("bioCheck", { masterPassword: PW }));
  // The page stops after NotAllowedError: no bioEnrol call follows.
  noRecords(env);
  assert.equal((await env.payload()).security, undefined);
  ok(await env.call("listAccounts"));
});

test("partial failure: the session ends between check and enrolment; nothing is stored, a retry works", async () => {
  const env = await ready();
  ok(await env.call("bioCheck", { masterPassword: PW }));
  const ceremony = { credentialId: "Y3JlZC0y", prfSalt: b64(rnd(32)), prf: b64(rnd(32)) };
  env.clk.advance(60 * MIN); // auto-lock while the passkey dialog was open
  assert.match(err(await env.call("bioEnrol", { masterPassword: PW, ...ceremony })), /^locked:/);
  noRecords(env);
  assert.equal((await env.payload()).security, undefined, "vault keeps no anchor");
  ok(await env.call("unlock", { password: PW }));
  ok(await env.call("bioEnrol", { masterPassword: PW, ...ceremony }));
  assert.equal(ok(await env.call("status")).bioEnrolled, true);
});

test("partial failure: the vault commit fails after the records were written; records go, the session and vault stay usable", async () => {
  const env = await ready();
  const set = env.local.set;
  let fail = true;
  env.local.set = async (obj) => { if (fail && "vault" in obj) { fail = false; throw new Error("quota"); } return set(obj); };
  const vaultBefore = JSON.stringify((await env.local.get("vault")).vault);
  const r = await env.call("bioEnrol", { masterPassword: PW, credentialId: "Y3JlZC0z", prfSalt: b64(rnd(32)), prf: b64(rnd(32)) });
  assert.equal(r.ok, false);
  noRecords(env);
  assert.equal(JSON.stringify((await env.local.get("vault")).vault), vaultBefore, "vault unchanged");
  const s = await env.sess();
  assert.equal(s.level, "password");
  assert.equal(s.cvKey ?? null, null, "session keys rolled back");
  ok(await env.call("listAccounts"));
  // Safe recovery: a new enrolment (the user's next attempt, new passkey) succeeds.
  ok(await env.call("bioEnrol", { masterPassword: PW, credentialId: "Y3JlZC00", prfSalt: b64(rnd(32)), prf: b64(rnd(32)) }));
  assert.equal(ok(await env.call("status")).bioEnrolled, true);
});

// D-10a: in a biometric session every protected setting and every vault change is refused by the
// background, whatever the page shows; presentation preferences never reach the vault.
test("D-10a backend: a biometric session cannot change lock settings, order, enrolment or entries", async () => {
  const env = await enrolled();
  const list = ok(await env.call("listAccounts"));
  const vaultBefore = JSON.stringify((await env.local.get("vault")).vault);
  await bioSession(env);
  const id = list.accounts[2].id, revision = list.revision;
  for (const [cmd, args] of [
    ["setSecuritySettings", { autoLockMinutes: 240, idleLock: false, idleLockMinutes: 60 }],
    ["moveAccount", { id, toIndex: 0, revision }],
    ["updateAccount", { id, revision, patch: { name: "x" } }],
    ["deleteAccount", { id, revision }],
    ["bioCheck", { masterPassword: PW }],
    ["bioEnrol", { masterPassword: PW, credentialId: "eA", prfSalt: b64(rnd(32)), prf: b64(rnd(32)) }],
    ["bioDisable", { masterPassword: PW }],
  ]) assert.equal(err(await env.call(cmd, args)), "locked:password-required", cmd);
  assert.equal(JSON.stringify((await env.local.get("vault")).vault), vaultBefore, "vault unchanged");
  assert.equal(ok(await env.call("status")).level, "biometric", "the session stays a biometric one");
});

test("D-10a page: lock settings are disabled with a note outside a password session; sorting stays a view preference", () => {
  const js = readFileSync(new URL("../src/options/options.js", import.meta.url), "utf8");
  const html = readFileSync(new URL("../src/options/options.html", import.meta.url), "utf8");
  assert.match(js, /f\.autoLockMinutes\.disabled = f\.idleLock\.disabled = !securityEditable;/);
  assert.match(js, /f\.idleLockMinutes\.disabled = !securityEditable \|\| !s\.idleLock;/);
  assert.match(js, /let securityEditable = false;/, "disabled until a password session is shown");
  const locked = js.slice(js.indexOf("async function showLocked("), js.indexOf("\n}\n", js.indexOf("async function showLocked(")));
  assert.match(locked, /setSecurityEditable\(false\)/, "locked and biometric sessions disable them");
  const unlocked = js.slice(js.indexOf("async function refresh("), js.indexOf("\n}\n", js.indexOf("async function refresh(")));
  assert.match(unlocked, /setSecurityEditable\(true\)/, "only after listAccounts succeeded (a password-level command)");
  const lockSection = html.slice(html.indexOf('<section id="lockSettings">'), html.indexOf("</section>", html.indexOf('<section id="lockSettings">')));
  assert.match(lockSection, /id="lockSettingsLocked"[^>]*data-i18n="lockSettingsLocked"/);
  assert.ok(lockSection.indexOf('id="lockSettingsLocked"') < lockSection.indexOf('name="autoLockMinutes"'), "the note precedes the fields");
  // Sorting is a display preference (storage.local, never the vault); manual order is moveAccount (password).
  assert.doesNotMatch(js, /\bsort\.disabled\b/, "the sort choice stays usable");
  assert.ok(!["sort", "language"].some((k) => /SECURITY_FIELDS = \[[^\]]*"/.test(js) && js.match(/SECURITY_FIELDS = \[([^\]]*)\]/)[1].includes(`"${k}"`)));
});
