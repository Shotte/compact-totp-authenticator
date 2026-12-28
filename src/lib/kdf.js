// Master password → non-extractable AES-256-GCM key via PBKDF2-HMAC-SHA-256 (C2).
// The password and raw key material never leave Web Crypto or this function's scope.
import { toB64, fromB64 } from "./crypto.js";
import { isValidKdf, VaultError } from "./vault.js";
import { InputError } from "./accounts.js";
import { MAX_PASSWORD_LENGTH, normalizePassword } from "./password-rules.js";
export { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH, normalizePassword, checkNewPassword } from "./password-rules.js";

export const DEFAULT_ITERATIONS = 600_000;

export function newKdf() {
  return { name: "PBKDF2", hash: "SHA-256", iterations: DEFAULT_ITERATIONS,
    salt: toB64(crypto.getRandomValues(new Uint8Array(16))) };
}

async function passwordKey(password) {
  if (typeof password !== "string" || [...password].length > MAX_PASSWORD_LENGTH) throw new InputError("password");
  return crypto.subtle.importKey("raw", new TextEncoder().encode(normalizePassword(password)),
    "PBKDF2", false, ["deriveKey", "deriveBits"]);
}

// kdf comes from an untrusted header: validated (bounded) BEFORE deriving. The result is
// only trusted once it has authenticated a vault ciphertext.
export async function deriveKey(password, kdf) {
  if (!isValidKdf(kdf)) throw new VaultError("header");
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: kdf.hash, iterations: kdf.iterations, salt: fromB64(kdf.salt) },
    await passwordKey(password), { name: "AES-GCM", length: 256 }, false,
    ["encrypt", "decrypt", "wrapKey", "unwrapKey"]); // 1.2: wraps K_cv and K_sign (S2 §1); same key bits
}

// The same key as base64, for the shared vault only (#24): kept inside the encrypted local vault, because the
// shared password is not the one entered at the unlock. Imported non-extractable for every use.
export async function deriveRaw(password, kdf) {
  if (!isValidKdf(kdf)) throw new VaultError("header");
  return toB64(await pbkdf2Bits(password, fromB64(kdf.salt), kdf.iterations, 256));
}
export const importRaw = (key) => crypto.subtle.importKey("raw", fromB64(key), "AES-GCM", false, ["encrypt", "decrypt"]);

// Published PBKDF2 vectors and deriveRaw(); same import path as deriveKey, arbitrary salt.
export async function pbkdf2Bits(password, salt, iterations, bits) {
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", iterations, salt }, await passwordKey(password), bits));
}
