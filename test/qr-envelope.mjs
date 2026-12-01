// QR decoding envelope on synthetic device-like scenes (manual tool, not part of npm test; takes a
// few minutes). Device test 2026-12-01: photos and phone screenshots of the test card were not
// recognised. Each scene places the device test card (docs/acceptance, synthetic codes) into a
// phone screenshot (1080 x 2340) or a photo (3000 x 4000) with random size, position, rotation,
// shear, contrast, blur, noise, brightness gradient and moire, then compares:
//   previous: whole picture at 1600 px, then findQr (the shipped single pass of build 1.0.0.2)
//   attempts: qrAttempts (whole picture, then windows), as decodeQrFile does
// Cutting and downscaling use an area filter, standing in for the browser's drawImage. Prints only
// which code was found (A/B/-), attempt counts and jsQR time; never secrets or image data.
// Usage: node test/qr-envelope.mjs [scenes=40] [seed=987]
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import vm from "node:vm";
import { findQr, decodeQrPixels, qrAttempts, MAX_QR_EDGE } from "../src/lib/qr.js";

const sandbox = { module: { exports: {} } };
sandbox.exports = sandbox.module.exports;
vm.runInNewContext(readFileSync(new URL("../src/vendor/jsqr/jsQR.js", import.meta.url), "utf8"), sandbox);
const jsQR = sandbox.module.exports.default;

function readGray(url) {
  const b = readFileSync(url); let p = 8, w, h; const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString("ascii", p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); }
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
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = (out[i * 3] + out[i * 3 + 1] + out[i * 3 + 2]) / 3;
  return { g, w, h };
}
const card = readGray(new URL("../docs/acceptance/android-qr-testkarte.png", import.meta.url));

function boxBlur(img, W, H, r) {
  const t = new Float32Array(img.length), at = (a, i, n) => a[Math.min(n - 1, Math.max(0, i))];
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      const row = img.subarray(y * W, (y + 1) * W); let acc = 0;
      for (let x = -r; x <= r; x++) acc += at(row, x, W);
      for (let x = 0; x < W; x++) { t[y * W + x] = acc / (2 * r + 1); acc += at(row, x + r + 1, W) - at(row, x - r, W); }
    }
    for (let x = 0; x < W; x++) {
      let acc = 0; const col = (y) => t[Math.min(H - 1, Math.max(0, y)) * W + x];
      for (let y = -r; y <= r; y++) acc += col(y);
      for (let y = 0; y < H; y++) { img[y * W + x] = acc / (2 * r + 1); acc += col(y + r + 1) - col(y - r); }
    }
  }
}
// Places the card by an inverse affine map (bilinear sampling), then applies the photo effects.
function render(W, H, { cx, cy, scale, rot = 0, shear = 0 }, o, rnd) {
  const img = new Float32Array(W * H).fill(o.bg); const c = Math.cos(rot), s = Math.sin(rot);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let dx = x - cx; const dy = y - cy; dx -= shear * dy;
    const u = (c * dx + s * dy) / scale + card.w / 2, v = (-s * dx + c * dy) / scale + card.h / 2;
    if (u < 0 || v < 0 || u >= card.w - 1 || v >= card.h - 1) continue;
    const x0 = u | 0, y0 = v | 0, ax = u - x0, ay = v - y0, i = y0 * card.w + x0;
    img[y * W + x] = (card.g[i] * (1 - ax) + card.g[i + 1] * ax) * (1 - ay) + (card.g[i + card.w] * (1 - ax) + card.g[i + card.w + 1] * ax) * ay;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = img[y * W + x];
    if (o.contrast) v = o.contrast[0] + (v / 255) * (o.contrast[1] - o.contrast[0]);
    if (o.gradient) v *= 1 - o.gradient * (x / W);
    if (o.moire) v += o.moire * Math.sin((x * 0.93 + y * 0.31) * 2 * Math.PI / o.moirePeriod);
    img[y * W + x] = v;
  }
  if (o.blur) boxBlur(img, W, H, o.blur);
  if (o.noise) for (let i = 0; i < img.length; i++) img[i] += o.noise * (rnd() + rnd() + rnd() - 1.5);
  return { g: img, w: W, h: H };
}
// Source rectangle cut and downscaled to edge (area filter), as RGBA for jsQR.
function view(img, { x, y, w, h, edge }) {
  const s = Math.min(1, edge / Math.max(w, h)), dw = Math.max(1, Math.round(w * s)), dh = Math.max(1, Math.round(h * s));
  const d = new Uint8ClampedArray(dw * dh * 4), fx = w / dw, fy = h / dh;
  for (let r = 0; r < dh; r++) for (let c = 0; c < dw; c++) {
    let acc = 0, n = 0;
    const y0 = Math.floor(y + r * fy), y1 = Math.max(y0 + 1, Math.floor(y + (r + 1) * fy)), x0 = Math.floor(x + c * fx), x1 = Math.max(x0 + 1, Math.floor(x + (c + 1) * fx));
    for (let yy = y0; yy < Math.min(img.h, y1); yy++) for (let xx = x0; xx < Math.min(img.w, x1); xx++) { acc += img.g[yy * img.w + xx]; n++; }
    const v = Math.max(0, Math.min(255, acc / n)), i = (r * dw + c) * 4;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  return { d, dw, dh };
}
const label = (t) => (t ? (/CTA%20Test%20A/.test(t) ? "A" : /CTA%20Test%20B/.test(t) ? "B" : "?") : "-");

const [n = 40, seed0 = 987] = process.argv.slice(2).map(Number);
let seed = seed0;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
let prevOk = 0, newOk = 0;
for (let k = 0; k < n; k++) {
  const photo = rnd() < 0.6, W = photo ? 3000 : 1080, H = photo ? 4000 : 2340;
  const frac = photo ? 0.25 + rnd() * 0.7 : 0.35 + rnd() * 0.65; // card width / picture width
  const scale = (W * frac) / card.w;
  const cx = W / 2 + (rnd() - 0.5) * Math.max(0, W - card.w * scale) * 0.8, cy = H / 2 + (rnd() - 0.5) * Math.max(0, H - card.h * scale) * 0.8;
  const opt = photo
    ? { bg: 40 + rnd() * 60, contrast: [30 + rnd() * 40, 170 + rnd() * 70], blur: 1 + Math.floor(rnd() * 3), noise: 3 + rnd() * 8, gradient: rnd() * 0.3, moire: rnd() < 0.4 ? 6 + rnd() * 10 : 0, moirePeriod: 5 + rnd() * 6 }
    : { bg: rnd() < 0.5 ? 255 : 30 };
  const img = render(W, H, { cx, cy, scale, rot: photo ? (rnd() - 0.5) * 0.3 : 0, shear: photo ? (rnd() - 0.5) * 0.08 : 0 }, opt, rnd);
  const whole = view(img, { x: 0, y: 0, w: W, h: H, edge: MAX_QR_EDGE });
  const prev = findQr(jsQR, whole.d, whole.dw, whole.dh);
  let hit = null, tried = 0, ms = 0;
  for (const a of qrAttempts(W, H)) {
    tried++;
    const v = view(img, a);
    const t0 = performance.now();
    hit = decodeQrPixels(jsQR, v.d, v.dw, v.dh, a.invert ? "attemptBoth" : "dontInvert");
    ms += performance.now() - t0;
    if (hit) break;
  }
  prevOk += !!prev; newOk += !!hit;
  console.log(`${photo ? "photo" : "shot "} ${W}x${H} card ${String(Math.round(frac * 100)).padStart(3)}% | previous ${label(prev)} | attempts ${label(hit)} after ${String(tried).padStart(2)} (jsQR ${Math.round(ms)} ms)`);
}
console.log(`found: previous ${prevOk}/${n}, attempts ${newOk}/${n} (seed ${seed0})`);
