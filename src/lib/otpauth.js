// Parses an otpauth://totp URI (Key Uri Format) into account fields for a preview.
// Pure: no storage, no DOM, no logging. The result is only shown to the user; the vault write
// goes through the normal addAccount message, which validates again.
import { InputError, checkSecret } from "./accounts.js";

export const MAX_URI_LENGTH = 2048;
// Google Authenticator export QR codes carry several accounts; a full QR code (version 40, byte
// mode) holds at most 2953 bytes. Measurement: docs/F0-IMPORT-FORMATS-1.2.md §3.
export const MAX_MIGRATION_URI_LENGTH = 4096;
export const isMigrationUri = (text) => typeof text === "string" && /^\s*otpauth-migration:/i.test(text);
const ALGO = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" };

export function parseOtpauth(input) {
  if (typeof input !== "string") throw new InputError("otpauth-format");
  const text = input.trim();
  if (!text) throw new InputError("otpauth-format");
  if (text.length > MAX_URI_LENGTH) throw new InputError("otpauth-size");
  const scheme = text.slice(0, text.indexOf(":") + 1).toLowerCase();
  if (scheme !== "otpauth:") throw new InputError(scheme === "otpauth-migration:" ? "otpauth-migration" : "otpauth-scheme");
  let url;
  try { url = new URL(text); } catch { throw new InputError("otpauth-format"); }
  const type = url.host.toLowerCase();
  if (type !== "totp") throw new InputError(type === "hotp" ? "otpauth-hotp" : "otpauth-format");

  let label;
  try { label = decodeURIComponent(url.pathname.replace(/^\//, "")); } catch { throw new InputError("otpauth-format"); }
  const p = url.searchParams;
  const { issuer, account, name } = labelName(label, p.get("issuer"));

  const rawSecret = p.get("secret");
  if (!rawSecret) throw new InputError("otpauth-secret");
  let checked;
  try { checked = checkSecret(rawSecret); } catch { throw new InputError("otpauth-secret"); }

  const algorithm = p.has("algorithm") ? ALGO[p.get("algorithm").toUpperCase()] : "SHA-1";
  if (!algorithm) throw new InputError("algorithm");
  const digits = p.has("digits") ? Number(p.get("digits")) : 6;
  if (![6, 7, 8].includes(digits)) throw new InputError("digits");
  const period = p.has("period") ? Number(p.get("period")) : 30;
  if (!Number.isInteger(period) || period < 10 || period > 300) throw new InputError("period");

  return { name, issuer, account, secret: checked.secret, warnings: checked.warnings, algorithm, digits, period };
}

// "Issuer:account" label plus an optional issuer field → CTA display name "Issuer (account)".
// Shared with the Google Authenticator migration import, so both name accounts the same way.
export function labelName(label, issuerParam) {
  const colon = label.indexOf(":");
  const labelIssuer = colon >= 0 ? label.slice(0, colon).trim() : "";
  const account = (colon >= 0 ? label.slice(colon + 1) : label).trim();
  const issuer = (issuerParam ?? labelIssuer).trim();
  const name = (issuer && account && issuer !== account ? `${issuer} (${account})` : issuer || account).slice(0, 100);
  return { issuer, account, name };
}
