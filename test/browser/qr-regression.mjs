// Local regression run for real-device QR images (CTA 1.1-B3; device tests of 2026-12-01: "Im Bild
// wurde kein QR-Code gefunden" on a Galaxy S24 Ultra). Runs the shipped decoder in a throwaway
// Firefox profile on the exact files (format, dimensions and EXIF orientation preserved) and
// records, per file, only non-secret diagnostics:
//   file type and size, EXIF orientation, bitmap size after decoding (orientation applied),
//   luminance and alpha statistics of the pixels jsQR receives, the production result
//   (decodeInWorker: which test code, algorithm/digits/period, reason, time), and which attempt of
//   qrAttempts finds the code with the module size at that attempt.
// Never prints or stores the decoded link, the secret or image data; the files are only read.
// Optional --dump <dir>: writes the oriented full-resolution grey values (one byte per pixel) to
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
      const { decodeInWorker, qrAttempts, decodeQrPixels, loadJsQR } = await import("../lib/qr.js");
      const { parseOtpauth } = await import("../lib/otpauth.js");
      const bin = atob(${JSON.stringify(bytes.toString("base64"))}), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const file = new File([u8], "image", { type: ${JSON.stringify(type)} });
      const describe = (text) => { try { const a = parseOtpauth(text); return { issuer: a.issuer, algorithm: a.algorithm, digits: a.digits, period: a.period }; } catch { return { parse: "not a TOTP link" }; } };
      // Production path (worker), timed.
      let t0 = performance.now(), production;
      try { production = { found: describe(await decodeInWorker(file).result) }; } catch (e) { production = { reason: e.reason ?? e.code ?? "error" }; }
      production.ms = Math.round(performance.now() - t0);
      // Pipeline diagnostics on the page (same steps as decodeQrFile).
      const bmp = await createImageBitmap(file);
      const diag = { bitmap: [bmp.width, bmp.height] };
      const jsQR = await loadJsQR(); let n = 0, hit = null; t0 = performance.now();
      for (const a of qrAttempts(bmp.width, bmp.height)) {
        n++;
        const s = Math.min(1, a.edge / Math.max(a.w, a.h)), w = Math.max(1, Math.round(a.w * s)), h = Math.max(1, Math.round(a.h * s));
        const c = new OffscreenCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true });
        g.imageSmoothingQuality = "high"; g.drawImage(bmp, a.x, a.y, a.w, a.h, 0, 0, w, h);
        const img = g.getImageData(0, 0, w, h);
        if (n === 1) { let min = 255, max = 0, sum = 0, alpha = 0, zero = 0; const px = w * h;
          for (let i = 0; i < img.data.length; i += 4) { const l = (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3; min = Math.min(min, l); max = Math.max(max, l); sum += l; alpha += img.data[i + 3]; if (!img.data[i] && !img.data[i + 1] && !img.data[i + 2] && !img.data[i + 3]) zero++; }
          diag.firstAttempt = { canvas: [w, h], scale: +s.toFixed(3), luminance: { min: Math.round(min), max: Math.round(max), mean: Math.round(sum / px) }, alphaMean: Math.round(alpha / px), transparentBlackShare: +(zero / px).toFixed(3) }; }
        const r = jsQR(img.data, w, h, { inversionAttempts: a.invert ? "attemptBoth" : "dontInvert" });
        img.data.fill(0);
        if (r?.data) { const L = r.location, side = Math.hypot(L.topRightCorner.x - L.topLeftCorner.x, L.topRightCorner.y - L.topLeftCorner.y), modules = 17 + 4 * r.version;
          hit = { attempt: n, rect: [a.x, a.y, a.w, a.h], canvas: [w, h], version: r.version, modulePxAtAttempt: +(side / modules).toFixed(2), modulePxInOriginal: +(side / modules / s).toFixed(2), found: describe(r.data) }; break; }
      }
      diag.attempts = { tried: n, ms: Math.round(performance.now() - t0), hit };
      ${dumpDir ? `{ const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, bmp.width, bmp.height).data, gray = new Uint8Array(bmp.width * bmp.height);
        for (let i = 0; i < gray.length; i++) gray[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; d.fill(0);
        let s = ""; for (let i = 0; i < gray.length; i += 0x8000) s += String.fromCharCode(...gray.subarray(i, i + 0x8000)); diag.gray = btoa(s); }` : ""}
      bmp.close();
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
