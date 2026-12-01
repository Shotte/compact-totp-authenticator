// Offline QR decoding of an image the user picked (Android image selection or camera capture).
// The decoder (vendor/jsqr, pinned) is passed in, so this module stays pure and testable. The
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

export async function decodeQrFile(file, jsQR) {
  checkQrFile(file);
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw new InputError("qr-not-image"); }
  try {
    if (bmp.width * bmp.height > MAX_SOURCE_PIXELS) throw new InputError("qr-too-large");
    const scale = Math.min(1, MAX_QR_EDGE / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const text = findQr(jsQR, img.data, w, h);
    img.data.fill(0);
    ctx.clearRect(0, 0, w, h);
    if (!text) throw new InputError("qr-none");
    return text;
  } finally {
    bmp.close();
  }
}
