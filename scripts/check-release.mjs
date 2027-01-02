// Release package audit (Phase D1). Checks an extension source directory (default: src/, or
// the output of scripts/release-source.mjs) before building or signing. No network, no
// dependencies. Exit code 1 on any failure; every check is printed.
// Usage: node scripts/check-release.mjs [dir] [--target firefox|chromium]
// --target chromium (1.1-B2): the Chromium package from scripts/build-targets.mjs. Firefox-only
// checks (gecko ID, data_collection_permissions, SVG icons) are replaced by Chromium ones; the
// permission, file, license and content checks are the same for both targets.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, resolve, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const ti = args.indexOf("--target");
const target = ti >= 0 ? args[ti + 1] : "firefox";
if (!["firefox", "chromium"].includes(target)) { console.error(`unknown target ${target}`); process.exit(1); }
// --unlisted-candidate: an AMO-unlisted Firefox release candidate (1.2.0.90). Only this mode
// accepts a fourth version component; the default audit stays major.minor.patch.
const candidate = args.includes("--unlisted-candidate");
if (candidate && target !== "firefox") { console.error("--unlisted-candidate is for the Firefox target only"); process.exit(1); }
const dir = resolve(args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--target") ?? join(root, "src"));
export const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log(`${ok ? "OK  " : "FAIL"}  ${name}${detail ? ` – ${detail}` : ""}`); };

const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p); else files.push(relative(dir, p).replace(/\\/g, "/"));
  }
})(dir);
const text = (f) => readFileSync(join(dir, f), "utf8");
const m = JSON.parse(text("manifest.json"));
const g = m.browser_specific_settings?.gecko ?? {};

// Manifest
check("manifest_version 3", m.manifest_version === 3);
if (candidate) check("unlisted candidate: numeric major.minor.patch.build", /^\d+\.\d+\.\d+\.\d+$/.test(m.version), m.version);
else check("version is numeric major.minor.patch", /^\d+\.\d+\.\d+$/.test(m.version), m.version);
if (target === "firefox") {
  check("extension ID unchanged", g.id === EXT_ID, g.id);
  check("strict_min_version 140.0 (data_collection_permissions needs 140)", g.strict_min_version === "140.0", g.strict_min_version);
  check("Android: gecko_android strict_min_version 142.0 (data_collection_permissions needs Android 142)", JSON.stringify(m.browser_specific_settings?.gecko_android) === JSON.stringify({ strict_min_version: "142.0" }), JSON.stringify(m.browser_specific_settings?.gecko_android));
  check("data_collection_permissions: required none, optional authenticationInfo (#24)", JSON.stringify(g.data_collection_permissions) === JSON.stringify({ required: ["none"], optional: ["authenticationInfo"] }));
} else {
  const srcManifest = JSON.parse(readFileSync(join(root, "src/manifest.json"), "utf8"));
  check("chromium: same version as src/manifest.json", m.version === srcManifest.version, `${m.version} / ${srcManifest.version}`);
  check("chromium: minimum_chrome_version 148 (browser.* namespace)", m.minimum_chrome_version === "148", m.minimum_chrome_version);
  check("chromium: no browser_specific_settings", !("browser_specific_settings" in m));
  check("chromium: background is a module service worker", JSON.stringify(m.background) === JSON.stringify({ service_worker: "background.js", type: "module" }), JSON.stringify(m.background));
  check("chromium: no update_url (store-managed updates)", !("update_url" in m));
  const icons = [...Object.values(m.icons ?? {}), ...Object.values(m.action?.default_icon ?? {})];
  check("chromium: every icon is an existing PNG", icons.length > 0 && icons.every((p) => p.endsWith(".png") && files.includes(p)), icons.join(", "));
  check("chromium: no Firefox-only action keys", !("theme_icons" in (m.action ?? {})) && !("default_area" in (m.action ?? {})));
}
check("permissions exactly storage, alarms, activeTab", JSON.stringify(m.permissions) === JSON.stringify(["storage", "alarms", "activeTab"]), JSON.stringify(m.permissions));
check("optional_permissions exactly idle", JSON.stringify(m.optional_permissions ?? []) === JSON.stringify(["idle"]));
// 1.2: the passkey RP ID only (S2 §7); the Chromium package has only the shared vault's server (#193).
const expectedHosts = m.browser_specific_settings ? ["https://compact-totp-auth.github.io/*", "https://*/*"] : ["https://*/*"];
check("optional_host_permissions exactly the passkey RP ID and the shared vault's server (Firefox) / the server only (Chromium)",
  JSON.stringify(m.optional_host_permissions ?? []) === JSON.stringify(expectedHosts), JSON.stringify(m.optional_host_permissions ?? []));
for (const k of ["host_permissions", "content_scripts", "web_accessible_resources", "externally_connectable", "content_security_policy"]) {
  check(`no ${k}`, !(k in m));
}
check("update_url absent or HTTPS", g.update_url === undefined || /^https:\/\//.test(g.update_url), g.update_url ?? "absent");
// Only the 0.9.x signed-update test builds carry an update_url (127.0.0.1). 1.x is AMO Listed
// with Mozilla-managed updates (distribution decision, RELEASE.md §4), so it must have none.
const major = Number(m.version.split(".")[0]);
if (major >= 1) check("1.x: no update_url (AMO Listed, Mozilla-managed updates)", g.update_url === undefined, g.update_url ?? "absent");
check("localized name and description", m.name === "__MSG_extName__" && m.description === "__MSG_extDescription__");

// Files (Chromium does not accept SVG icons; its package carries PNGs instead)
const allowed = new Set([".js", ".html", ".css", ".json", target === "firefox" ? ".svg" : ".png"]);
// Vendored third-party files: exactly these, byte for byte (docs/THIRD-PARTY.md); both targets.
const VENDOR = {
  "vendor/zxing/zxing.min.js": "3ede94153fb0c5b67a12d7adff6decd827c2b22714fdc6faecf27a8f20937ea6",
  "vendor/zxing/LICENSE": "849b3ff4527ff587eecc78736b5685bbba7a44b071f3b944da914e832292f6c0",
  "vendor/zxing/LICENSE-ts-custom-error": "659b010fe62ce794cf25e1e36c2d739db17ea10a159f9a46ba2293e1f26d31c7",
};
const vendorFiles = files.filter((f) => f.startsWith("vendor/"));
const sha256 = (f) => createHash("sha256").update(readFileSync(join(dir, f))).digest("hex");
const vendorBad = vendorFiles.filter((f) => VENDOR[f] !== sha256(f));
check("vendored files are exactly the pinned third-party files", vendorBad.length === 0, vendorBad.join(", "));
const odd = files.filter((f) => f !== "LICENSE" && !(f in VENDOR) && !allowed.has(extname(f)));
check(`only extension files (js, html, css, json, ${target === "firefox" ? "svg" : "png"}, LICENSE)`, odd.length === 0, odd.join(", "));
const devPaths = files.filter((f) => /(^|\/)(test|tests|fixtures|spikes|helpers|node_modules)\/|\.test\.|\.map$|(^|\/)\./.test(f));
check("no test, fixture, source-map or hidden files", devPaths.length === 0, devPaths.join(", "));
check("LICENSE identical to the repository MIT license", files.includes("LICENSE") && text("LICENSE") === readFileSync(join(root, "LICENSE"), "utf8"));
check("MIT license with both copyright notices", /MIT License/.test(text("LICENSE")) && /Rayquaza01/.test(text("LICENSE")));

// Content
const code = files.filter((f) => /\.(js|html|css|json)$/.test(f)).map((f) => [f, text(f)]);
const hits = (re) => code.filter(([, s]) => re.test(s)).map(([f]) => f);
// The pinned ZXing bundle logs only in classes CTA does not use (video reader, MultiFormatReader,
// RSS reader, encoder); it is checked by hash and audited (THIRD-PARTY.md), so "no console"
// applies to CTA's own code only. Every other
// content check, "no debugger" included, applies to the vendored files as well.
const ownHits = (re) => code.filter(([f, s]) => !(f in VENDOR) && re.test(s)).map(([f]) => f);
check("no console or debugger statements", ownHits(/\bconsole\./).length === 0 && hits(/\bdebugger\b/).length === 0, [...ownHits(/\bconsole\./), ...hits(/\bdebugger\b/)].join(", "));
check("no eval or new Function", hits(/\beval\(|new Function\(/).length === 0);
// Remote loading or network calls (a URL used only for hostname matching is not one).
const REMOTE = /(src|href)\s*=\s*["']https?:|url\(\s*["']?https?:|import\s[^;]*from\s*["']https?:|import\(\s*["']https?:|\bfetch\(|XMLHttpRequest|new WebSocket\(|sendBeacon\(/;
// #24: the one network entry is the fetch() that background.js hands to lib/webdav.js.
const remote = code.filter(([f, s]) => REMOTE.test(f === "background.js" ? s.replace("fetch: (...a) => fetch(...a)", "") : s)).map(([f]) => f);
check("no remote resources; the only network call is the shared vault's transport", remote.length === 0, remote.join(", "));
check("no synthetic test markers", hits(/CTA-SYNTHETIC|fixture-\d|correct horse battery/i).length === 0, hits(/CTA-SYNTHETIC|fixture-\d|correct horse battery/i).join(", "));
const b32 = code.flatMap(([f, s]) => (s.match(/\b[A-Z2-7]{16,}={0,6}\b/g) ?? []).filter((x) => x !== "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567").map((x) => `${f}:${x.slice(0, 6)}…`));
check("no Base32 secret-like strings (16+ chars)", b32.length === 0, b32.join(", "));
check("no keys, certificates or credentials", hits(/BEGIN [A-Z ]*PRIVATE KEY|BEGIN CERTIFICATE|WEB_EXT_API_(KEY|SECRET)\s*[=:]\s*\S|jwt[_-]?secret/i).length === 0);
check("no development unlock", hits(/devUnlock|unlockDemo/).length === 0);

// Release gate: the 0.x development notice
const notice = /id="devNotice"/.test(text("options/options.html"));
if (major === 0) check("0.x: development notice shown on the options page", notice);
else check("1.x: development notice removed by an explicit release decision", !notice, notice ? "still present: remove it only with the 1.0 release decision (RELEASE.md §5)" : "");

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks OK (${relative(root, dir) || "."}, version ${m.version})`);
process.exitCode = failed ? 1 : 0;
