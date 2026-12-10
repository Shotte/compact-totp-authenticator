// F1 (#105): otpauth:// URI lists and Google Authenticator otpauth-migration:// exports through
// the C5 import pipeline. Every payload is encoded by hand here from synthetic secrets.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createService } from "../src/lib/service.js";
import { planImport, previewImport, MAX_IMPORT_ENTRIES } from "../src/lib/legacy.js";
import { readFileSync } from "node:fs";
import { decodeMigrationPayload, decodeMigrationUri, parseMigrationUri, isUriList, MAX_MIGRATION_ACCOUNTS } from "../src/lib/import-formats.js";
import { decodeBase32, encodeBase32 } from "../src/lib/base32.js";
import { MAX_URI_LENGTH, MAX_MIGRATION_URI_LENGTH, isMigrationUri, parseOtpauth } from "../src/lib/otpauth.js";
import { syntheticSecret } from "./helpers/fixtures.mjs";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";

const S = (i) => syntheticSecret(i);

// --- minimal protobuf encoder (test only) ---
const varint = (n) => { const out = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 0x80; out.push(b); } while (n); return out; };
const field = (number, wire, value) => {
  const key = varint(number * 8 + wire);
  if (wire === 0) return [...key, ...varint(value)];
  const bytes = typeof value === "string" ? [...new TextEncoder().encode(value)] : [...value];
  return [...key, ...varint(bytes.length), ...bytes];
};
// otp: { secret (Base32), name, issuer, algorithm, digits, type }
const otpParams = ({ secret, name = "", issuer = "", algorithm = 1, digits = 1, type = 2, counter }) => [
  ...field(1, 2, decodeBase32(secret)), ...(name ? field(2, 2, name) : []), ...(issuer ? field(3, 2, issuer) : []),
  ...field(4, 0, algorithm), ...field(5, 0, digits), ...field(6, 0, type), ...(counter !== undefined ? field(7, 0, counter) : []),
];
const payload = (otps, extra = []) => Uint8Array.from([...otps.flatMap((o) => field(1, 2, otpParams(o))),
  ...field(2, 0, 1), ...field(3, 0, 1), ...field(4, 0, 0), ...field(5, 0, 12345), ...extra]);
const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
const migrationUri = (bytes) => `otpauth-migration://offline?data=${encodeURIComponent(b64(bytes))}`;
const totpUri = (label, secret, q = "") => `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}${q}`;

// --- format detection and URI list ---
test("detection: otpauth and otpauth-migration text are URI lists; JSON is not", () => {
  assert.ok(isUriList("otpauth://totp/x?secret=A"));
  assert.ok(isUriList("﻿\n  OTPAUTH-MIGRATION://offline?data=AA"));
  assert.ok(!isUriList('{"otp_list":[]}'));
  assert.ok(!isUriList("https://example.com"));
});

test("URI list: one per line, blank lines and whitespace tolerated, issuer+name like the otpauth parser", () => {
  const text = `\r\n  ${totpUri("Example Mail:alice", S(1))}&issuer=Example%20Mail  \r\n\n\t${totpUri("Demo Cloud", S(2), "&algorithm=SHA256&digits=8&period=60")}\n\n`;
  const p = planImport(text, []);
  assert.equal(p.format, "otpauth");
  assert.deepEqual(p.rows.map((r) => [r.name, r.status, r.algorithm, r.digits, r.period]),
    [["Example Mail (alice)", "new", "SHA-1", 6, 30], ["Demo Cloud", "new", "SHA-256", 8, 60]]);
  assert.deepEqual(p.candidates.map((c) => c.secret), [S(1), S(2)]);
});

test("URI list: HOTP, non-Base32 secrets, foreign lines and oversized URIs are invalid rows with reasons", () => {
  const text = [
    totpUri("Good", S(3)),
    `otpauth://hotp/Counter?secret=${S(4)}&counter=1`,
    "otpauth://totp/Bad?secret=NOT-BASE32-!!",
    "https://example.com/not-a-link",
    `otpauth://totp/Long?secret=${S(5)}&x=${"a".repeat(MAX_URI_LENGTH)}`,
    "otpauth://totp/Algo?secret=" + S(6) + "&algorithm=MD5",
  ].join("\n");
  const p = previewImport(text, []);
  assert.deepEqual(p.rows.map((r) => r.reason ?? r.status),
    ["new", "otpauth-hotp", "otpauth-secret", "otpauth-scheme", "otpauth-size", "algorithm"]);
  assert.deepEqual(p.counts, { new: 1, invalid: 5 });
});

test("URI list: duplicates of the vault and within the file are skipped; name conflicts kept", () => {
  const existing = [{ id: "a", name: "Kept", url: "", secret: S(7), algorithm: "SHA-1", digits: 6, period: 30 }];
  const p = planImport([totpUri("Other", S(7)), totpUri("Kept", S(8)), totpUri("Again", S(8))].join("\n"), existing);
  assert.deepEqual(p.rows.map((r) => r.status), ["duplicate", "name-conflict", "duplicate"]);
});

test("URI list: too many entries refused, too large refused", () => {
  const many = Array.from({ length: MAX_IMPORT_ENTRIES + 1 }, () => "otpauth://totp/x?secret=A").join("\n");
  assert.throws(() => planImport(many, []), /malformed:too-many/);
  assert.throws(() => planImport(`otpauth://totp/x?secret=${S(1)}\n${" ".repeat(1_000_001)}`, []), /malformed:too-large/);
});

// --- Google Authenticator migration ---
test("migration: decodes TOTP accounts with algorithm, digits, issuer and label", () => {
  const bytes = payload([
    { secret: S(10), name: "alice@example.com", issuer: "Example Mail" },
    { secret: S(11), name: "Demo Cloud:bob", algorithm: 2, digits: 2 },
    { secret: S(12), name: "Sha512 Only", algorithm: 3 },
  ]);
  const p = planImport(migrationUri(bytes), []);
  assert.equal(p.format, "otpauth");
  assert.deepEqual(p.rows.map((r) => [r.name, r.status, r.algorithm, r.digits, r.period]), [
    ["Example Mail (alice@example.com)", "new", "SHA-1", 6, 30],
    ["Demo Cloud (bob)", "new", "SHA-256", 8, 30],
    ["Sha512 Only", "new", "SHA-512", 6, 30]]);
  assert.deepEqual(p.candidates.map((c) => c.secret), [S(10), S(11), S(12)]);
});

test("migration: several batches (one URI per line) and an unescaped '+' in the data", () => {
  // An unknown field with 0xFBEFBE encodes as "++++" at one of the three Base64 alignments.
  let raw, i = 0;
  do raw = b64(payload([{ secret: S(20), name: `Batch ${"x".repeat(i)}` }], field(16, 2, [0xfb, 0xef, 0xbe]))); while (!raw.includes("+") && ++i < 3);
  assert.ok(raw.includes("+"), "fixture search");
  const text = `otpauth-migration://offline?data=${raw}\n${migrationUri(payload([{ secret: S(300), name: "Second batch" }]))}`;
  const p = previewImport(text, []);
  assert.deepEqual(p.rows.map((r) => [r.name, r.status]), [[`Batch ${"x".repeat(i)}`, "new"], ["Second batch", "new"]]);
});

test("migration: HOTP, unspecified type, MD5, unknown digits and empty secret are listed with reasons", () => {
  const bytes = payload([
    { secret: S(30), name: "Counter", type: 1, counter: 7 },
    { secret: S(31), name: "No Type", type: 0 },
    { secret: S(32), name: "Md5", algorithm: 4 },
    { secret: S(33), name: "Nine", digits: 9 },
    { secret: "", name: "Empty" },
    { secret: S(34), name: "Fine" },
  ]);
  const p = previewImport(migrationUri(bytes), []);
  assert.deepEqual(p.rows.map((r) => [r.name, r.reason ?? r.status]), [
    ["Counter", "otpauth-hotp"], ["No Type", "otpauth-format"], ["Md5", "algorithm"],
    ["Nine", "digits"], ["Empty", "secret-format"], ["Fine", "new"]]);
});

test("migration: unknown fields of every wire type are skipped safely", () => {
  const unknown = [...field(15, 0, 99), ...field(16, 2, "x"), 0x89, 0x01, 1, 2, 3, 4, 5, 6, 7, 8, 0x95, 0x01, 1, 2, 3, 4];
  const otp = Uint8Array.from([...otpParams({ secret: S(40), name: "Unk" }), ...unknown]);
  const { accounts } = decodeMigrationPayload(Uint8Array.from([...field(1, 2, otp), ...unknown]));
  assert.equal(accounts.length, 1);
  assert.equal(accounts[0].name, "Unk");
});

test("migration: malformed input is refused (truncated, oversized varint, huge length, wrong wire type, groups)", () => {
  const good = payload([{ secret: S(50), name: "x" }]);
  const cases = {
    truncated: good.subarray(0, 10),
    "truncated varint": Uint8Array.from([0x10, 0x80]),
    "11-byte varint": Uint8Array.from([0x10, ...Array(10).fill(0xff), 0x01]),
    "10th byte > 1": Uint8Array.from([0x10, ...Array(9).fill(0xff), 0x02]),
    "huge length prefix": Uint8Array.from([0x0a, 0xff, 0xff, 0xff, 0xff, 0x0f, 1, 2]),
    "otp_parameters as varint": Uint8Array.from([0x08, 0x01]),
    "version as bytes": Uint8Array.from([0x12, 0x01, 0x00]),
    "secret as varint": Uint8Array.from([...field(1, 2, [0x08, 0x01])]),
    "start group": Uint8Array.from([0x0b]),
    "field number 0": Uint8Array.from([0x00, 0x01]),
    "invalid UTF-8 name": Uint8Array.from(field(1, 2, [...field(1, 2, [1, 2, 3]), ...field(2, 2, [0xff, 0xfe])])),
  };
  for (const [what, bytes] of Object.entries(cases)) {
    assert.throws(() => decodeMigrationPayload(bytes), /invalid:otpauth-format/, what);
    const p = previewImport(migrationUri(bytes), []);
    assert.deepEqual(p.rows.map((r) => r.reason), ["otpauth-format"], what);
  }
});

test("migration URI: bad scheme host, missing or non-Base64 data, empty payload, oversized URI", () => {
  const reason = (uri) => { try { parseMigrationUri(uri); } catch (e) { return e.reason; } return "accepted"; };
  assert.equal(reason("otpauth-migration://online?data=AAAA"), "otpauth-format");
  assert.equal(reason("otpauth-migration://offline"), "otpauth-format");
  assert.equal(reason("otpauth-migration://offline?data=%%%"), "otpauth-format");
  assert.equal(reason("otpauth-migration://offline?data=A"), "otpauth-format"); // impossible Base64 length
  assert.equal(reason(`otpauth-migration://offline?data=${b64(Uint8Array.from(field(2, 0, 1)))}`), "otpauth-format"); // no accounts
  assert.equal(reason(`otpauth-migration://offline?data=${"A".repeat(MAX_MIGRATION_URI_LENGTH)}`), "otpauth-size");
});

// Measurement (docs/F0-IMPORT-FORMATS-1.2.md §3): long names and 32-byte secrets push a legitimate
// single QR code past the ordinary 2048-character limit; the migration limit is 4096.
const longSecret = (k) => encodeBase32(Uint8Array.from({ length: 32 }, (_, i) => (i * 7 + k) & 255));
const longOtp = (k) => ({ secret: longSecret(k), name: `${"I".repeat(64)}:${k}${"a".repeat(63)}`, issuer: "I".repeat(64) });

test("migration limit: 7 accounts with 64-character issuer and name and 32-byte secrets exceed 2048 and import", () => {
  const uri = migrationUri(payload(Array.from({ length: 7 }, (_, k) => longOtp(k))));
  assert.ok(uri.length > MAX_URI_LENGTH && uri.length <= MAX_MIGRATION_URI_LENGTH, String(uri.length));
  const p = planImport(uri, []);
  assert.deepEqual(p.rows.map((r) => r.status), Array(7).fill("new"));
  assert.equal(MAX_URI_LENGTH, 2048, "ordinary otpauth limit unchanged");
  assert.throws(() => parseOtpauth(`otpauth://totp/x?secret=${S(1)}&issuer=${"a".repeat(MAX_URI_LENGTH)}`), /otpauth-size/);
});

test("migration bounds: account count, secret and text field lengths", () => {
  const reason = (bytes) => { try { parseMigrationUri(migrationUri(bytes)); } catch (e) { return e.reason; } return "accepted"; };
  const tiny = (k) => ({ secret: encodeBase32(Uint8Array.of(k & 255, k >> 8)), name: "", type: 2 });
  assert.equal(reason(payload(Array.from({ length: MAX_MIGRATION_ACCOUNTS }, (_, k) => tiny(k)))), "accepted");
  assert.equal(reason(payload(Array.from({ length: MAX_MIGRATION_ACCOUNTS + 1 }, (_, k) => tiny(k)))), "otpauth-size");
  assert.equal(reason(payload([{ secret: encodeBase32(new Uint8Array(129).fill(1)), name: "s" }])), "otpauth-format");
  assert.equal(reason(payload([{ secret: S(1), name: "n".repeat(513) }])), "otpauth-format");
  assert.equal(reason(payload([{ secret: S(1), name: "n", issuer: "i".repeat(513) }])), "otpauth-format");
  assert.equal(reason(payload([{ secret: encodeBase32(new Uint8Array(128).fill(1)), name: "n".repeat(512), issuer: "i".repeat(512) }])), "accepted");
});

test("migration batch: position read from batch_size and batch_index; one QR code is self-contained", () => {
  const otps = [{ secret: S(80), name: "Batch" }];
  const b = (index, size) => Uint8Array.from([...field(1, 2, otpParams(otps[0])), ...field(2, 0, 1), ...field(3, 0, size), ...field(4, 0, index), ...field(5, 0, 77)]);
  assert.deepEqual(({ ...decodeMigrationUri(migrationUri(b(1, 3))), accounts: undefined }), { accounts: undefined, batchIndex: 1, batchSize: 3 });
  const single = decodeMigrationUri(migrationUri(Uint8Array.from(field(1, 2, otpParams(otps[0])))));
  assert.deepEqual([single.batchIndex, single.batchSize], [0, 1], "absent batch fields: one QR code");
  assert.deepEqual(planImport(migrationUri(b(2, 3)), []).rows.map((r) => r.name), ["Batch"]);
});

// QR routing (owner decision 2026-12-10): every scan route ends in qr-import.js fromText; a migration
// QR code goes to the multi-account import preview before the single-account parser runs.
test("QR routing: otpauth-migration goes to the import preview, otpauth stays on the single-account preview", () => {
  assert.ok(isMigrationUri("otpauth-migration://offline?data=AA"));
  assert.ok(isMigrationUri("  OTPAUTH-MIGRATION://offline?data=AA"));
  assert.ok(!isMigrationUri(`otpauth://totp/x?secret=${S(1)}`));
  assert.ok(!isMigrationUri("https://example.com/otpauth-migration:"));
  assert.ok(!isMigrationUri(undefined));
  const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
  const fromText = /function fromText\(text\) \{([\s\S]*?)\n\}/.exec(src("options/qr-import.js"))[1];
  assert.match(fromText, /^\s*if \(isMigrationUri\(text\)\) \{[\s\S]*deps\.importScanned\(text\.trim\(\)\);\s*return;\s*\}[\s\S]*parseOtpauth\(text\)/);
  assert.match(src("options/options.js"), /importScanned: previewScanned/);
  assert.match(src("popup/popup.js"), /if \(!isMigrationUri\(text\)\) parseOtpauth\(text\)/);
  assert.match(src("background.js"), /isMigrationUri\(text\) \? MAX_MIGRATION_URI_LENGTH : MAX_URI_LENGTH/);
});

test("migration: entries over the limit are refused across lines", () => {
  const per = Array.from({ length: 10 }, (_, k) => ({ secret: S(600 + k), name: `n${k}` }));
  const line = migrationUri(payload(per));
  const lines = Array(Math.ceil(MAX_IMPORT_ENTRIES / 10) + 1).fill(line).join("\n");
  assert.throws(() => planImport(lines, []), /malformed:too-many/);
});

// --- service level: preview → apply with the master password ---
const PW = "correct horse battery staple";
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r.result; };
const err = (r) => { assert.equal(r.ok, false, JSON.stringify(r)); return r.reason ? `${r.error}:${r.reason}` : r.error; };

async function ready(existing = []) {
  const svc = createService({ session: fakeArea(), local: fakeArea(), alarms: fakeAlarms(), now: clock().now });
  const call = (cmd, args = {}) => svc.handle({ cmd, ...args });
  ok(await call("setup", { password: PW, confirm: PW }));
  let revision = 1;
  for (const account of existing) ({ revision } = ok(await call("addAccount", { revision, account })));
  return call;
}
const accounts = async (call) => ok(await call("listAccounts")).accounts;

for (const [label, makeText] of [
  ["otpauth list", () => [totpUri("Kept dup", S(70)), totpUri("New One", S(71)), totpUri("Kept", S(72)), `otpauth://hotp/H?secret=${S(73)}`].join("\n")],
  ["migration", () => migrationUri(payload([{ secret: S(70), name: "Kept dup" }, { secret: S(71), name: "New One" },
    { secret: S(72), name: "Kept" }, { secret: S(73), name: "H", type: 1 }]))],
]) {
  test(`service (${label}): preview statuses, apply needs the master password, append-only, no secrets in responses`, async () => {
    const call = await ready([{ name: "Kept", secret: S(70) }]);
    const before = await accounts(call);
    const text = makeText();
    const p = ok(await call("importPreview", { text }));
    assert.deepEqual(p.rows.map((r) => r.reason ?? r.status), ["duplicate", "new", "name-conflict", "otpauth-hotp"]);
    const apply = (masterPassword) => call("importApply", { text, masterPassword, revision: p.revision, fileHash: p.fileHash, names: {} });
    assert.equal(err(await apply(undefined)), "invalid:current-password");
    assert.equal(err(await apply("wrong password!!")), "invalid:current-password");
    assert.deepEqual(await accounts(call), before, "nothing written without the password");
    const r = ok(await apply(PW));
    assert.equal(r.imported, 2);
    const after = await accounts(call);
    assert.deepEqual(after.slice(0, 1), before, "existing account unchanged and first");
    assert.deepEqual(after.slice(1).map((a) => a.name), ["New One", "Kept"]);
    const json = JSON.stringify([p, r]);
    for (const i of [70, 71, 72, 73]) assert.ok(!json.includes(S(i)));
  });
}
