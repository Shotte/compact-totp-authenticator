// Controlled jsQR vs ZXing evaluation (CTA 1.1-B3, owner approval of 2026-12-01: evaluation only;
// ZXing is NOT a CTA dependency). Manual tool, not part of npm test; about 25 minutes.
// ZXing comes from the npm tarball, fetched and checked outside the repository, never installed:
//   npm pack @zxing/library@0.23.0   (sha512-6fkkoFwP8CHxl6ugnPsj74PLJgX2iRv5zczGAyt5OBzQgxFhuhF0NCEc4t4OvSr8xAv2MRLlI0Iu9ZGDZQ2urA==)
//   tar -xzf zxing-library-0.23.0.tgz   (no lifecycle scripts; the UMD bundle is self-contained)
// Synthetic data only (device test card). Prints labels (A/B/-/WRONG), counts and timings only.
// Usage: ZXING_UMD=<dir>/package/umd/index.js node test/eval/qr-decoder-bench.mjs [seedA=987] [seedB=4242] [scenesPerSeed=40]
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { createRequire } from "node:module";
import vm from "node:vm";

const WT = new URL("../../", import.meta.url);
const { decodeQrPixels, qrAttempts, MAX_QR_EDGE } = await import(new URL("src/lib/qr.js", WT));
const { parseOtpauth } = await import(new URL("src/lib/otpauth.js", WT));
const { CARD_SECRETS } = await import(new URL("test/android/scan-routes.mjs", WT));
const sb = { module: { exports: {} } }; sb.exports = sb.module.exports;
vm.runInNewContext(readFileSync(new URL("src/vendor/jsqr/jsQR.js", WT), "utf8"), sb);
const jsQR = sb.module.exports.default;
if (!process.env.ZXING_UMD) { console.error("set ZXING_UMD to the checked @zxing/library UMD bundle (see header)"); process.exit(2); }
const ZX = createRequire(import.meta.url)(process.env.ZXING_UMD);
const HINTS = new Map([[ZX.DecodeHintType.TRY_HARDER, true], [ZX.DecodeHintType.POSSIBLE_FORMATS, [ZX.BarcodeFormat.QR_CODE]]]);

// --- card and scene rendering (same model as test/qr-envelope.mjs) ---------------------------
function readGray(url) {
  const b = readFileSync(url); let p = 8, w, h; const idat = [];
  while (p < b.length) { const len = b.readUInt32BE(p), type = b.toString("ascii", p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); } if (type === "IDAT") idat.push(d); p += 12 + len; }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 3, out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)], o = y * (stride + 1) + 1;
    for (let x = 0; x < stride; x++) { const a = x >= 3 ? out[y * stride + x - 3] : 0, up = y ? out[(y - 1) * stride + x] : 0, c = x >= 3 && y ? out[(y - 1) * stride + x - 3] : 0;
      const pa = Math.abs(up - c), pb = Math.abs(a - c), pc = Math.abs(a + up - 2 * c);
      out[y * stride + x] = (raw[o + x] + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f]) & 255; } }
  const g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) g[i] = (out[i * 3] + out[i * 3 + 1] + out[i * 3 + 2]) / 3;
  return { g, w, h };
}
const CARD = readGray(new URL("docs/acceptance/android-qr-testkarte.png", WT));
// Sub-images of the card: code A (with its frame), code B, text only (codes blanked).
function sub(src, x, y, w, h) { const g = new Float32Array(w * h); for (let r = 0; r < h; r++) g.set(src.g.subarray((y + r) * src.w + x, (y + r) * src.w + x + w), r * w); return { g, w, h }; }
const CODE_A = sub(CARD, 60, 260, 744, 744), CODE_B = sub(CARD, 60, 1172, 800, 800);
const TEXT_ONLY = (() => { const c = { g: CARD.g.slice(), w: CARD.w, h: CARD.h }; for (const [x, y, w, h] of [[60, 260, 744, 744], [60, 1172, 800, 800]]) for (let r = y; r < y + h; r++) c.g.fill(255, r * c.w + x, r * c.w + x + w); return c; })();

function boxBlur(img, W, H, r) { const t = new Float32Array(img.length), cl = (v, n) => Math.min(n - 1, Math.max(0, v));
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) { let acc = 0; for (let x = -r; x <= r; x++) acc += img[y * W + cl(x, W)];
      for (let x = 0; x < W; x++) { t[y * W + x] = acc / (2 * r + 1); acc += img[y * W + cl(x + r + 1, W)] - img[y * W + cl(x - r, W)]; } }
    for (let x = 0; x < W; x++) { let acc = 0; for (let y = -r; y <= r; y++) acc += t[cl(y, H) * W + x];
      for (let y = 0; y < H; y++) { img[y * W + x] = acc / (2 * r + 1); acc += t[cl(y + r + 1, H) * W + x] - t[cl(y - r, H) * W + x]; } } } }
function render(src, W, H, { cx, cy, scale, rot = 0, shear = 0 }, o, rnd) {
  const img = new Float32Array(W * H).fill(o.bg ?? 255); const c = Math.cos(rot), s = Math.sin(rot);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let dx = x - cx; const dy = y - cy; dx -= shear * dy;
    const u = (c * dx + s * dy) / scale + src.w / 2, v = (-s * dx + c * dy) / scale + src.h / 2;
    if (u < 0 || v < 0 || u >= src.w - 1 || v >= src.h - 1) continue;
    const x0 = u | 0, y0 = v | 0, ax = u - x0, ay = v - y0, i = y0 * src.w + x0;
    img[y * W + x] = (src.g[i] * (1 - ax) + src.g[i + 1] * ax) * (1 - ay) + (src.g[i + src.w] * (1 - ax) + src.g[i + src.w + 1] * ax) * ay; }
  for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; let v = img[i];
    if (o.contrast) v = o.contrast[0] + (v / 255) * (o.contrast[1] - o.contrast[0]);
    if (o.gradient) v *= 1 - o.gradient * (x / W);
    if (o.moire) v += o.moire * Math.sin((x * 0.93 + y * 0.31) * 2 * Math.PI / o.moirePeriod);
    img[i] = v; }
  if (o.blur) boxBlur(img, W, H, o.blur);
  if (o.noise) for (let i = 0; i < img.length; i++) img[i] += o.noise * (rnd() + rnd() + rnd() - 1.5);
  return { g: img, w: W, h: H };
}
function view(img, { x, y, w, h, edge }) {
  const s = Math.min(1, edge / Math.max(w, h)), dw = Math.max(1, Math.round(w * s)), dh = Math.max(1, Math.round(h * s));
  const rgba = new Uint8ClampedArray(dw * dh * 4), lum = new Uint8ClampedArray(dw * dh), fx = w / dw, fy = h / dh;
  for (let r = 0; r < dh; r++) for (let c = 0; c < dw; c++) { let acc = 0, n = 0;
    const y0 = Math.floor(y + r * fy), y1 = Math.max(y0 + 1, Math.floor(y + (r + 1) * fy)), x0 = Math.floor(x + c * fx), x1 = Math.max(x0 + 1, Math.floor(x + (c + 1) * fx));
    for (let yy = y0; yy < Math.min(img.h, y1); yy++) for (let xx = x0; xx < Math.min(img.w, x1); xx++) { acc += img.g[yy * img.w + xx]; n++; }
    const v = Math.max(0, Math.min(255, acc / n)), i = r * dw + c; lum[i] = v; rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255; }
  return { rgba, lum, w: dw, h: dh };
}

// --- scenes ------------------------------------------------------------------------------------
const scenes = [];
const [seedA = 987, seedB = 4242, per = 40] = process.argv.slice(2).map(Number);
for (const seed0 of [seedA, seedB]) { // random device-like scenes, as test/qr-envelope.mjs
  let seed = seed0; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let k = 0; k < per; k++) {
    const photo = rnd() < 0.6, W = photo ? 3000 : 1080, H = photo ? 4000 : 2340;
    const frac = photo ? 0.25 + rnd() * 0.7 : 0.35 + rnd() * 0.65, scale = (W * frac) / CARD.w;
    const cx = W / 2 + (rnd() - 0.5) * Math.max(0, W - CARD.w * scale) * 0.8, cy = H / 2 + (rnd() - 0.5) * Math.max(0, H - CARD.h * scale) * 0.8;
    const opt = photo ? { bg: 40 + rnd() * 60, contrast: [30 + rnd() * 40, 170 + rnd() * 70], blur: 1 + Math.floor(rnd() * 3), noise: 3 + rnd() * 8, gradient: rnd() * 0.3, moire: rnd() < 0.4 ? 6 + rnd() * 10 : 0, moirePeriod: 5 + rnd() * 6 } : { bg: rnd() < 0.5 ? 255 : 30 };
    const place = { cx, cy, scale, rot: photo ? (rnd() - 0.5) * 0.3 : 0, shear: photo ? (rnd() - 0.5) * 0.08 : 0 };
    scenes.push({ cat: photo ? "random photo (two codes)" : "random screenshot (two codes)", want: "any", mk: () => render(CARD, W, H, place, opt, rnd) });
  }
}
let seed = 77; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const photoOpt = { bg: 70, contrast: [45, 205], blur: 2, noise: 6, gradient: 0.15 };
// Single codes: rotation sweep (photo 3000 x 4000, code at 55 % width).
for (const [code, name] of [[CODE_A, "A"], [CODE_B, "B"]]) for (const deg of [0, 17, 33, 90, 180, 270]) {
  scenes.push({ cat: `single code ${name}, rotation`, want: name, mk: () => render(code, 3000, 4000, { cx: 1500, cy: 2000, scale: 3000 * 0.55 / code.w, rot: deg * Math.PI / 180 }, photoOpt, rnd) });
}
// Single codes: module size sweep at the decode resolution (screenshot-like, sharp; px per module after the 1600 px downscale).
for (const [code, name, modules] of [[CODE_A, "A", 45], [CODE_B, "B", 49]]) for (const ppm of [1.5, 2, 2.5, 3, 4]) {
  const qrPx = 630 * (code === CODE_A ? 1 : 686 / 630); // code width in card pixels
  const scaleAtDecode = (ppm * modules) / qrPx, scale = scaleAtDecode * (2340 / MAX_QR_EDGE);
  scenes.push({ cat: `single code ${name}, low module resolution`, want: name, note: `${ppm} px/module`, mk: () => render(code, 1080, 2340, { cx: 540, cy: 1170, scale }, { bg: 255 }, rnd) });
}
// Two codes: card in a phone screenshot at several widths.
for (const frac of [0.3, 0.4, 0.5, 0.6, 0.8, 1.0]) scenes.push({ cat: "two codes, screenshot width sweep", want: "any", note: `${frac * 100}%`, mk: () => render(CARD, 1080, 2340, { cx: 540, cy: 1170, scale: 1080 * frac / CARD.w }, { bg: 255 }, rnd) });
// Negatives (false positives): no QR code at all.
scenes.push({ cat: "negative", want: "none", note: "blank", mk: () => ({ g: new Float32Array(1080 * 2340).fill(255), w: 1080, h: 2340 }) });
scenes.push({ cat: "negative", want: "none", note: "noise", mk: () => { const g = new Float32Array(1500 * 1500); for (let i = 0; i < g.length; i++) g[i] = rnd() * 255; return { g, w: 1500, h: 1500 }; } });
scenes.push({ cat: "negative", want: "none", note: "blocks", mk: () => { const g = new Float32Array(1200 * 1200); for (let y = 0; y < 1200; y++) for (let x = 0; x < 1200; x++) g[y * 1200 + x] = ((((x / 24) | 0) * 7 + ((y / 24) | 0) * 13) % 5) < 2 ? 0 : 255; return { g, w: 1200, h: 1200 }; } });
scenes.push({ cat: "negative", want: "none", note: "card text, codes blanked", mk: () => render(TEXT_ONLY, 1080, 2340, { cx: 540, cy: 1170, scale: 0.7 }, { bg: 255 }, rnd) });
scenes.push({ cat: "negative", want: "none", note: "photo background", mk: () => render(TEXT_ONLY, 3000, 4000, { cx: 1500, cy: 2000, scale: 1.4, rot: 0.1 }, photoOpt, rnd) });

// --- decoders and strategies ---------------------------------------------------------------------
function classify(text) {
  if (!text) return "-";
  try { const a = parseOtpauth(text); const i = CARD_SECRETS.indexOf(a.secret);
    if (i === 0 && a.algorithm === "SHA-1" && a.digits === 6 && a.period === 30) return "A";
    if (i === 1 && a.algorithm === "SHA-256" && a.digits === 8 && a.period === 60) return "B";
  } catch { /* not a valid otpauth link */ }
  return "WRONG";
}
const zxRead = (v) => { try { return new ZX.QRCodeReader().decode(new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.RGBLuminanceSource(v.lum, v.w, v.h))), HINTS).getText(); } catch { return null; } };
const zxMulti = (v) => { try { return new ZX.QRCodeMultiReader().decodeMultiple(new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.RGBLuminanceSource(v.lum, v.w, v.h))), HINTS).map((r) => r.getText()); } catch { return []; } };
const jsq = (v, inv) => decodeQrPixels(jsQR, v.rgba, v.w, v.h, inv ? "attemptBoth" : "dontInvert");

function run(img, name) {
  const cache = new Map(); let decodeMs = 0, calls = 0;
  const get = (a) => { const k = `${a.x},${a.y},${a.w},${a.h},${a.edge}`; if (!cache.has(k)) cache.set(k, view(img, a)); return cache.get(k); };
  const timed = (fn) => { const t = performance.now(); const r = fn(); decodeMs += performance.now() - t; calls++; return r; };
  const whole = { x: 0, y: 0, w: img.w, h: img.h, edge: MAX_QR_EDGE };
  const attempts = (dec) => { for (const a of qrAttempts(img.w, img.h)) { const t = timed(() => dec(get(a), a.invert)); if (t) return t; } return null; };
  let text = null, extra = null;
  if (name === "J  jsQR attempts (current)") text = attempts(jsq);
  else if (name === "Z1 ZXing whole 1600") text = timed(() => zxRead(get(whole)));
  else if (name === "Z2 ZXing attempts") text = attempts((v) => zxRead(v));
  else if (name === "ZM ZXing multi whole 1600") { const all = timed(() => zxMulti(get(whole))); text = all[0] ?? null; extra = all.map(classify).sort().join("+"); }
  else if (name === "F1 jsQR attempts, then ZXing") text = attempts(jsq) ?? attempts((v) => zxRead(v));
  else if (name === "F2 ZXing whole, then jsQR attempts") text = timed(() => zxRead(get(whole))) ?? attempts(jsq);
  else if (name === "F3 ZXing attempts, then jsQR attempts") text = attempts((v) => zxRead(v)) ?? attempts(jsq);
  return { label: classify(text), decodeMs, calls, extra };
}
const BASE = ["J  jsQR attempts (current)", "Z1 ZXing whole 1600", "Z2 ZXing attempts"];
// Fallbacks are derived from the base results on the same pixels: the second decoder runs only when the first finds nothing.
const DERIVED = { "F1 jsQR attempts, then ZXing attempts": ["J ", "Z2"], "F2 ZXing whole, then jsQR attempts": ["Z1", "J "], "F3 ZXing attempts, then jsQR attempts": ["Z2", "J "] };
const STRATEGIES = [...BASE, ...Object.keys(DERIVED)];
const good = (sc, label) => sc.want === "none" ? label === "-" : sc.want === "any" ? label === "A" || label === "B" : label === sc.want;
const stats = {};
const add = (s, sc, r) => { const ok = good(sc, r.label); const st = (stats[s] ??= {}); const c = (st[sc.cat] ??= { n: 0, ok: 0, wrong: 0, msOk: [], msFail: [] });
  c.n++; c.ok += ok; c.wrong += r.label === "WRONG" || (sc.want === "none" && r.label !== "-") ? 1 : 0; (ok ? c.msOk : c.msFail).push(r.decodeMs); };
for (const sc of scenes) {
  const img = sc.mk(); const res = {}; const row = [];
  for (const s of BASE) { const r = run(img, s); res[s.slice(0, 2)] = r; add(s, sc, r); row.push(`${s.slice(0, 2)} ${r.label}${r.extra ? `(${r.extra})` : ""} ${Math.round(r.decodeMs)}ms/${r.calls}`); }
  for (const [s, [a, b]] of Object.entries(DERIVED)) { const ra = res[a], rb = res[b]; const firstHit = ra.label !== "-";
    add(s, sc, firstHit ? ra : { label: rb.label, decodeMs: ra.decodeMs + rb.decodeMs }); }
  console.log(`${sc.cat}${sc.note ? ` [${sc.note}]` : ""} | ${row.join(" | ")}`);
}
const only = STRATEGIES;
const med = (a) => (a.length ? Math.round([...a].sort((x, y) => x - y)[a.length >> 1]) : "–");
console.log("\n=== Summary (decoder time only; downscaling excluded, native in the browser) ===");
for (const s of only) {
  let n = 0, ok = 0, wrong = 0; const all = [];
  console.log(`\n${s}`);
  for (const [cat, c] of Object.entries(stats[s])) { n += c.n; ok += c.ok; wrong += c.wrong; all.push(...c.msOk, ...c.msFail);
    console.log(`  ${cat.padEnd(40)} ${c.ok}/${c.n} correct, ${c.wrong} wrong/false positive, median ok ${med(c.msOk)} ms, median fail ${med(c.msFail)} ms`); }
  console.log(`  TOTAL ${ok}/${n} correct, ${wrong} wrong, median ${med(all)} ms, max ${Math.round(Math.max(...all))} ms`);
}
console.log(`\nmaxRSS ${Math.round(process.resourceUsage().maxRSS / 1024)} MB (whole process)`);
