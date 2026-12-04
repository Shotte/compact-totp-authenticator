// otpauth:// parsing and offline QR decoding (1.1-B3 Android QR import). Synthetic secrets only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import vm from "node:vm";
import { inflateSync } from "node:zlib";
import { parseOtpauth, MAX_URI_LENGTH } from "../src/lib/otpauth.js";
import { checkQrFile, decodeQrPixels, decodeQrLuminance, shrinkLuminance, searchQr, selectionAttempts, luminance, qrAttempts, qrReader, decodeQrFile, MAX_QR_FILE_BYTES, MAX_QR_EDGE, QR_TIME_LIMIT_MS } from "../src/lib/qr.js";

const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"; // synthetic (RFC 4648 example bytes repeated)
const reason = (fn) => { try { fn(); return null; } catch (e) { return e.reason; } };

// The vendored decoder, loaded like the classic script the pages use (it registers globalThis.ZXing).
const ZXING_PATH = new URL("../src/vendor/zxing/zxing.min.js", import.meta.url);
const sandbox = {};
vm.runInNewContext(readFileSync(ZXING_PATH, "utf8"), sandbox);
const read = qrReader(sandbox.ZXing);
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

test("vendored ZXing is the pinned @zxing/library 0.23.0 UMD build", () => {
  const sha = createHash("sha256").update(readFileSync(ZXING_PATH)).digest("hex");
  assert.equal(sha, "3ede94153fb0c5b67a12d7adff6decd827c2b22714fdc6faecf27a8f20937ea6");
  assert.equal(typeof sandbox.ZXing.QRCodeReader, "function");
  // CSP and offline: no code evaluation and no network API in the bundle.
  const src = readFileSync(ZXING_PATH, "utf8");
  for (const api of ["eval(", "new Function", "fetch(", "XMLHttpRequest", "importScripts", "WebSocket", "sendBeacon"]) assert.ok(!src.includes(api), api);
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
    assert.equal(decodeQrPixels(read, data, width, height), uri, JSON.stringify(opts));
  }
  // ZXing misses this one synthetic symbol (300 identical letters, v14) at 3 px per module; a varied
  // long label is used (high-version limits: see the half-resolution test and the evaluation).
  const long = `otpauth://totp/${"Synthetische Organisation mit langem Kontonamen ".repeat(7).slice(0, 300).replace(/ /g, "%20")}?secret=${SECRET}`;
  const p = qrPixels(long, { scale: 3 });
  assert.equal(parseOtpauth(decodeQrPixels(read, p.data, p.width, p.height)).secret, SECRET);
});

test("QR: blank, noise and truncated pixels give no result and never throw", () => {
  const blank = new Uint8ClampedArray(200 * 200 * 4).fill(255);
  assert.equal(decodeQrPixels(read, blank, 200, 200), null);
  for (let i = 0; i < 5; i++) {
    const noise = new Uint8ClampedArray(randomBytes(160 * 160 * 4));
    assert.equal(decodeQrPixels(read, noise, 160, 160), null);
  }
  const { data, width } = qrPixels(`otpauth://totp/x?secret=${SECRET}`);
  const top = Math.floor(width * 0.45); // lower half cut away: finder patterns incomplete
  assert.equal(decodeQrPixels(read, data.slice(0, width * top * 4), width, top), null);
});

test("QR: file checks refuse oversized, empty and non-image files before decoding", () => {
  assert.equal(reason(() => checkQrFile({ size: MAX_QR_FILE_BYTES + 1, type: "image/png" })), "qr-too-large");
  assert.equal(reason(() => checkQrFile({ size: 0, type: "image/png" })), "qr-not-image");
  assert.equal(reason(() => checkQrFile({ size: 100, type: "text/plain" })), "qr-not-image");
  assert.equal(reason(() => checkQrFile(null)), "qr-file");
  assert.equal(reason(() => checkQrFile({ size: 100, type: "image/jpeg" })), null);
  assert.equal(reason(() => checkQrFile({ size: 100, type: "" })), null); // some pickers omit the type; the decoder decides
});

// Device test card (synthetic codes, docs/acceptance): 8-bit RGB PNG decoder and the bilinear
// downscale the options page applies before decoding (canvas drawImage to MAX_QR_EDGE).
function readPng(path) {
  const b = readFileSync(path); let p = 8, w, h, idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString("ascii", p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); assert.deepEqual([d[8], d[9], d[12]], [8, 2, 0], "8-bit RGB, not interlaced"); }
    if (type === "IDAT") idat.push(d);
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 3, out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], o = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) {
      const a = x >= 3 ? out[y * stride + x - 3] : 0, up = y ? out[(y - 1) * stride + x] : 0, c = x >= 3 && y ? out[(y - 1) * stride + x - 3] : 0;
      const pa = Math.abs(up - c), pb = Math.abs(a - c), pc = Math.abs(a + up - 2 * c);
      out[y * stride + x] = (raw[o + x] + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f]) & 255;
    }
  }
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { rgba.set(out.subarray(i * 3, i * 3 + 3), i * 4); rgba[i * 4 + 3] = 255; }
  return { data: rgba, width: w, height: h };
}
function downscale({ data, width, height }, nw, nh) {
  const o = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    const fx = Math.max(0, (x + 0.5) * width / nw - 0.5), fy = Math.max(0, (y + 0.5) * height / nh - 0.5);
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(width - 1, x0 + 1), y1 = Math.min(height - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
    for (let k = 0; k < 4; k++) {
      const v = (data[(y0 * width + x0) * 4 + k] * (1 - ax) + data[(y0 * width + x1) * 4 + k] * ax) * (1 - ay)
        + (data[(y1 * width + x0) * 4 + k] * (1 - ax) + data[(y1 * width + x1) * 4 + k] * ax) * ay;
      o[(y * nw + x) * 4 + k] = v;
    }
  }
  return { data: o, width: nw, height: nh };
}
const crop = ({ data, width }, y, h) => ({ data: data.slice(y * width * 4, (y + h) * width * 4), width, height: h });

test("QR: device test card with two codes decodes at the decode resolution (regression, device test 2026-12-01)", () => {
  const card = readPng(new URL("../docs/acceptance/android-qr-testkarte.png", import.meta.url));
  const s = MAX_QR_EDGE / Math.max(card.width, card.height);
  const small = downscale(card, Math.round(card.width * s), Math.round(card.height * s));
  const find = (p) => searchQr(read, luminance(p.data), p.width, p.height, qrAttempts(p.width, p.height));
  const any = parseOtpauth(find(small));
  assert.match(any.name, /^CTA Test [AB] /);
  // Each code on its own (photo or screenshot of one code), at the same resolution.
  const half = Math.round(small.height / 2);
  const a = parseOtpauth(find(crop(small, 0, half)));
  const b = parseOtpauth(find(crop(small, half, small.height - half)));
  assert.deepEqual([a.name, a.algorithm, a.digits, a.period], ["CTA Test A (geraetetest@example.test)", "SHA-1", 6, 30]);
  assert.deepEqual([b.name, b.algorithm, b.digits, b.period], ["CTA Test B (geraetetest)", "SHA-256", 8, 60]);
});

test("QR: searchQr gives null for a picture without a code and leaves the picture as given", () => {
  const blank = new Uint8ClampedArray(300 * 400).fill(255);
  assert.equal(searchQr(read, blank, 300, 400, selectionAttempts(300, 400)), null);
  assert.equal(searchQr(read, blank, 300, 400, qrAttempts(300, 400)), null);
  assert.ok(blank.every((v) => v === 255));
});

test("QR selection attempts: the whole selection at its size, 85, 70, 55 %, 400 and 300 px; never upscaled, no repeats", () => {
  const a = selectionAttempts(1000, 600);
  assert.deepEqual(a.map((x) => x.edge), [1000, 850, 700, 550, 400, 300]);
  assert.ok(a.every((x) => x.x === 0 && x.y === 0 && x.w === 1000 && x.h === 600));
  assert.deepEqual(a.map((x) => x.invert), [true, false, false, false, false, false]);
  assert.deepEqual(selectionAttempts(350, 200).map((x) => x.edge), [350, 298, 245, 193, 300].filter((e, i, l) => l.indexOf(e) === i));
  assert.deepEqual(selectionAttempts(60, 60), [], "too small for any attempt");
});

// Phone screenshot (S24 Ultra, FHD+ 1080 x 2340) of the test card shown at half the screen width,
// as in a web page: grey card pixels placed on white; each attempt is cut and shrunk with the
// production shrinkLuminance (area averaging, as decodeQrFile does).
function screenshotOfCard(card, width, height, cardWidth) {
  const s = cardWidth / card.width, g = new Float32Array(width * height).fill(255);
  const ox = (width - card.width * s) / 2, oy = (height - card.height * s) / 2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = Math.floor((x - ox) / s), v = Math.floor((y - oy) / s);
    if (u < 0 || v < 0 || u >= card.width || v >= card.height) continue;
    const i = (v * card.width + u) * 4;
    g[y * width + x] = (card.data[i] + card.data[i + 1] + card.data[i + 2]) / 3;
  }
  return { g, width, height };
}
// Runs the attempts like decodeQrFile on a luminance image; returns { text, tried }.
function search(lum, width, height) {
  let tried = 0;
  for (const a of qrAttempts(width, height)) {
    tried++;
    const v = shrinkLuminance(lum, width, a);
    const text = decodeQrLuminance(read, v.lum, v.width, v.height, a.invert);
    if (text) return { text, tried };
  }
  return { text: null, tried };
}
const toLum = (g) => Uint8ClampedArray.from(g);

test("QR shrinkLuminance: area average of the source rectangle, never upscaled", () => {
  const src = Uint8ClampedArray.from([0, 255, 0, 255, 100, 100, 50, 50, 10, 20, 30, 40, 0, 0, 0, 0]); // 4 x 4
  assert.deepEqual([...shrinkLuminance(src, 4, { x: 0, y: 0, w: 4, h: 4, edge: 2 }).lum], [114, 89, 8, 18]); // 113.75, 88.75, 7.5, 17.5 (Uint8ClampedArray rounds)
  const same = shrinkLuminance(src, 4, { x: 1, y: 1, w: 2, h: 2, edge: 100 });
  assert.deepEqual([same.width, same.height, ...same.lum], [2, 2, 100, 50, 20, 30]);
});

test("QR attempts: whole picture first (inverted too), then at half resolution and at 400 px, then windows, finer last", () => {
  for (const [w, h] of [[1080, 2340], [4000, 3000], [300, 200]]) {
    const list = qrAttempts(w, h);
    assert.equal(list.length, 37);
    assert.deepEqual(list[0], { x: 0, y: 0, w, h, edge: MAX_QR_EDGE, invert: true });
    assert.deepEqual(list[1], { x: 0, y: 0, w, h, edge: Math.max(64, Math.round(Math.min(MAX_QR_EDGE, Math.max(w, h)) / 2)), invert: false });
    assert.deepEqual(list[2], { x: 0, y: 0, w, h, edge: Math.min(400, Math.max(w, h)), invert: false });
    assert.ok(list.slice(3).every((a) => !a.invert && a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= h && a.w < w && a.h < h), `${w}x${h}`);
    const sizes = list.map((a) => a.w * a.h);
    assert.ok(sizes[3] >= sizes[12] && sizes[12] >= sizes[36], "coarse windows before fine windows");
  }
});

test("QR: a sharp high-version code (v15, long label) that ZXing misses at full size is read at half resolution", () => {
  const label = Array.from({ length: 308 }, (_, i) => "abcdefghijklmnopqrstuvwxyz0123456789"[(i * 7 + 47 * 13) % 36]).join("");
  const uri = `otpauth://totp/${label}?secret=${SECRET}`;
  const p = qrPixels(uri, { scale: 4 });
  assert.equal(decodeQrPixels(read, p.data, p.width, p.height), null, "full size (ZXing limitation)");
  const lum = new Uint8ClampedArray(p.width * p.height);
  for (let i = 0; i < lum.length; i++) lum[i] = p.data[i * 4];
  const { text, tried } = search(lum, p.width, p.height);
  assert.equal(text, uri);
  assert.equal(tried, 2, "the half-resolution attempt");
});

test("QR: phone screenshot with the card at half width decodes with the attempts (regression, device test 2026-12-01)", () => {
  const card = readPng(new URL("../docs/acceptance/android-qr-testkarte.png", import.meta.url));
  const shot = screenshotOfCard(card, 1080, 2340, 540);
  const { text, tried } = search(toLum(shot.g), shot.width, shot.height);
  const account = parseOtpauth(text);
  assert.match(account.name, /^CTA Test [AB] /);
  assert.ok(tried < 35, `found after ${tried} attempts`);
});

// A code shown on a screen and photographed (device test 1.0.0.3, code B): screen pixels with dark
// gaps and subpixel columns, slightly rotated, blurred. Synthetic link; luminance only.
function screenPhoto(text, { W, H, cell, rot, frac = 0.8 }) {
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(), mod = (frac * W) / (n + 8), size = (n + 8) * mod, c = Math.cos(rot), s = Math.sin(rot);
  const g = new Uint8ClampedArray(W * H).fill(55);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - W / 2, dy = y - H / 2, u = c * dx + s * dy + size / 2, v = -s * dx + c * dy + size / 2;
    if (u < 0 || v < 0 || u >= size || v >= size) continue;
    const su = u / cell, sv = v / cell, fu = su % 1, fv = sv % 1;
    const mx = Math.floor((Math.floor(su) + 0.5) * cell / mod) - 4, my = Math.floor((Math.floor(sv) + 0.5) * cell / mod) - 4;
    const dark = mx >= 0 && my >= 0 && mx < n && my < n && q.isDark(my, mx);
    g[y * W + x] = (dark ? 18 : 225) * (fu < 0.28 || fv < 0.28 ? 0.55 : 1) * [0.75, 1, 0.7][Math.min(2, Math.floor(fu * 3))];
  }
  const t = g.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let a = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) a += t[(y + j) * W + x + i]; g[y * W + x] = a / 9; }
  return g;
}

test("QR: photographed screen (moire) that the 1600 and 800 px attempts miss is read at 400 px (regression, device test 1.0.0.3)", () => {
  const uri = `otpauth://totp/CTA%20Test%20B:synthetic%40example.test?secret=${SECRET}JBSWY3DPEHPK3PXA&issuer=CTA%20Test%20B&algorithm=SHA256&digits=8&period=60`;
  const W = 1500, H = 2000, lum = screenPhoto(uri, { W, H, cell: 7, rot: 0.02 });
  for (const edge of [MAX_QR_EDGE, 800]) {
    const v = shrinkLuminance(lum, W, { x: 0, y: 0, w: W, h: H, edge });
    assert.equal(decodeQrLuminance(read, v.lum, v.width, v.height), null, `whole picture at ${edge} px (screen grid)`);
  }
  const { text, tried } = search(lum, W, H);
  assert.equal(tried, 3, "the 400 px attempt");
  const account = parseOtpauth(text);
  assert.deepEqual([account.algorithm, account.digits, account.period], ["SHA-256", 8, 60]);
});

// Device test 1.0.0.4: in a second screen scan code A (upper code) was not read, code B was. A screen
// selection was decoded at one scale only; ZXing misses code A at many sizes. Phone screenshots of
// the card at three widths; selections around A and B with a tight and a generous margin.
test("QR: screen selections around code A and code B are read with the selection ladder (regression, device test 1.0.0.4)", () => {
  const card = readPng(new URL("../docs/acceptance/android-qr-testkarte.png", import.meta.url));
  const CODES = { A: [60, 260, 744, 744, "CTA Test A (geraetetest@example.test)"], B: [60, 1172, 800, 800, "CTA Test B (geraetetest)"] };
  let single = 0, ladder = 0, n = 0;
  for (const cardWidth of [900, 760, 600]) {
    const shot = screenshotOfCard(card, 1080, 2340, cardWidth), lum = toLum(shot.g);
    const s = cardWidth / card.width, ox = (1080 - card.width * s) / 2, oy = (2340 - card.height * s) / 2;
    for (const [name, [x, y, w, h, want]] of Object.entries(CODES)) for (const margin of [0.02, 0.12]) {
      const m = w * margin, x0 = Math.round(ox + (x - m) * s), y0 = Math.round(oy + (y - m) * s), sw = Math.round((w + 2 * m) * s), sh = Math.round((h + 2 * m) * s);
      const sel = new Uint8ClampedArray(sw * sh);
      for (let r = 0; r < sh; r++) sel.set(lum.subarray((y0 + r) * 1080 + x0, (y0 + r) * 1080 + x0 + sw), r * sw);
      n++;
      if (decodeQrLuminance(read, sel.slice(), sw, sh)) single++;
      const text = searchQr(read, sel, sw, sh, selectionAttempts(sw, sh));
      assert.ok(text, `${name} at card width ${cardWidth}, margin ${margin}`);
      assert.equal(parseOtpauth(text).name, want);
      ladder++;
    }
  }
  assert.equal(ladder, n);
  assert.ok(single < n, `one scale alone reads ${single} of ${n} (the device failure)`);
});

// decodeQrFile with stand-ins for createImageBitmap and OffscreenCanvas (Node has neither): the
// control flow (one unscaled draw, attempts, time limit, clearing, closing) without real pixels.
async function withFakeCanvas(fn) {
  const log = { draws: 0, scaledDraws: 0, closed: 0, datas: [], lums: [] };
  const saved = { createImageBitmap: globalThis.createImageBitmap, OffscreenCanvas: globalThis.OffscreenCanvas };
  globalThis.createImageBitmap = async () => ({ width: 1080, height: 2340, close() { log.closed++; } });
  globalThis.OffscreenCanvas = class {
    constructor(w, h) { this.width = w; this.height = h; }
    getContext() {
      const c = this;
      return { drawImage(...args) { log.draws++; if (args.length === 9 ? args[3] !== args[7] || args[4] !== args[8] : args.length > 3) log.scaledDraws++; }, clearRect() {},
        getImageData(x, y, w, h) { const data = new Uint8ClampedArray(w * h * 4).fill(200); log.datas.push(data); return { data }; } };
    }
  };
  try { return await fn(log); } finally { Object.assign(globalThis, saved); }
}
const file = { size: 1000, type: "image/png" };

test("QR file decode: no code after every attempt, pixels overwritten, bitmap closed", async () => {
  await withFakeCanvas(async (log) => {
    const seen = [];
    const blankDecoder = (lum) => { seen.push(lum); return null; };
    assert.equal((await decodeQrFile(file, blankDecoder).then(() => null, (e) => e))?.reason, "qr-none");
    assert.deepEqual([log.draws, log.scaledDraws], [Math.ceil(2340 / 256), 0], "read in 256-row strips at the bitmap's own size; no canvas scaling");
    assert.ok(log.datas.every((d) => d.length <= 1080 * 256 * 4), "never a full-size RGBA copy");
    assert.equal(seen.length, 38, "37 attempts, the first also inverted");
    assert.equal(log.closed, 1);
    assert.ok(log.datas.every((d) => d.every((v) => v === 0)), "RGBA pixels cleared");
    assert.ok(seen.every((l) => l.every((v) => v === 0)), "every attempt's luminance cleared");
  });
});

test("QR file decode: the time limit ends a long search with its own message", async () => {
  await withFakeCanvas(async (log) => {
    let clock = 0;
    const slowDecoder = () => { clock += 10_000; return null; }; // the first attempt reads twice (inverted too)
    const err = await decodeQrFile(file, slowDecoder, { now: () => clock }).then(() => null, (e) => e);
    assert.equal(err?.reason, "qr-timeout");
    assert.equal(clock, 30_000); // 20 s after attempt 1 (two reads), 30 s after attempt 2: attempt 3 is not started
    assert.ok(clock > QR_TIME_LIMIT_MS);
    assert.equal(log.closed, 1);
  });
});

test("QR file decode: the first hit wins and stops the search", async () => {
  await withFakeCanvas(async (log) => {
    let n = 0;
    const decoder = () => (++n === 3 ? "otpauth://totp/x?secret=JBSWY3DPEHPK3PXP" : null); // reads 1-2: attempt 1 (normal, inverted)
    assert.equal(await decodeQrFile(file, decoder), "otpauth://totp/x?secret=JBSWY3DPEHPK3PXP");
    assert.equal(n, 3);
    assert.equal(log.closed, 1);
  });
});
