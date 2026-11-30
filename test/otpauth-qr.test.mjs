// otpauth:// parsing and offline QR decoding (1.1-B3 Android QR import). Synthetic secrets only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import vm from "node:vm";
import { parseOtpauth, MAX_URI_LENGTH } from "../src/lib/otpauth.js";
import { checkQrFile, decodeQrPixels, MAX_QR_FILE_BYTES } from "../src/lib/qr.js";

const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"; // synthetic (RFC 4648 example bytes repeated)
const reason = (fn) => { try { fn(); return null; } catch (e) { return e.reason; } };

// The vendored decoder, loaded like the classic script the options page uses.
const JSQR_PATH = new URL("../src/vendor/jsqr/jsQR.js", import.meta.url);
const sandbox = { module: { exports: {} } };
sandbox.exports = sandbox.module.exports;
vm.runInNewContext(readFileSync(JSQR_PATH, "utf8"), sandbox);
const jsQR = sandbox.module.exports.default;
const qrcode = createRequire(import.meta.url)("qrcode-generator");

// Renders a QR code as RGBA pixels (quiet zone 4 modules), optionally inverted or noisy.
function qrPixels(text, { scale = 6, invert = false } = {}) {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  const n = q.getModuleCount(), size = (n + 8) * scale;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const mx = Math.floor(x / scale) - 4, my = Math.floor(y / scale) - 4;
    let dark = mx >= 0 && my >= 0 && mx < n && my < n && q.isDark(my, mx);
    if (invert) dark = !dark;
    const v = dark ? 0 : 255, i = (y * size + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  return { data, width: size, height: size };
}

test("vendored jsQR is the pinned 1.4.0 build", () => {
  const sha = createHash("sha256").update(readFileSync(JSQR_PATH)).digest("hex");
  assert.equal(sha, "bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859");
  assert.equal(typeof jsQR, "function");
});

test("otpauth: full URI with issuer, algorithm, digits and period", () => {
  const a = parseOtpauth(`otpauth://totp/Example%20Mail:alice%40example.com?secret=${SECRET.toLowerCase()}&issuer=Example%20Mail&algorithm=SHA256&digits=8&period=60`);
  assert.deepEqual({ ...a, warnings: undefined }, { name: "Example Mail (alice@example.com)", issuer: "Example Mail", account: "alice@example.com",
    secret: SECRET, warnings: undefined, algorithm: "SHA-256", digits: 8, period: 60 });
});

test("otpauth: defaults, label-only issuer, Unicode label, short-secret warning", () => {
  const d = parseOtpauth(`otpauth://totp/Konto?secret=${SECRET}`);
  assert.deepEqual([d.name, d.algorithm, d.digits, d.period], ["Konto", "SHA-1", 6, 30]);
  assert.equal(parseOtpauth(`otpauth://totp/Bank:bob?secret=${SECRET}`).name, "Bank (bob)");
  assert.equal(parseOtpauth(`otpauth://totp/%C3%9Cbung?secret=${SECRET}`).name, "Übung");
  assert.deepEqual(parseOtpauth("otpauth://totp/x?secret=JBSWY3DP").warnings, ["short-secret"]);
  assert.equal(parseOtpauth(`  OTPAUTH://TOTP/x?secret=${SECRET}  `).secret, SECRET);
});

test("otpauth: unsupported schemes and types are refused", () => {
  assert.equal(reason(() => parseOtpauth(`otpauth://hotp/x?secret=${SECRET}&counter=1`)), "otpauth-hotp");
  assert.equal(reason(() => parseOtpauth("otpauth-migration://offline?data=AAAA")), "otpauth-migration");
  for (const u of [`https://example.com/?secret=${SECRET}`, "javascript:alert(1)", "data:text/plain,x", `otp://totp/x?secret=${SECRET}`, "just text"]) {
    assert.equal(reason(() => parseOtpauth(u)), "otpauth-scheme", u);
  }
  assert.equal(reason(() => parseOtpauth(`otpauth://steam/x?secret=${SECRET}`)), "otpauth-format");
});

test("otpauth: malformed and out-of-range input is refused", () => {
  const cases = [
    ["otpauth://totp/x", "otpauth-secret"],
    ["otpauth://totp/x?secret=", "otpauth-secret"],
    ["otpauth://totp/x?secret=not*base32", "otpauth-secret"],
    [`otpauth://totp/x?secret=${SECRET}&algorithm=MD5`, "algorithm"],
    [`otpauth://totp/x?secret=${SECRET}&digits=10`, "digits"],
    [`otpauth://totp/x?secret=${SECRET}&period=5`, "period"],
    [`otpauth://totp/x?secret=${SECRET}&period=1.5`, "period"],
    [`otpauth://totp/%E0%A4%A?secret=${SECRET}`, "otpauth-format"],
    ["", "otpauth-format"],
    [`otpauth://totp/x?secret=${SECRET}&issuer=${"a".repeat(MAX_URI_LENGTH)}`, "otpauth-size"],
  ];
  for (const [u, r] of cases) assert.equal(reason(() => parseOtpauth(u)), r, u.slice(0, 60));
  assert.equal(reason(() => parseOtpauth(null)), "otpauth-format");
});

test("QR: synthetic codes decode offline (normal, inverted, long label)", () => {
  const uri = `otpauth://totp/Synthetic:qr%40example.test?secret=${SECRET}&issuer=Synthetic`;
  for (const opts of [{}, { invert: true }, { scale: 3 }]) {
    const { data, width, height } = qrPixels(uri, opts);
    assert.equal(decodeQrPixels(jsQR, data, width, height), uri, JSON.stringify(opts));
  }
  const long = `otpauth://totp/${"L".repeat(300)}?secret=${SECRET}`;
  const p = qrPixels(long, { scale: 3 });
  assert.equal(parseOtpauth(decodeQrPixels(jsQR, p.data, p.width, p.height)).secret, SECRET);
});

test("QR: blank, noise and truncated pixels give no result and never throw", () => {
  const blank = new Uint8ClampedArray(200 * 200 * 4).fill(255);
  assert.equal(decodeQrPixels(jsQR, blank, 200, 200), null);
  for (let i = 0; i < 5; i++) {
    const noise = new Uint8ClampedArray(randomBytes(160 * 160 * 4));
    assert.equal(decodeQrPixels(jsQR, noise, 160, 160), null);
  }
  const { data, width } = qrPixels(`otpauth://totp/x?secret=${SECRET}`);
  const top = Math.floor(width * 0.45); // lower half cut away: finder patterns incomplete
  assert.equal(decodeQrPixels(jsQR, data.slice(0, width * top * 4), width, top), null);
});

test("QR: file checks refuse oversized, empty and non-image files before decoding", () => {
  assert.equal(reason(() => checkQrFile({ size: MAX_QR_FILE_BYTES + 1, type: "image/png" })), "qr-too-large");
  assert.equal(reason(() => checkQrFile({ size: 0, type: "image/png" })), "qr-not-image");
  assert.equal(reason(() => checkQrFile({ size: 100, type: "text/plain" })), "qr-not-image");
  assert.equal(reason(() => checkQrFile(null)), "qr-file");
  assert.equal(reason(() => checkQrFile({ size: 100, type: "image/jpeg" })), null);
  assert.equal(reason(() => checkQrFile({ size: 100, type: "" })), null); // some pickers omit the type; the decoder decides
});
