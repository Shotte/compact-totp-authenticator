// Master and export password rules. No key code here: the settings page checks with the same rules (#175),
// and pages must not load kdf.js.
import { InputError } from "./accounts.js";

export const MIN_PASSWORD_LENGTH = 12;    // code points; passphrases encouraged, no class rules
export const MAX_PASSWORD_LENGTH = 1024;  // bounds hashing work for untrusted input

// Same normalization for setup, unlock and password change (NFC).
export const normalizePassword = (password) => String(password).normalize("NFC");

// Rules for a NEW password (setup and change). Unlock only enforces the maximum length.
export function checkNewPassword(password, confirm) {
  if (typeof password !== "string") throw new InputError("password");
  const p = normalizePassword(password);
  const length = [...p].length;
  if (length < MIN_PASSWORD_LENGTH) throw new InputError("password-short");
  if (length > MAX_PASSWORD_LENGTH) throw new InputError("password-long");
  if (confirm !== undefined && normalizePassword(confirm) !== p) throw new InputError("password-mismatch");
  return p;
}
