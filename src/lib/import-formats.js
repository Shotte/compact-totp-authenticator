// Text import formats (F1, #105): a list of otpauth://totp links and Google Authenticator
// "otpauth-migration://offline?data=…" exports, one URI per line. Pure: returns raw entries
// for planImport (legacy.js), which validates every entry like manual entry. Never writes.
import { InputError } from "./accounts.js";
import { parseOtpauth, labelName, MAX_MIGRATION_URI_LENGTH } from "./otpauth.js";
import { encodeBase32 } from "./base32.js";

// True when the text's first non-blank line is an otpauth or otpauth-migration URI.
export const isUriList = (text) => /^\s*otpauth(-migration)?:/i.test(text.replace(/^﻿/, ""));

// Returns at most max + 1 entries, so the caller can refuse "too-many" without parsing the
// rest. Each entry: { name, key, url, params } or { invalid: true, reason, name }.
export function parseUriList(text, max) {
  const entries = [];
  for (const raw of text.replace(/^﻿/, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    try {
      if (/^otpauth-migration:/i.test(line)) entries.push(...parseMigrationUri(line));
      else {
        const a = parseOtpauth(line);
        entries.push({ name: a.name, key: a.secret, url: "", params: { algorithm: a.algorithm, digits: a.digits, period: a.period } });
      }
    } catch (e) {
      if (!(e instanceof InputError)) throw e;
      entries.push({ invalid: true, reason: e.reason, name: "" });
    }
    if (entries.length > max) return entries.slice(0, max + 1);
  }
  return entries;
}

// Google Authenticator export. Payload (protobuf, field numbers from the publicly documented
// reverse-engineered schema; see docs/F0-IMPORT-FORMATS-1.2.md):
//   MigrationPayload { repeated OtpParameters otp_parameters = 1; int32 version = 2;
//     int32 batch_size = 3; int32 batch_index = 4; int32 batch_id = 5; }
//   OtpParameters { bytes secret = 1; string name = 2; string issuer = 3; Algorithm algorithm = 4;
//     DigitCount digits = 5; OtpType type = 6; int64 counter = 7; }
const ALGORITHM = { 0: "SHA-1", 1: "SHA-1", 2: "SHA-256", 3: "SHA-512" }; // 0 = unspecified (proto3 default); 4 = MD5 refused
const DIGITS = { 0: 6, 1: 6, 2: 8 }; // 0 = unspecified
const TOTP = 2, HOTP = 1;

// Bounds of one export (D-F3). Google puts about 10 accounts in one QR code; field lengths are
// far above any real secret (64 bytes for SHA-512) or name.
export const MAX_MIGRATION_ACCOUNTS = 100;
const MAX_SECRET_BYTES = 128, MAX_TEXT_BYTES = 512;

export function parseMigrationUri(line) {
  const { accounts } = decodeMigrationUri(line);
  if (!accounts.length) throw new InputError("otpauth-format");
  return accounts.map(toEntry);
}

// URI → { accounts, batchIndex, batchSize } (batchIndex counts from 0). Shared with the QR scan,
// which shows the batch position.
export function decodeMigrationUri(line) {
  if (line.length > MAX_MIGRATION_URI_LENGTH) throw new InputError("otpauth-size");
  let url;
  try { url = new URL(line); } catch { throw new InputError("otpauth-format"); }
  if (url.host.toLowerCase() !== "offline") throw new InputError("otpauth-format");
  // URLSearchParams turns an unescaped "+" into a space; Base64 never contains spaces.
  const data = (url.searchParams.get("data") ?? "").replace(/ /g, "+");
  if (!data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new InputError("otpauth-format");
  let bin;
  try { bin = atob(data); } catch { throw new InputError("otpauth-format"); }
  return decodeMigrationPayload(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

function toEntry(p) {
  const { name } = labelName(p.name, p.issuer || null);
  const invalid = (reason) => ({ invalid: true, reason, name });
  if (p.type === HOTP) return invalid("otpauth-hotp");
  if (p.type !== TOTP) return invalid("otpauth-format"); // unspecified or unknown OTP type: never guessed
  const algorithm = ALGORITHM[p.algorithm];
  if (!algorithm) return invalid("algorithm");
  const digits = DIGITS[p.digits];
  if (!digits) return invalid("digits");
  if (!p.secret.length) return invalid("secret-format");
  // The format has no period field; Google Authenticator always uses 30 s.
  return { name, key: encodeBase32(p.secret), url: "", params: { algorithm, digits, period: 30 } };
}

// Minimal protobuf reader, limited to the two known messages. Throws InputError("otpauth-format")
// on truncated input, varints longer than 10 bytes, lengths past the end, group wire types or a
// known field with the wrong wire type. Unknown fields are skipped. No recursion beyond
// OtpParameters. Input size is already bounded by MAX_MIGRATION_URI_LENGTH; account count and
// field lengths are bounded on top.
const bad = () => new InputError("otpauth-format");
const utf8 = new TextDecoder("utf-8", { fatal: true });

function reader(bytes) {
  let pos = 0;
  const varint = () => {
    let value = 0;
    for (let i = 0; i < 10; i++) {
      if (pos >= bytes.length) throw bad();
      const b = bytes[pos++];
      if (i === 9 && b > 1) throw bad(); // more than 64 bits
      value += (b & 0x7f) * 2 ** (7 * i); // precision loss above 2^53 is irrelevant: such values are refused or ignored
      if (b < 0x80) return value;
    }
    throw bad();
  };
  const take = (n) => {
    if (n > bytes.length - pos) throw bad();
    pos += n;
    return bytes.subarray(pos - n, pos);
  };
  // Calls onField(number, wireType, value) per field; value is a number (varint) or bytes.
  const fields = (onField) => {
    while (pos < bytes.length) {
      const key = varint();
      const number = Math.floor(key / 8), wire = key % 8;
      if (number < 1) throw bad();
      if (wire === 0) onField(number, 0, varint());
      else if (wire === 2) onField(number, 2, take(varint()));
      else if (wire === 1) onField(number, 1, take(8));
      else if (wire === 5) onField(number, 5, take(4));
      else throw bad(); // 3/4: deprecated groups; 6/7: invalid
    }
  };
  return { fields };
}

const expect = (wire, want) => { if (wire !== want) throw bad(); };

export function decodeMigrationPayload(bytes) {
  const out = { accounts: [], batchIndex: 0, batchSize: 1 };
  reader(bytes).fields((n, wire, v) => {
    if (n === 1) {
      expect(wire, 2);
      if (out.accounts.length >= MAX_MIGRATION_ACCOUNTS) throw new InputError("otpauth-size");
      out.accounts.push(decodeOtpParameters(v));
    } else if (n >= 2 && n <= 5) {
      expect(wire, 0); // version and batch id: not needed
      if (n === 3) out.batchSize = v;
      if (n === 4) out.batchIndex = v;
    }
  });
  return out;
}

function decodeOtpParameters(bytes) {
  const p = { secret: new Uint8Array(0), name: "", issuer: "", algorithm: 0, digits: 0, type: 0 };
  const text = (v) => { try { return utf8.decode(v); } catch { throw bad(); } };
  reader(bytes).fields((n, wire, v) => {
    if (n === 1) { expect(wire, 2); if (v.length > MAX_SECRET_BYTES) throw bad(); p.secret = v; }
    else if (n === 2) { expect(wire, 2); if (v.length > MAX_TEXT_BYTES) throw bad(); p.name = text(v); }
    else if (n === 3) { expect(wire, 2); if (v.length > MAX_TEXT_BYTES) throw bad(); p.issuer = text(v); }
    else if (n === 4) { expect(wire, 0); p.algorithm = v; }
    else if (n === 5) { expect(wire, 0); p.digits = v; }
    else if (n === 6) { expect(wire, 0); p.type = v; }
    else if (n === 7) expect(wire, 0); // HOTP counter: not used
  });
  return p;
}
