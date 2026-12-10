// S2 key-handling prototype (CTA 1.2.0, docs/S2-ARCHITECTURE-1.2.md §1, §4, §9). Not product code:
// it proves the WebCrypto properties the S2 design relies on, with synthetic data only.
// Run: node --test spikes/s2-keys/s2-keys.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";

const { subtle } = globalThis.crypto;
const enc = (s) => new TextEncoder().encode(s);
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const hex = (buf) => Buffer.from(buf).toString("hex");
const gcm = (iv, aad) => ({ name: "AES-GCM", iv, additionalData: enc(aad), tagLength: 128 });

// Same derivation as src/lib/kdf.js (vault v1), usages as given. Low iteration count: speed only.
async function kpw(password, salt, usages) {
  const base = await subtle.importKey("raw", enc(password), "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", iterations: 1000, salt }, base,
    { name: "AES-GCM", length: 256 }, false, usages);
}
// K_bio = HKDF-SHA-256(PRF output), non-extractable, wrap/unwrap only (§1).
async function kbio(prf, hkdfSalt) {
  const ikm = await subtle.importKey("raw", prf, "HKDF", false, ["deriveKey"]);
  prf.fill(0); // best effort: JS gives no guarantee about other copies
  return subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: hkdfSalt, info: enc("CTA 1.2 code-view wrap v1") },
    ikm, { name: "AES-GCM", length: 256 }, false, ["wrapKey", "unwrapKey"]);
}
const spkiHash = async (pub) => hex(await subtle.digest("SHA-256", await subtle.exportKey("spki", pub)));
const wrapAad = (label, generation, hash) => `${label}|v1|${generation}|${hash}`;

async function enrol() {
  const salt = rnd(16);
  const pw = await kpw("synthetic-test-password", salt, ["encrypt", "decrypt", "wrapKey", "unwrapKey"]);
  const sign = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const hash = await spkiHash(sign.publicKey);
  const cv = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]); // extractable only here
  const prf = rnd(32), hkdfSalt = rnd(32);
  const bio = await kbio(prf.slice(), hkdfSalt);
  const ivPw = rnd(12), ivBio = rnd(12);
  const wrapPw = await subtle.wrapKey("raw", cv, pw, gcm(ivPw, wrapAad("cv_wrap_pw", 1, hash)));
  const wrapBio = await subtle.wrapKey("raw", cv, bio, gcm(ivBio, wrapAad("cv_wrap_bio", 1, hash)));
  return { salt, pw, sign, hash, prf, hkdfSalt, ivPw, ivBio, wrapPw, wrapBio };
}
// Biometric session: K_cv imported non-extractable, decrypt only.
const bioUnlock = async (e, prf, publicKey) =>
  subtle.unwrapKey("raw", e.wrapBio, await kbio(prf.slice(), e.hkdfSalt),
    gcm(e.ivBio, wrapAad("cv_wrap_bio", 1, await spkiHash(publicKey))), "AES-GCM", false, ["decrypt"]);

test("K_cv in a biometric session is non-extractable and decrypt-only", async () => {
  const e = await enrol();
  const cv = await bioUnlock(e, e.prf, e.sign.publicKey);
  assert.equal(cv.extractable, false);
  await assert.rejects(subtle.exportKey("raw", cv));
  await assert.rejects(subtle.encrypt(gcm(rnd(12), "x"), cv, enc("forged code-view store")));
});

test("replacing the stored public key breaks the K_cv unwrap (trust anchor in the wrap AAD)", async () => {
  const e = await enrol();
  const attacker = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  await assert.rejects(bioUnlock(e, e.prf, attacker.publicKey));
  const pwUnwrap = subtle.unwrapKey("raw", e.wrapPw, e.pw,
    gcm(e.ivPw, wrapAad("cv_wrap_pw", 1, await spkiHash(attacker.publicKey))), "AES-GCM", false, ["decrypt"]);
  await assert.rejects(pwUnwrap);
});

test("an attacker-signed code-view store fails against the anchored key", async () => {
  const e = await enrol();
  const attacker = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const data = enc(JSON.stringify({ v: 1, vaultRevision: 7, autoLockMinutes: 240 }));
  const sig = await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, attacker.privateKey, data);
  assert.equal(await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, e.sign.publicKey, sig, data), false);
});

test("another PRF output or another HKDF salt does not unwrap K_cv", async () => {
  const e = await enrol();
  await assert.rejects(bioUnlock(e, rnd(32), e.sign.publicKey));
  await assert.rejects(subtle.unwrapKey("raw", e.wrapBio, await kbio(e.prf.slice(), rnd(32)),
    gcm(e.ivBio, wrapAad("cv_wrap_bio", 1, e.hash)), "AES-GCM", false, ["decrypt"]));
});

test("password change re-wraps K_cv without raw key bytes in JS", async () => {
  const e = await enrol();
  const aad = wrapAad("cv_wrap_pw", 1, e.hash);
  const transient = await subtle.unwrapKey("raw", e.wrapPw, e.pw, gcm(e.ivPw, aad), "AES-GCM", true, ["encrypt", "decrypt"]);
  const salt2 = rnd(16), iv2 = rnd(12);
  const pw2 = await kpw("synthetic-new-password", salt2, ["encrypt", "decrypt", "wrapKey", "unwrapKey"]);
  const wrap2 = await subtle.wrapKey("raw", transient, pw2, gcm(iv2, aad));
  const cv = await subtle.unwrapKey("raw", wrap2, pw2, gcm(iv2, aad), "AES-GCM", false, ["encrypt", "decrypt"]);
  assert.equal(cv.extractable, false);
  // the biometric wrap of the same K_cv still opens data sealed under the re-wrapped key
  const iv = rnd(12);
  const ct = await subtle.encrypt(gcm(iv, "cv_store"), cv, enc("ok"));
  const bio = await bioUnlock(e, e.prf, e.sign.publicKey);
  assert.equal(new TextDecoder().decode(await subtle.decrypt(gcm(iv, "cv_store"), bio, ct)), "ok");
});

test("vault v1 compatibility: extra wrap usages on K_pw do not change the key", async () => {
  const salt = rnd(16), iv = rnd(12);
  const v11 = await kpw("synthetic-test-password", salt, ["encrypt", "decrypt"]); // 1.1 usages
  const v12 = await kpw("synthetic-test-password", salt, ["encrypt", "decrypt", "wrapKey", "unwrapKey"]);
  const ct = await subtle.encrypt(gcm(iv, "vault-header"), v11, enc('{"accounts":[]}'));
  assert.equal(new TextDecoder().decode(await subtle.decrypt(gcm(iv, "vault-header"), v12, ct)), '{"accounts":[]}');
  const back = await subtle.encrypt(gcm(iv, "vault-header"), v12, enc("x"));
  assert.equal(new TextDecoder().decode(await subtle.decrypt(gcm(iv, "vault-header"), v11, back)), "x");
});

test("a K_cv wrap cannot be passed off as a vault ciphertext (domain separation by AAD)", async () => {
  const e = await enrol();
  await assert.rejects(subtle.decrypt(gcm(e.ivPw, "vault-header"), e.pw, e.wrapPw));
});
