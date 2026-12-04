// Offline QR decoding of an image the user picked (image selection or camera photo), of screen
// captures and of live camera frames. The decoder is ZXing (vendor/zxing, @zxing/library 0.23.0,
// pinned; owner approval of 2026-12-01 after the evaluation in
// docs/evidence/1.1-b3/QR-DECODER-EVALUATION.md). A reader function is passed in, so the decoding
// stays testable. The image stays in memory only; pixels are overwritten and the bitmap closed
// after decoding.
import { InputError } from "./accounts.js";

export const MAX_QR_FILE_BYTES = 10 * 1024 * 1024; // larger than any phone screenshot or photo we expect
export const MAX_QR_EDGE = 1600; // decode resolution: long edge after downscaling
const QR_COARSE_EDGE = 400; // coarse whole-picture attempt for photographed screens (qrAttempts)
const MAX_SOURCE_PIXELS = 50_000_000; // refuse decompression bombs before drawing

// A reader for ZXing (the UMD bundle's global): read(luminance, width, height) → text or null.
// QR codes only, TRY_HARDER; "nothing found" (ZXing throws) is null.
export function qrReader(ZX) {
  const hints = new Map([[ZX.DecodeHintType.TRY_HARDER, true], [ZX.DecodeHintType.POSSIBLE_FORMATS, [ZX.BarcodeFormat.QR_CODE]]]);
  const reader = new ZX.QRCodeReader();
  return (lum, width, height) => {
    try {
      const text = reader.decode(new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.RGBLuminanceSource(lum, width, height))), hints).getText();
      return typeof text === "string" && text ? text : null;
    } catch { return null; } finally { reader.reset(); }
  };
}

// Loads the pinned decoder (classic script) on demand into an extension page (popup or options).
export function loadQrReader() {
  if (globalThis.ZXing) return Promise.resolve(qrReader(globalThis.ZXing));
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "../vendor/zxing/zxing.min.js";
    s.onload = () => resolve(qrReader(globalThis.ZXing));
    s.onerror = () => reject(Object.assign(new Error("decoder"), { code: "unknown" }));
    document.head.append(s);
  });
}

// Checks the file before anything is decoded; throws InputError.
export function checkQrFile(file) {
  if (!file || typeof file.size !== "number") throw new InputError("qr-file");
  if (file.size === 0) throw new InputError("qr-not-image");
  if (file.size > MAX_QR_FILE_BYTES) throw new InputError("qr-too-large");
  if (file.type && !file.type.startsWith("image/")) throw new InputError("qr-not-image");
}

// Luminance of RGBA pixels (green-weighted, as ZXing computes it).
export function luminance(data) {
  const lum = new Uint8ClampedArray(data.length >> 2);
  for (let i = 0; i < lum.length; i++) lum[i] = (data[i * 4] + 2 * data[i * 4 + 1] + data[i * 4 + 2]) >> 2;
  return lum;
}

// Decodes luminance; returns the QR text or null. invert: also try light-on-dark codes (lum is
// inverted in place then).
export function decodeQrLuminance(read, lum, width, height, invert = true) {
  const text = read(lum, width, height);
  if (text || !invert) return text;
  for (let i = 0; i < lum.length; i++) lum[i] = 255 - lum[i];
  return read(lum, width, height);
}

// Decodes RGBA pixels; returns the QR text or null. The luminance copy is overwritten after use.
export function decodeQrPixels(read, data, width, height, invert = true) {
  const lum = luminance(data);
  try { return decodeQrLuminance(read, lum, width, height, invert); } finally { lum.fill(0); }
}

// Cuts a rectangle out of a luminance image and shrinks it to at most `edge` px on its long side by
// averaging each target pixel's source area (never upscales). Done in JavaScript, not with canvas
// drawImage: Firefox ignores imageSmoothingQuality/imageSmoothingEnabled there (identical pixels
// for "high" and "nearest", 2026-12-01), and on the S24 Ultra the same JPEG was not readable after
// Firefox's downscale while Chromium's was (QR-DECODER-EVALUATION.md). Area averaging gives the
// same pixels in every browser.
export function shrinkLuminance(src, srcWidth, { x, y, w, h, edge }) {
  const scale = Math.min(1, edge / Math.max(w, h));
  const dw = Math.max(1, Math.round(w * scale)), dh = Math.max(1, Math.round(h * scale));
  const out = new Uint8ClampedArray(dw * dh), fx = w / dw, fy = h / dh;
  for (let r = 0; r < dh; r++) {
    const y0 = y + Math.floor(r * fy), y1 = Math.max(y0 + 1, y + Math.floor((r + 1) * fy));
    for (let c = 0; c < dw; c++) {
      const x0 = x + Math.floor(c * fx), x1 = Math.max(x0 + 1, x + Math.floor((c + 1) * fx));
      let sum = 0;
      for (let yy = y0; yy < y1; yy++) { const row = yy * srcWidth; for (let xx = x0; xx < x1; xx++) sum += src[row + xx]; }
      out[r * dw + c] = sum / ((y1 - y0) * (x1 - x0));
    }
  }
  return { lum: out, width: dw, height: dh };
}

// Overlapping windows (fraction of each side, start offsets) for pictures with several codes.
// Screen selections (device test 1.0.0.4: code A of the test card failed in a second screen scan).
// One scale was not enough: of 300 synthetic phone-screenshot selections around code A and B,
// 149 were read at the selection's own size (code A mostly 0 of 25), 299 with this ladder over the
// whole selection: its own size, 85, 70 and 55 %, then 400 and 300 px (area average, never
// upscaled); inverted codes at full size only.
export function selectionAttempts(width, height) {
  const long = Math.max(width, height), out = [];
  for (const e of [long, long * 0.85, long * 0.7, long * 0.55, 400, 300]) {
    const edge = Math.round(Math.min(long, e));
    if (edge < 64 || out.some((a) => a.edge === edge)) continue;
    out.push({ x: 0, y: 0, w: width, h: height, edge, invert: out.length === 0 });
  }
  return out;
}

// Runs attempts on a luminance picture; the first hit wins. Each attempt's copy is overwritten.
export function searchQr(read, lum, width, height, attempts) {
  for (const a of attempts) {
    const v = shrinkLuminance(lum, width, a);
    const text = decodeQrLuminance(read, v.lum, v.width, v.height, a.invert);
    v.lum.fill(0);
    if (text) return text;
  }
  return null;
}

// Attempts for a picked image, cheapest and most likely first; the first hit wins. Whole picture
// (inverted codes too), then windows at the same scale (several codes), then windows at
// a finer scale for small codes. Device test 2026-12-01: photos and phone screenshots of the test
// card were not found. With ZXing the whole picture alone finds 80 of 113 synthetic scenes, the
// windows bring it to 111 of 113, median 63 ms (QR-DECODER-EVALUATION.md).
// Each attempt: source rectangle x, y, w, h; edge = longest side after downscaling (never upscaled).
export function qrAttempts(width, height) {
  // The whole picture at half resolution as well: ZXing misses some sharp high-version codes
  // (v10-v15, long labels) at their full size but reads them halved (18 of 22 such misses).
  // And at 400 px: in photos of a screen ZXing takes the screen's pixel grid (moire) for finder
  // patterns and computes a wrong module grid at 800-1600 px (device test 1.0.0.3, photo of code B:
  // grid 197-385 instead of 49 modules); a coarse average removes the grid. Synthetic screen photos:
  // 10 -> 23 of 36 read (QR-DEVICE-FINDINGS-3.md). One attempt, a few milliseconds.
  const out = [{ x: 0, y: 0, w: width, h: height, edge: MAX_QR_EDGE, invert: true },
    { x: 0, y: 0, w: width, h: height, edge: Math.max(64, Math.round(Math.min(MAX_QR_EDGE, Math.max(width, height)) / 2)), invert: false },
    { x: 0, y: 0, w: width, h: height, edge: Math.min(QR_COARSE_EDGE, Math.max(width, height)), invert: false }];
  const grid = (f, starts, edge) => {
    for (const oy of starts) for (const ox of starts) {
      out.push({ x: Math.round(width * ox), y: Math.round(height * oy), w: Math.round(width * f), h: Math.round(height * f), edge, invert: false });
    }
  };
  grid(0.6, [0, 0.2, 0.4], Math.round(MAX_QR_EDGE * 0.6));
  grid(0.55, [0, 0.225, 0.45], 1000);
  grid(0.35, [0, 0.217, 0.433, 0.65], 800);
  return out;
}

export const QR_TIME_LIMIT_MS = 25_000; // a long decode on a phone ends with a message, not a hang
const QR_STRIP_ROWS = 256; // rows per read of the unscaled picture

// Decodes a picked image (in the decoder worker, see decodeInWorker). The bitmap (EXIF orientation
// applied by createImageBitmap) is read at its own size, so the canvas does no scaling; each
// attempt is cut and shrunk from that luminance (shrinkLuminance). Every pixel copy is overwritten
// after use and the bitmap is closed. now: clock for the time limit (tests).
export async function decodeQrFile(file, read, { timeLimitMs = QR_TIME_LIMIT_MS, now = () => performance.now() } = {}) {
  checkQrFile(file);
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new InputError("qr-not-image"); }
  let full = null;
  try {
    if (bmp.width * bmp.height > MAX_SOURCE_PIXELS) throw new InputError("qr-too-large");
    const W = bmp.width, H = bmp.height;
    // Read in strips of QR_STRIP_ROWS rows, copied 1:1 (no scaling): only the luminance of the whole
    // picture is kept (W x H bytes), not its RGBA copy (4 x W x H bytes; 192 MB at 48 MP).
    const strip = Math.min(H, QR_STRIP_ROWS);
    const canvas = new OffscreenCanvas(W, strip), ctx = canvas.getContext("2d", { willReadFrequently: true });
    full = new Uint8ClampedArray(W * H);
    for (let y = 0; y < H; y += strip) {
      const rows = Math.min(strip, H - y);
      ctx.clearRect(0, 0, W, strip);
      ctx.drawImage(bmp, 0, y, W, rows, 0, 0, W, rows);
      const img = ctx.getImageData(0, 0, W, rows);
      const lum = luminance(img.data);
      full.set(lum, y * W);
      lum.fill(0);
      img.data.fill(0);
    }
    ctx.clearRect(0, 0, W, strip);
    const start = now();
    for (const a of qrAttempts(W, H)) {
      if (now() - start > timeLimitMs) throw new InputError("qr-timeout");
      const v = shrinkLuminance(full, W, a);
      const text = decodeQrLuminance(read, v.lum, v.width, v.height, a.invert);
      v.lum.fill(0);
      if (text) return text;
    }
    throw new InputError("qr-none");
  } finally {
    full?.fill(0);
    bmp.close();
  }
}

const WORKER_REASONS = new Set(["qr-file", "qr-not-image", "qr-too-large", "qr-none", "qr-timeout"]);

// Decodes a picked image in a worker, so a long decode never freezes the popup or the options page
// (device test 2026-12-01). Returns { result, cancel }: result resolves to the QR text or rejects
// with an InputError; cancel() stops the worker (result then rejects with code "cancelled").
export function decodeInWorker(file) {
  const worker = new Worker(new URL("./qr-worker.js", import.meta.url), { type: "module" });
  let finish;
  const result = new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(new InputError("qr-timeout")), QR_TIME_LIMIT_MS + 5000);
    finish = (outcome) => {
      clearTimeout(timer);
      worker.terminate();
      finish = () => {};
      if (typeof outcome === "string") resolve(outcome); else reject(outcome);
    };
    worker.onmessage = ({ data }) => finish(typeof data?.text === "string" && data.text ? data.text
      : WORKER_REASONS.has(data?.reason) ? new InputError(data.reason) : Object.assign(new Error("decoder"), { code: "unknown" }));
    worker.onerror = (ev) => { ev.preventDefault(); finish(Object.assign(new Error("decoder"), { code: "unknown" })); };
    worker.postMessage(file);
  });
  return { result, cancel: () => finish(Object.assign(new Error("cancelled"), { code: "cancelled" })) };
}
