// Offline QR decoding of an image the user picked (Android image selection or camera capture).
// The decoder (vendor/jsqr, pinned) is passed in, so this module stays pure and testable. The
// image stays in memory only; pixels are overwritten and the bitmap closed after decoding.
import { InputError } from "./accounts.js";

export const MAX_QR_FILE_BYTES = 10 * 1024 * 1024; // larger than any phone screenshot or photo we expect
export const MAX_QR_EDGE = 1600; // decode resolution: long edge after downscaling
const MAX_SOURCE_PIXELS = 50_000_000; // refuse decompression bombs before drawing

// Checks the file before anything is decoded; throws InputError.
export function checkQrFile(file) {
  if (!file || typeof file.size !== "number") throw new InputError("qr-file");
  if (file.size === 0) throw new InputError("qr-not-image");
  if (file.size > MAX_QR_FILE_BYTES) throw new InputError("qr-too-large");
  if (file.type && !file.type.startsWith("image/")) throw new InputError("qr-not-image");
}

// Decodes RGBA pixels; returns the QR text or null.
export function decodeQrPixels(jsQR, data, width, height) {
  const r = jsQR(data, width, height, { inversionAttempts: "attemptBoth" });
  return typeof r?.data === "string" && r.data ? r.data : null;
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
    const text = decodeQrPixels(jsQR, img.data, w, h);
    img.data.fill(0);
    ctx.clearRect(0, 0, w, h);
    if (!text) throw new InputError("qr-none");
    return text;
  } finally {
    bmp.close();
  }
}
