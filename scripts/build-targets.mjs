// Reproducible per-target builds (1.1-B1). No network, no dependencies, no minification.
//   node scripts/build-targets.mjs [firefox|chromium|all] [--out dir] [--zip]   (default: all, dist/targets)
//
// firefox:  a byte-identical copy of src/ (the 1.0 package layout; release:source still signs
//           from src/). src/platform/index.js is the Firefox adapter.
// chromium: src/ plus platforms/chromium/ (Chrome >= 148, Edge; best effort Brave, Vivaldi,
//           Opera):
//   - platform/index.js and platform/session-store.js from platforms/chromium/platform/
//     (session key only in service-worker memory, bounded keepalive);
//   - PNG icons from platforms/chromium/icons/ instead of the SVGs (Chromium rejects SVG icons);
//   - a manifest derived from src/manifest.json: background.service_worker instead of
//     background.scripts, no browser_specific_settings (Firefox ID, data_collection_permissions),
//     no theme_icons or default_area, PNG icons, minimum_chrome_version 148 (browser.* namespace).
//     Name, version, permissions, popup, options and commands stay identical.
// Every file is written in sorted order with its source bytes; the output is identical on
// every run. SHA256SUMS lists the files of each target.
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { crc32 } from "node:zlib";
import { join, dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const outIdx = argv.indexOf("--out");
const OUT = resolve(root, outIdx >= 0 ? argv[outIdx + 1] : "dist/targets");
const which = argv.find((a, i) => !a.startsWith("--") && argv[i - 1] !== "--out") ?? "all";
if (!["firefox", "chromium", "android", "android-test", "all"].includes(which)) { console.error(`unknown target ${which}`); process.exit(1); }

const SRC = join(root, "src");
const CHROMIUM = join(root, "platforms/chromium");
export const MINIMUM_CHROME_VERSION = "148";

function files(dir) {
  return readdirSync(dir).sort().flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : [p]; });
}
function sums(dir) {
  const list = files(dir).map((p) => `${createHash("sha256").update(readFileSync(p)).digest("hex")}  ${relative(dir, p).replace(/\\/g, "/")}`);
  writeFileSync(join(dir, "..", `${dir.split(/[\\/]/).pop()}.SHA256SUMS`), list.join("\n") + "\n");
  return list.length;
}

// Reproducible ZIP for local review (--zip): entries in sorted order, "stored" (no
// compression, so no dependence on the zlib version), fixed DOS time 1980-01-01 00:00, no extra
// fields. Not a signing artifact and never uploaded by this script.
export function zipDir(dir) {
  const local = [], central = [];
  let offset = 0;
  for (const p of files(dir)) {
    const name = Buffer.from(relative(dir, p).replace(/\\/g, "/"), "utf8");
    const data = readFileSync(p);
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); // UTF-8 names
    head.writeUInt16LE(0, 8); head.writeUInt16LE(0, 10); head.writeUInt16LE(0x21, 12);          // stored, 1980-01-01
    head.writeUInt32LE(crc, 14); head.writeUInt32LE(data.length, 18); head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(name.length, 26); head.writeUInt16LE(0, 28);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(0, 10); cen.writeUInt16LE(0, 12); cen.writeUInt16LE(0x21, 14);
    cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(name.length, 28); cen.writeUInt32LE(offset, 42);
    local.push(head, name, data);
    central.push(cen, name);
    offset += head.length + name.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, cd, end]);
}

export function chromiumManifest(m) {
  const out = structuredClone(m);
  delete out.browser_specific_settings;
  // #193: the shared vault's server, asked for at setup. Not the passkey RP ID: biometrics are not offered on
  // Chromium until D-B9 (G-S3-6).
  out.optional_host_permissions = ["https://*/*"];
  out.minimum_chrome_version = MINIMUM_CHROME_VERSION;
  out.background = { service_worker: "background.js", type: "module" };
  const action = { ...out.action };
  delete action.theme_icons;
  delete action.default_area; // Firefox-only placement key
  action.default_icon = { 16: "icons/action-16.png", 32: "icons/action-32.png" };
  out.action = action;
  out.icons = { 16: "icons/icon-16.png", 32: "icons/icon-32.png", 48: "icons/icon-48.png", 128: "icons/icon-128.png" };
  return out;
}

function buildFirefox() {
  const dir = join(OUT, "firefox");
  rmSync(dir, { recursive: true, force: true });
  cpSync(SRC, dir, { recursive: true });
  return dir;
}

// Firefox for Android: gecko_android with strict_min_version 142.0 (data_collection_permissions
// needs Android 142, MDN BCD). Since 1.1 (A-3, D-2) src/manifest.json declares it itself, so the
// android target equals the Firefox package; it stays as the base of android-test.
export const ANDROID_MIN_VERSION = "142.0";
export function androidManifest(m) {
  const out = structuredClone(m);
  out.browser_specific_settings = { ...out.browser_specific_settings, gecko_android: { strict_min_version: ANDROID_MIN_VERSION } };
  return out;
}
// Android device test (1.1-B3): its own add-on ID and name, so a signed test build lives in its
// own storage and can never read or overwrite the production CTA vault (same browser or Sync).
export const ANDROID_TEST_ID = "{51e386f1-3428-4a4a-9485-4ce1605e9c78}";
// AMO accepts each version of an add-on once; the test ID holds 1.0.0 (288e340), 1.0.0.2 (304bb74),
// 1.0.0.3 (c55ac2a), 1.0.0.4 (f4d82f4) and 1.0.0.5 (7777dcd); 1.1.0.6 (ef60785) and 1.1.0.7 (1c4fb04) are the S3 biometric tests; 1.1.0.8 is the 1.2.0 RC1 test (4ca1fd7 + c200909); 1.2.0.9 is the #152 Show/Hide device test (PR #153).
// Each signed device-test build raises this fourth part; the production version (src/) is untouched.
export const ANDROID_TEST_BUILD = 9;
export function androidTestManifest(m) {
  const out = androidManifest(m);
  if (!/^\d+(\.\d+){0,2}$/.test(m.version)) throw new Error(`android-test: source version ${m.version} has no room for the test build number`);
  out.version = `${m.version}.${ANDROID_TEST_BUILD}`;
  out.browser_specific_settings.gecko = { ...out.browser_specific_settings.gecko, id: ANDROID_TEST_ID };
  out.name = "Compact TOTP Authenticator (Android-Test)";
  if (out.action) out.action.default_title = out.name;
  return out;
}
function buildAndroidTest() {
  const dir = join(OUT, "android-test");
  rmSync(dir, { recursive: true, force: true });
  cpSync(SRC, dir, { recursive: true });
  const m = JSON.parse(readFileSync(join(SRC, "manifest.json"), "utf8"));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(androidTestManifest(m), null, 2) + "\n");
  return dir;
}
function buildAndroid() {
  const dir = join(OUT, "android");
  rmSync(dir, { recursive: true, force: true });
  cpSync(SRC, dir, { recursive: true });
  const m = JSON.parse(readFileSync(join(SRC, "manifest.json"), "utf8"));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(androidManifest(m), null, 2) + "\n");
  return dir;
}

function buildChromium() {
  const dir = join(OUT, "chromium");
  rmSync(dir, { recursive: true, force: true });
  cpSync(SRC, dir, { recursive: true, filter: (p) => !relative(SRC, p).replace(/\\/g, "/").startsWith("icons/") || relative(SRC, p) === "icons" });
  for (const f of files(join(CHROMIUM, "platform"))) copyFileSync(f, join(dir, "platform", relative(join(CHROMIUM, "platform"), f)));
  mkdirSync(join(dir, "icons"), { recursive: true });
  for (const f of files(join(CHROMIUM, "icons"))) copyFileSync(f, join(dir, "icons", relative(join(CHROMIUM, "icons"), f)));
  const m = JSON.parse(readFileSync(join(SRC, "manifest.json"), "utf8"));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(chromiumManifest(m), null, 2) + "\n");
  return dir;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(OUT, { recursive: true });
  for (const [t, fn] of [["firefox", buildFirefox], ["chromium", buildChromium], ["android", buildAndroid], ["android-test", buildAndroidTest]]) {
    if (which !== "all" && which !== t) continue;
    const dir = fn();
    console.log(`${t}: ${sums(dir)} files → ${relative(root, dir)}`);
    if (argv.includes("--zip")) {
      const zipPath = join(OUT, `${t}.zip`);
      writeFileSync(zipPath, zipDir(dir));
      console.log(`${t}: ${relative(root, zipPath)} sha256 ${createHash("sha256").update(readFileSync(zipPath)).digest("hex")}`);
    }
  }
}
