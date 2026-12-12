// Code-view keys for biometric unlocking (1.2, docs/S2-ARCHITECTURE-1.2.md §1, §1.1, §2, §4).
// Pure Web Crypto, no storage access: lib/service.js decides when these run and where the
// records go. Raw key bytes never appear in JavaScript: K_cv and K_sign are moved only with
// wrapKey/unwrapKey, and an extractable CryptoKey exists only inside enrol() and rewrap().
import { toB64, fromB64 } from "./crypto.js";

// RP ID of every CTA passkey (owner decision 2026-12-03, docs/PROPOSAL-WEBAUTHN-RP-ID.md).
export const RP_ID = "compact-totp-auth.github.io";

const { subtle } = globalThis.crypto;
const enc = new TextEncoder();
const AES = { name: "AES-GCM", length: 256 };
const ECDSA = { name: "ECDSA", namedCurve: "P-256" };
const SIG = { name: "ECDSA", hash: "SHA-256" };
const HKDF_INFO = "CTA 1.2 code-view wrap v1";
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const gcm = (iv, aad) => ({ name: "AES-GCM", iv, additionalData: enc.encode(aad), tagLength: 128 });

export class CodeViewError extends Error {
  constructor(reason) { super(`codeview:${reason}`); this.code = "codeview"; this.reason = reason; }
}

// Wrap AADs (§1.1): generation = K_pw generation (vault KDF salt), spki = SHA-256 of the K_sign
// public key. The hash in AAD_bio is the trust anchor of the biometric session (§4).
export const aadPw = (generation, spki) => `cv_wrap_pw|v1|${generation}|${spki}`;
export const aadBio = (credentialId, spki) => `cv_wrap_bio|v1|${credentialId}|${spki}`;
export const aadSign = (generation, spki) => `cv_sign|v1|${generation}|${spki}`;
const aadStore = (spki) => `cv_store|v1|${spki}`;

export async function spkiHash(publicKeyB64) {
  const d = new Uint8Array(await subtle.digest("SHA-256", fromB64(publicKeyB64)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// K_bio: HKDF-SHA-256 of the 32-byte PRF output, non-extractable. The caller's copy of the
// output is overwritten; JavaScript cannot guarantee that no other copy exists (§8).
async function bioKey(prf, hkdfSalt, usages) {
  const ikm = await subtle.importKey("raw", prf, "HKDF", false, ["deriveKey"]);
  prf.fill(0);
  return subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: hkdfSalt, info: enc.encode(HKDF_INFO) },
    ikm, AES, false, usages);
}

async function wrap(format, key, kek, aad) {
  const iv = rnd(12);
  return { v: 1, iv: toB64(iv), ct: toB64(new Uint8Array(await subtle.wrapKey(format, key, kek, gcm(iv, aad)))) };
}
function unwrap(format, rec, kek, aad, alg, extractable, usages) {
  return subtle.unwrapKey(format, fromB64(rec.ct), kek, gcm(fromB64(rec.iv), aad), alg, extractable, usages);
}
const isRec = (r) => r && r.v === 1 && typeof r.iv === "string" && typeof r.ct === "string";

// Enrolment (password session): new K_cv and K_sign, wrapped under K_pw and K_bio. Returns the
// device-local records, the vault anchor and the non-extractable session keys.
export async function enrol({ pwKey, generation, prf, credentialId, prfSalt, backupEligible = false, backedUp = false, now }) {
  const sign = await subtle.generateKey(ECDSA, true, ["sign", "verify"]);
  const publicKey = toB64(new Uint8Array(await subtle.exportKey("spki", sign.publicKey)));
  const spki = await spkiHash(publicKey);
  const cv = await subtle.generateKey(AES, true, ["encrypt", "decrypt"]); // extractable only inside this function
  const hkdfSalt = rnd(32);
  const kBio = await bioKey(prf, hkdfSalt, ["wrapKey", "unwrapKey"]);
  const cvWrapPw = await wrap("raw", cv, pwKey, aadPw(generation, spki));
  const cvWrapBio = { ...(await wrap("raw", cv, kBio, aadBio(credentialId, spki))), credentialId, prfSalt,
    hkdfSalt: toB64(hkdfSalt), backupEligible: backupEligible === true, backedUp: backedUp === true, createdAt: now };
  const cvSign = { ...(await wrap("pkcs8", sign.privateKey, pwKey, aadSign(generation, spki))), publicKey };
  const keys = await openPw({ pwKey, generation, spki, records: { cv_wrap_pw: cvWrapPw, cv_sign: cvSign } });
  return { records: { cv_wrap_pw: cvWrapPw, cv_wrap_bio: cvWrapBio, cv_sign: cvSign }, anchor: { credentialId, spki }, ...keys };
}

// Password session with enrolment: K_cv (encrypt, decrypt) and K_sign (sign), non-extractable.
// spki is the anchor from the vault; a swapped public key gives another AAD and fails here.
export async function openPw({ pwKey, generation, spki, records }) {
  const { cv_wrap_pw: w, cv_sign: s } = records;
  if (!isRec(w) || !isRec(s) || typeof s.publicKey !== "string" || await spkiHash(s.publicKey) !== spki) throw new CodeViewError("anchor");
  try {
    const cvKey = await unwrap("raw", w, pwKey, aadPw(generation, spki), "AES-GCM", false, ["encrypt", "decrypt"]);
    const signKey = await unwrap("pkcs8", s, pwKey, aadSign(generation, spki), ECDSA, false, ["sign"]);
    return { cvKey, signKey, publicKey: s.publicKey, spki };
  } catch { throw new CodeViewError("unwrap"); }
}

// Biometric unlock: K_cv decrypt-only. The anchor is the public-key hash inside AAD_bio, so a
// swapped key or wrap cannot be made to open without the passkey (§4).
export async function openBio({ prf, records }) {
  const { cv_wrap_bio: b, cv_sign: s } = records;
  if (!isRec(b) || typeof b.credentialId !== "string" || typeof b.hkdfSalt !== "string" || !isRec(s) || typeof s.publicKey !== "string") {
    prf.fill(0);
    throw new CodeViewError("missing");
  }
  const spki = await spkiHash(s.publicKey);
  try {
    const kBio = await bioKey(prf, fromB64(b.hkdfSalt), ["unwrapKey"]);
    const cvKey = await unwrap("raw", b, kBio, aadBio(b.credentialId, spki), "AES-GCM", false, ["decrypt"]);
    return { cvKey, publicKey: s.publicKey, spki, credentialId: b.credentialId };
  } catch { throw new CodeViewError("unwrap"); }
}

// Password change: K_cv and K_sign move from the old to the new K_pw. A transient extractable
// CryptoKey, never raw bytes (§1.1).
export async function rewrap({ oldKey, newKey, oldGeneration, newGeneration, spki, records }) {
  const { cv_wrap_pw: w, cv_sign: s } = records;
  if (!isRec(w) || !isRec(s) || await spkiHash(s.publicKey) !== spki) throw new CodeViewError("anchor");
  try {
    const cv = await unwrap("raw", w, oldKey, aadPw(oldGeneration, spki), "AES-GCM", true, ["encrypt", "decrypt"]);
    const priv = await unwrap("pkcs8", s, oldKey, aadSign(oldGeneration, spki), ECDSA, true, ["sign"]);
    return {
      cv_wrap_pw: await wrap("raw", cv, newKey, aadPw(newGeneration, spki)),
      cv_sign: { ...(await wrap("pkcs8", priv, newKey, aadSign(newGeneration, spki))), publicKey: s.publicKey },
    };
  } catch { throw new CodeViewError("unwrap"); }
}

const signed = (st) => enc.encode(JSON.stringify([st.v, st.vaultRevision, st.createdAt, st.iv, st.ct]));

// cv_store (§2): the code-view copy of the accounts and the security settings, encrypted with
// K_cv and signed with K_sign. Password session only.
export async function sealStore({ cvKey, signKey, spki, vaultRevision, createdAt, content }) {
  const iv = rnd(12);
  const ct = await subtle.encrypt(gcm(iv, aadStore(spki)), cvKey, enc.encode(JSON.stringify(content)));
  const st = { v: 1, vaultRevision, createdAt, iv: toB64(iv), ct: toB64(new Uint8Array(ct)) };
  return { ...st, sig: toB64(new Uint8Array(await subtle.sign(SIG, signKey, signed(st)))) };
}

// Signature first (anchored public key), then decryption. Any failure: CodeViewError.
export async function openStore({ cvKey, publicKey, store }) {
  if (!store || store.v !== 1 || !Number.isSafeInteger(store.vaultRevision) || !Number.isFinite(store.createdAt)
    || typeof store.iv !== "string" || typeof store.ct !== "string" || typeof store.sig !== "string") throw new CodeViewError("store");
  try {
    const pub = await subtle.importKey("spki", fromB64(publicKey), ECDSA, false, ["verify"]);
    if (!(await subtle.verify(SIG, pub, fromB64(store.sig), signed(store)))) throw new CodeViewError("signature");
    const pt = await subtle.decrypt(gcm(fromB64(store.iv), aadStore(await spkiHash(publicKey))), cvKey, fromB64(store.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  } catch (e) { throw e instanceof CodeViewError ? e : new CodeViewError("store"); }
}
