// Per-target builds (1.1-B1): Firefox = src/ unchanged, Chromium = derived manifest, PNG icons,
// Chromium session adapter. Reproducible.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, statSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = (d) => readdirSync(d).sort().flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : [p]; });
const hashes = (d) => Object.fromEntries(files(d).map((p) => [relative(d, p).replace(/\\/g, "/"), createHash("sha256").update(readFileSync(p)).digest("hex")]));
const build = (out) => {
  const r = spawnSync(process.execPath, [join(root, "scripts/build-targets.mjs"), "all", "--out", out], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
};
const png = (p) => { const b = readFileSync(p); assert.equal(b.toString("latin1", 1, 4), "PNG"); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test("build: Firefox is src/ byte for byte; Chromium is derived; two runs are identical", () => {
  const a = mkdtempSync(join(tmpdir(), "cta-build-a-")), b = mkdtempSync(join(tmpdir(), "cta-build-b-"));
  try {
    build(a); build(b);
    for (const t of ["firefox", "chromium"]) {
      assert.deepEqual(hashes(join(a, t)), hashes(join(b, t)), `${t} reproducible`);
      assert.equal(readFileSync(join(a, `${t}.SHA256SUMS`), "utf8"), readFileSync(join(b, `${t}.SHA256SUMS`), "utf8"));
    }
    assert.deepEqual(hashes(join(a, "firefox")), hashes(join(root, "src")), "Firefox package = src/");

    const c = join(a, "chromium");
    const src = JSON.parse(readFileSync(join(root, "src/manifest.json"), "utf8"));
    const m = JSON.parse(readFileSync(join(c, "manifest.json"), "utf8"));
    assert.equal("browser_specific_settings" in m, false);
    assert.deepEqual(m.optional_host_permissions, ["https://*/*"], "#193: the shared vault's server; no passkey host permission until D-B9");
    assert.equal(m.minimum_chrome_version, "148");
    assert.deepEqual(m.background, { service_worker: "background.js", type: "module" });
    for (const k of ["name", "version", "permissions", "optional_permissions", "options_ui", "commands", "default_locale", "manifest_version"]) {
      assert.deepEqual(m[k], src[k], `unchanged: ${k}`);
    }
    assert.equal(m.action.default_popup, src.action.default_popup);
    assert.equal("theme_icons" in m.action, false);
    assert.equal("default_area" in m.action, false);
    for (const [size, p] of [...Object.entries(m.icons), ...Object.entries(m.action.default_icon)]) {
      assert.match(p, /\.png$/);
      assert.deepEqual(png(join(c, p)), [Number(size), Number(size)], p);
    }
    assert.deepEqual(files(c).filter((p) => p.endsWith(".svg")), [], "no SVG in the Chromium package");
    assert.match(readFileSync(join(c, "platform/index.js"), "utf8"), /createSessionStore/);
    assert.ok(readFileSync(join(c, "platform/session-store.js")));
    // Shared code is the same in both packages; only platform/, icons/ and the manifest differ.
    const ff = hashes(join(a, "firefox")), cr = hashes(c);
    for (const [f, h] of Object.entries(ff)) {
      if (f === "manifest.json" || f.startsWith("icons/") || f.startsWith("platform/")) continue;
      assert.equal(cr[f], h, `shared file identical: ${f}`);
    }
  } finally { rmSync(a, { recursive: true, force: true }); rmSync(b, { recursive: true, force: true }); }
});

test("no chrome.* namespace in shared or platform code (browser.* from Chrome 148)", () => {
  for (const dir of ["src", "platforms"]) {
    for (const p of files(join(root, dir)).filter((f) => f.endsWith(".js"))) {
      assert.doesNotMatch(readFileSync(p, "utf8").replace(/^\s*\/\/.*$/gm, ""), /\bchrome\./, relative(root, p));
    }
  }
});

test("android-test target: own add-on ID and name, gecko_android, otherwise the Firefox package", async () => {
  const { androidTestManifest, ANDROID_TEST_ID, ANDROID_MIN_VERSION, ANDROID_TEST_BUILD } = await import("../scripts/build-targets.mjs");
  const src = JSON.parse(readFileSync(join(root, "src/manifest.json"), "utf8"));
  const m = androidTestManifest(src);
  assert.equal(m.browser_specific_settings.gecko.id, ANDROID_TEST_ID);
  assert.notEqual(ANDROID_TEST_ID, src.browser_specific_settings.gecko.id, "never the production ID");
  assert.equal(m.browser_specific_settings.gecko_android.strict_min_version, ANDROID_MIN_VERSION);
  assert.match(m.name, /Android-Test/);
  assert.equal(m.version, `${src.version}.${ANDROID_TEST_BUILD}`, "distinct test version");
  assert.ok(ANDROID_TEST_BUILD >= 9, "1.0.0, 1.0.0.2 to 1.0.0.5, 1.1.0.6, 1.1.0.7 and 1.1.0.8 are already signed for the test ID");
  assert.equal(src.version, "1.3.0", "production version unchanged");
  assert.deepEqual(m.permissions, src.permissions, "no extra permissions");
  assert.equal(src.browser_specific_settings.gecko.id, "{f587432b-b553-483e-b08d-4feac6378113}", "src/ unchanged");
});

test("chromium package audit: the build passes; Firefox-only or unsafe changes fail", async () => {
  const { cpSync, writeFileSync } = await import("node:fs");
  const out = mkdtempSync(join(tmpdir(), "cta-audit-"));
  try {
    build(out);
    const audit = (d) => spawnSync(process.execPath, [join(root, "scripts/check-release.mjs"), d, "--target", "chromium"], { encoding: "utf8" });
    const ok = audit(join(out, "chromium"));
    assert.equal(ok.status, 0, ok.stdout);
    const cases = [
      ["SVG file", (d) => writeFileSync(join(d, "icons/x.svg"), "<svg/>"), /FAIL\s+only extension files/],
      ["gecko settings", (d) => edit(d, (m) => { m.browser_specific_settings = { gecko: {} }; }), /FAIL\s+chromium: no browser_specific_settings/],
      ["extra permission", (d) => edit(d, (m) => { m.permissions.push("tabs"); }), /FAIL\s+permissions exactly/],
      ["update_url", (d) => edit(d, (m) => { m.update_url = "https://example.org/u.xml"; }), /FAIL\s+chromium: no update_url/],
      ["old Chrome", (d) => edit(d, (m) => { m.minimum_chrome_version = "120"; }), /FAIL\s+chromium: minimum_chrome_version/],
      ["event page", (d) => edit(d, (m) => { m.background = { scripts: ["background.js"] }; }), /FAIL\s+chromium: background/],
    ];
    function edit(d, fn) { const p = join(d, "manifest.json"); const m = JSON.parse(readFileSync(p, "utf8")); fn(m); writeFileSync(p, JSON.stringify(m)); }
    for (const [label, mutate, expected] of cases) {
      const d = join(out, `case-${label.replace(/\W+/g, "-")}`);
      cpSync(join(out, "chromium"), d, { recursive: true });
      mutate(d);
      const r = audit(d);
      assert.equal(r.status, 1, `${label}: ${r.stdout}`);
      assert.match(r.stdout, expected, label);
    }
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test("reproducible ZIP: valid entries, identical bytes over two builds", () => {
  const zips = [];
  let entries = 0;
  for (const n of ["a", "b"]) {
    const out = mkdtempSync(join(tmpdir(), `cta-zip-${n}-`));
    const r = spawnSync(process.execPath, [join(root, "scripts/build-targets.mjs"), "chromium", "--out", out, "--zip"], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    zips.push(readFileSync(join(out, "chromium.zip")));
    entries = files(join(out, "chromium")).length;
    rmSync(out, { recursive: true, force: true });
  }
  assert.ok(zips[0].equals(zips[1]), "same bytes");
  assert.equal(zips[0].readUInt32LE(0), 0x04034b50, "local file header");
  const end = zips[0].subarray(zips[0].length - 22);
  assert.equal(end.readUInt32LE(0), 0x06054b50, "end of central directory");
  assert.equal(end.readUInt16LE(10), entries, "one entry per package file");
});
