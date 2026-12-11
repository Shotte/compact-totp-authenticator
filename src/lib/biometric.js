// Biometric unlocking, page side (1.2, docs/S2-ARCHITECTURE-1.2.md §1.1, §7, gate G-S3-6).
// WebAuthn runs only in extension pages opened as tabs: Firefox closes the popup during a
// WebAuthn prompt (bug 2026687). The PRF output goes to the background once and is overwritten.
import { toB64, fromB64 } from "./crypto.js";
import { RP_ID } from "./codeview.js";

export const RP_ORIGINS = { origins: [`https://${RP_ID}/*`] };

// G-S3-6: offered only on platforms with real-device validation. Desktop waits for the S1
// Windows Hello matrix (D-B8); the Chromium build also for its RP ID decision (D-B9).
const VALIDATED = { android: true, desktop: false };

export async function biometricSupported() {
  if (typeof browser.runtime.getBrowserInfo !== "function") return false; // Chromium build
  const os = (await browser.runtime.getPlatformInfo().catch(() => ({}))).os;
  if (!VALIDATED[os === "android" ? "android" : "desktop"]) return false;
  if (typeof PublicKeyCredential === "undefined") return false;
  try { if (!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return false; }
  catch { return false; }
  try { if ((await PublicKeyCredential.getClientCapabilities?.())?.["extension:prf"] === false) return false; }
  catch { /* capability unknown: the ceremony decides */ }
  return true;
}

const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const b64u = {
  encode: (buf) => toB64(new Uint8Array(buf)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
  decode: (s) => fromB64(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)),
};
export class BiometricError extends Error {
  constructor(reason) { super(`biometric:${reason}`); this.reason = reason; }
}
const prfOf = (cred) => {
  const r = cred.getClientExtensionResults().prf?.results?.first;
  return r ? new Uint8Array(r) : null;
};

// PRF output for an enrolled credential (unlock, and enrolment where create() returns none).
export async function getPrf(credentialId, prfSaltB64) {
  const cred = await navigator.credentials.get({ publicKey: {
    rpId: RP_ID, challenge: rnd(32), allowCredentials: [{ type: "public-key", id: b64u.decode(credentialId) }],
    userVerification: "required", timeout: 120_000, extensions: { prf: { eval: { first: fromB64(prfSaltB64) } } } } });
  const prf = prfOf(cred);
  if (!prf || prf.length !== 32) throw new BiometricError("no-prf");
  return prf;
}

// Enrolment ceremony: a resident platform passkey with user verification and PRF. Returns what
// bioEnrol needs; the caller sends it at once.
export async function createPasskey() {
  const salt = rnd(32);
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { id: RP_ID, name: "Compact TOTP Authenticator" },
    user: { id: rnd(16), name: "Compact TOTP Authenticator", displayName: "Compact TOTP Authenticator" },
    challenge: rnd(32), pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" },
    timeout: 120_000, extensions: { prf: { eval: { first: salt } } } } });
  if (cred.getClientExtensionResults().prf?.enabled === false) throw new BiometricError("no-prf");
  const credentialId = b64u.encode(cred.rawId);
  const flags = new Uint8Array(cred.response.getAuthenticatorData?.() ?? new ArrayBuffer(37))[32];
  const prfSalt = toB64(salt);
  const prf = prfOf(cred) ?? await getPrf(credentialId, prfSalt); // Android returns none on create (S0)
  const out = { credentialId, prfSalt, prf: toB64(prf), backupEligible: !!(flags & 0x08), backedUp: !!(flags & 0x10) };
  prf.fill(0);
  return out;
}
