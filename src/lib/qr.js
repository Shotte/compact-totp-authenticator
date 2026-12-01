// Offline QR decoding of an image the user picked (image selection or camera photo) and of screen
// captures. The decoder (vendor/jsqr, pinned) is passed in, so the decoding stays testable. The
// image stays in memory only; pixels are overwritten and the bitmap closed after decoding.
import { InputError } from "./accounts.js";

export const MAX_QR_FILE_BYTES = 10 * 1024 * 1024; // larger than any phone screenshot or photo we expect
export const MAX_QR_EDGE = 1600; // decode resolution: long edge after downscaling
const MAX_SOURCE_PIXELS = 50_000_000; // refuse decompression bombs before drawing

// Loads the pinned decoder (classic script) on demand into an extension page (popup or options).
export function loadJsQR() {
  if (globalThis.jsQR) return Promise.resolve(globalThis.jsQR.default ?? globalThis.jsQR);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "../vendor/jsqr/jsQR.js";
    s.onload = () => resolve(globalThis.jsQR.default ?? globalThis.jsQR);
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

// Decodes RGBA pixels; returns the QR text or null.
export function decodeQrPixels(jsQR, data, width, height, inversionAttempts = "attemptBoth") {
  const r = jsQR(data, width, height, { inversionAttempts });
  return typeof r?.data === "string" && r.data ? r.data : null;
}

// Overlapping windows (fraction of each side, start offsets) for pictures with several codes.
const WINDOWS = [[0.6, [0, 0.2, 0.4]]];

// Decodes a whole picture; returns the QR text or null. A picture showing several codes (a photo
// or screenshot of the device test card) can make jsQR combine finder patterns of different codes
// and find nothing (device test 2026-12-01); overlapping windows isolate one code. Window pixels
// are overwritten after use.
export function findQr(jsQR, data, width, height) {
  const whole = decodeQrPixels(jsQR, data, width, height);
  if (whole) return whole;
  for (const [f, starts] of WINDOWS) {
    const cw = Math.round(width * f), ch = Math.round(height * f);
    if (cw < 64 || ch < 64) continue;
    const win = new Uint8ClampedArray(cw * ch * 4);
    try {
      for (const sy of starts) for (const sx of starts) {
        const x = Math.round(width * sx), y = Math.round(height * sy);
        for (let r = 0; r < ch; r++) win.set(data.subarray(((y + r) * width + x) * 4, ((y + r) * width + x + cw) * 4), r * cw * 4);
        const text = decodeQrPixels(jsQR, win, cw, ch, "dontInvert"); // the whole picture already tried both
        if (text) return text;
      }
    } finally { win.fill(0); }
  }
  return null;
}

// Attempts for a picked image, cheapest and most likely first; the first hit wins. Whole picture
// (inverted codes too), then windows at the same scale (several codes, as findQr), then windows at
// a finer scale for small codes. Device test 2026-12-01: photos and phone screenshots of the test
// card were not found because the downscaled codes were too small (about 3 px per module) or two
// codes confused jsQR. On 40 random synthetic device-like scenes the previous pass found 27, these
// attempts 34 (docs/evidence/1.1-b3/QR-DEVICE-FINDINGS-2.md); jsQR itself limits the rest.
// Each attempt: source rectangle x, y, w, h; edge = longest side after downscaling (never upscaled).
export function qrAttempts(width, height) {
  const out = [{ x: 0, y: 0, w: width, h: height, edge: MAX_QR_EDGE, invert: true }];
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

// Decodes a picked image (in the decoder worker, see decodeInWorker). Pixels are overwritten after
// each attempt and the bitmap is closed. now: clock for the time limit (tests).
export async function decodeQrFile(file, jsQR, { timeLimitMs = QR_TIME_LIMIT_MS, now = () => performance.now() } = {}) {
  checkQrFile(file);
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new InputError("qr-not-image"); }
  let canvas = null, ctx = null;
  try {
    if (bmp.width * bmp.height > MAX_SOURCE_PIXELS) throw new InputError("qr-too-large");
    const start = now();
    for (const a of qrAttempts(bmp.width, bmp.height)) {
      if (now() - start > timeLimitMs) throw new InputError("qr-timeout");
      const scale = Math.min(1, a.edge / Math.max(a.w, a.h));
      const w = Math.max(1, Math.round(a.w * scale)), h = Math.max(1, Math.round(a.h * scale));
      if (!canvas || canvas.width !== w || canvas.height !== h) {
        canvas = new OffscreenCanvas(w, h);
        ctx = canvas.getContext("2d", { willReadFrequently: true });
      }
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, a.x, a.y, a.w, a.h, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const text = decodeQrPixels(jsQR, img.data, w, h, a.invert ? "attemptBoth" : "dontInvert");
      img.data.fill(0);
      if (text) return text;
    }
    throw new InputError("qr-none");
  } finally {
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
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
