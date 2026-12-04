// Local regression run for real-device QR images (CTA 1.1-B3; device tests of 2026-12-01: "Im Bild
// wurde kein QR-Code gefunden" on a Galaxy S24 Ultra). Runs the shipped decoder in a throwaway
// Firefox profile on the exact files (format, dimensions and EXIF orientation preserved) and
// records, per file, only non-secret diagnostics:
//   file type and size, EXIF orientation, bitmap size after decoding (orientation applied),
//   luminance, alpha and sharpness statistics of the unscaled pixels, the production result
//   (decodeInWorker: which test code, algorithm/digits/period, reason, time), and which attempt of
//   qrAttempts finds the code (ZXing on area-averaged luminance, as decodeQrFile does).
// Never prints or stores the decoded link, the secret or image data; the files are only read.
// Optional --dump <dir>: writes the oriented full-resolution luminance (one byte per pixel) to
// <dir> for an offline decoder comparison on identical pixels. Keep <dir> outside the repository.
// Usage: node test/browser/qr-regression.mjs [--dump <dir>] <image> [<image> ...]
// Images with real credentials must never be used: synthetic test codes only.
import { cpSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname, basename, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox } from "./bidi.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FIREFOX = process.env.FIREFOX_BIN ?? (process.platform === "win32" ? "C:/Program Files/Mozilla Firefox/firefox.exe" : "firefox");
const args = process.argv.slice(2);
const dumpAt = args.indexOf("--dump");
const dumpDir = dumpAt >= 0 ? resolve(args.splice(dumpAt, 2)[1]) : null;
if (!args.length) { console.error("usage: node test/browser/qr-regression.mjs [--dump <dir>] <image> [<image> ...]"); process.exit(2); }
if (dumpDir && resolve(dumpDir).startsWith(root)) { console.error("--dump must be outside the repository"); process.exit(2); }
if (dumpDir) mkdirSync(dumpDir, { recursive: true });

// EXIF orientation from a JPEG (APP1 "Exif", tag 0x0112); null when absent.
function exifOrientation(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let p = 2; p + 4 < b.length && b[p] === 0xff;) {
    const marker = b[p + 1], len = b.readUInt16BE(p + 2);
    if (marker === 0xe1 && b.toString("ascii", p + 4, p + 8) === "Exif") {
      const t = p + 10, le = b.toString("ascii", t, t + 2) === "II";
      const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o)), u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
      const ifd = t + u32(t + 4);
      for (let i = 0, n = u16(ifd); i < n; i++) if (u16(ifd + 2 + i * 12) === 0x0112) return u16(ifd + 2 + i * 12 + 8);
      return null;
    }
    if (marker === 0xda) break;
    p += 2 + len;
  }
  return null;
}
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".bmp": "image/bmp" };

const ext = mkdtempSync(join(tmpdir(), "cta-qr-regression-"));
cpSync(join(root, "src"), ext, { recursive: true });
const ff = await launchFirefox({ firefox: FIREFOX, port: 9343, prefs: { "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false } });
const call = (method, params) => ff.call(method, params);
const ev = async (ctx, expr) => { const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(async () => JSON.stringify(await (${expr})))()` });
  if (r.type === "exception") throw new Error(r.exceptionDetails.text); return JSON.parse(r.result.value); };
const out = [];
try {
  await call("session.new", { capabilities: {} });
  const { extension } = await call("webExtension.install", { extensionData: { type: "path", path: ext } });
  const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
  const uuid = await ev(top, `Promise.resolve(JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids"))[${JSON.stringify(extension)}])`);
  const firefox = await ev(top, `Promise.resolve(Services.appinfo.version)`);
  const page = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: page, url: `moz-extension://${uuid}/options/options.html`, wait: "complete" });
  console.log(`Firefox ${firefox}, CTA source ${root}`);
  for (const path of args) {
    const bytes = readFileSync(path), type = MIME[extname(path).toLowerCase()] ?? "";
    const r = await ev(page, `(async () => {
      const { decodeInWorker, qrAttempts } = await import("../lib/qr.js");
      const { parseOtpauth } = await import("../lib/otpauth.js");
      const bin = atob(${JSON.stringify(bytes.toString("base64"))}), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const file = new File([u8], "image", { type: ${JSON.stringify(type)} });
      const describe = (text) => { try { const a = parseOtpauth(text); return { issuer: a.issuer, algorithm: a.algorithm, digits: a.digits, period: a.period }; } catch { return { parse: "not a TOTP link" }; } };
      // Production path (worker), timed.
      let t0 = performance.now(), production;
      try { production = { found: describe(await decodeInWorker(file).result) }; } catch (e) { production = { reason: e.reason ?? e.code ?? "error" }; }
      production.ms = Math.round(performance.now() - t0);
      // Pipeline diagnostics on the page (same steps as decodeQrFile: one unscaled draw, then
      // area-averaged luminance per attempt).
      const { luminance, shrinkLuminance, decodeQrLuminance, loadQrReader } = await import("../lib/qr.js");
      const bmp = await createImageBitmap(file);
      const W = bmp.width, H = bmp.height, c0 = new OffscreenCanvas(W, H), g0 = c0.getContext("2d", { willReadFrequently: true });
      g0.drawImage(bmp, 0, 0);
      const d0 = g0.getImageData(0, 0, W, H).data, full = luminance(d0);
      let clear = 0, alpha = 0, grad = 0;
      for (let i = 0; i < W * H; i++) { if (!d0[i * 4 + 3]) clear++; alpha += d0[i * 4 + 3]; if ((i + 1) % W) grad += Math.abs(full[i + 1] - full[i]); }
      let min = 255, max = 0, sum = 0; for (const v of full) { if (v < min) min = v; if (v > max) max = v; sum += v; }
      const diag = { bitmap: [W, H], unscaled: { luminance: { min, max, mean: Math.round(sum / full.length) }, alphaMean: Math.round(alpha / (W * H)), transparentShare: +(clear / (W * H)).toFixed(3), sharpness: +(grad / (W * H)).toFixed(2) } };
      const read = await loadQrReader(); let n = 0, hit = null; t0 = performance.now();
      for (const a of qrAttempts(W, H)) {
        n++;
        const v = shrinkLuminance(full, W, a);
        const text = decodeQrLuminance(read, v.lum, v.width, v.height, a.invert);
        if (text) { hit = { attempt: n, rect: [a.x, a.y, a.w, a.h], size: [v.width, v.height], found: describe(text) }; break; }
      }
      diag.attempts = { tried: n, ms: Math.round(performance.now() - t0), hit };
      ${dumpDir ? `{ let s = ""; for (let i = 0; i < full.length; i += 0x8000) s += String.fromCharCode(...full.subarray(i, i + 0x8000)); diag.gray = btoa(s); }` : ""}
      d0.fill(0); full.fill(0); bmp.close();
      return { production, diag };
    })()`);
    const name = basename(path), entry = { file: name, type: type || "unknown", bytes: statSync(path).size, exifOrientation: exifOrientation(bytes), ...r };
    if (dumpDir && r.diag.gray) {
      const f = join(dumpDir, `${name}.${r.diag.bitmap[0]}x${r.diag.bitmap[1]}.gray`);
      writeFileSync(f, Buffer.from(r.diag.gray, "base64")); delete entry.diag.gray; entry.dump = f;
    }
    out.push(entry);
    console.log(JSON.stringify(entry));
  }
} finally {
  await ff.close?.().catch?.(() => {});
}
