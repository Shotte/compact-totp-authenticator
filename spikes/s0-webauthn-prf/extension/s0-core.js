// S0 biometric spike (owner authorization 2026-12-03): pure helpers, no browser API besides Web
// Crypto. Synthetic data only; never touches CTA storage. The PRF output is key material: it is
// only used to derive a wrapping key and as a short SHA-256 fingerprint to compare runs; it is
// never stored or reported.

export const PAYLOAD = "CTA-S0-SYNTHETIC-PAYLOAD-2026"; // stands in for a wrapped code-view key
const enc = new TextEncoder(), dec = new TextDecoder();

export const b64u = {
  encode: (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
  decode: (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0)),
};

// A registrable host name only (no scheme, port, path, IP address or single label).
export function validRpId(s) {
  return typeof s === "string" && s.length <= 253 && /^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/.test(s) && !/^\d+(\.\d+){3}$/.test(s);
}

// PRF output (32 bytes) → non-extractable AES-256-GCM wrapping key (HKDF-SHA-256).
export async function kekFromPrf(prf) {
  const base = await crypto.subtle.importKey("raw", prf, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: enc.encode("CTA-S0 v1"), info: enc.encode("code-view key wrap") },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

// Short fingerprint to compare PRF outputs across runs without revealing them.
export async function fingerprint(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function seal(key, text = PAYLOAD) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv: b64u.encode(iv), ct: b64u.encode(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(text))) };
}
export async function open(key, sealed) {
  try { return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64u.decode(sealed.iv) }, key, b64u.decode(sealed.ct))) === PAYLOAD; }
  catch { return false; }
}

// authenticatorData flags: UP (0x01), UV (0x04), BE (0x08), BS (0x10).
export function flags(authData) {
  const f = new Uint8Array(authData)[32];
  return { up: !!(f & 0x01), uv: !!(f & 0x04), backupEligible: !!(f & 0x08), backedUp: !!(f & 0x10) };
}

// Report entries: only whitelisted, non-secret fields (no salt, no PRF output, no credential id).
const ALLOWED = ["at", "step", "ok", "error", "errorName", "detail", "prfEnabled", "prfOnCreate", "prfOnGet", "fp", "sameAsEnrolled", "decryptOk",
  "uv", "up", "backupEligible", "backedUp", "origin", "rpId", "env", "permission", "expectation", "durationMs", "target", "rpMode"];
export function sanitize(entry) {
  const out = {};
  for (const k of ALLOWED) if (entry[k] !== undefined) out[k] = entry[k];
  return out;
}
