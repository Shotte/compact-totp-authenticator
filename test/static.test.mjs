// Static gates over the shipped extension source (src/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = new URL("../src/", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : [p];
});
const ALL = files(SRC);
const code = ALL.filter((f) => /\.(js|html)$/.test(f)).map((f) => [relative(SRC, f).replace(/\\/g, "/"), readFileSync(f, "utf8")]);
// JS without line comments, for checks that must only see executable code.
const stripped = code.map(([f, src]) => [f, f.endsWith(".js") ? src.replace(/^\s*\/\/.*$/gm, "") : src]);
const json = (p) => JSON.parse(readFileSync(join(SRC, p), "utf8"));

test("manifest: MV3, approved ID, minimal permissions, no remote surface", () => {
  const m = json("manifest.json");
  assert.equal(m.manifest_version, 3);
  assert.equal(m.browser_specific_settings.gecko.id, "{f587432b-b553-483e-b08d-4feac6378113}");
  assert.deepEqual(m.browser_specific_settings.gecko.data_collection_permissions, { required: ["none"], optional: ["authenticationInfo"] }, "#24: optional, requested with the shared vault");
  assert.deepEqual(m.browser_specific_settings.gecko_android, { strict_min_version: "142.0" }, "1.1 (D-2): desktop and Android; data_collection_permissions needs Android 142");
  assert.equal(m.browser_specific_settings.gecko.strict_min_version, "140.0");
  assert.deepEqual([...m.permissions].sort(), ["activeTab", "alarms", "storage"]);
  assert.deepEqual(m.optional_permissions, ["idle"], "C3.4: only the optional idle lock");
  // 1.2 (S2 §7, owner decision 2026-12-03): the passkey RP ID, requested only on enrolment.
  assert.deepEqual(m.optional_host_permissions, ["https://compact-totp-auth.github.io/*", "https://*/*"], "the RP ID; #24: the one server of the shared vault, requested by its host name");
  for (const k of ["host_permissions", "content_scripts", "web_accessible_resources",
    "externally_connectable", "content_security_policy", "update_url"]) {
    assert.equal(k in m, false, k);
  }
});

test("no logging, no dynamic code, no HTML injection, no remote URLs", () => {
  for (const [f, src] of stripped) {
    // The pinned ZXing bundle logs only in classes CTA does not use (video reader, MultiFormatReader,
    // RSS reader, encoder); QRCodeReader does not log. Hash-pinned and audited (THIRD-PARTY.md).
    if (f !== "vendor/zxing/zxing.min.js") assert.doesNotMatch(src, /\bconsole\./, `${f}: console`);
    assert.doesNotMatch(src, /\beval\(|new Function\(|innerHTML|outerHTML|insertAdjacentHTML|document\.write/, `${f}: dynamic code/HTML`);
    // #24: the one network entry is the fetch() the background hands to lib/webdav.js.
    if (f === "background.js") assert.equal(src.match(/\bfetch\(/g).length, 1, "background.js: one fetch");
    else assert.doesNotMatch(src, /\bfetch\(/, `${f}: network`);
    assert.doesNotMatch(src, /XMLHttpRequest|WebSocket|sendBeacon/, `${f}: network`);
    const urls = (src.match(/https?:\/\/[^\s"'`<>)]+/g) ?? [])
      .filter((u) => u !== "http://www.w3.org/2000/svg" && !u.startsWith("https://${") && !(u === "https://*/*" && ["background.js", "options/sync.js"].includes(f)));
    assert.deepEqual(urls, [], `${f}: remote URL`);
    assert.doesNotMatch(src, /<script(?![^>]*\bsrc=)[^>]*>/, `${f}: inline script`);
  }
});

test("only the background (through the platform adapter) uses storage.session (pages would receive the key)", () => {
  const users = stripped.filter(([, src]) => /browser\.storage\.session/.test(src)).map(([f]) => f).sort();
  assert.deepEqual(users, ["background.js", "platform/index.js"]);
  const importers = stripped.filter(([, src]) => /platform\/index\.js/.test(src)).map(([f]) => f);
  assert.deepEqual(importers, ["background.js"], "only the background imports the platform adapter");
  // Shared code stays browser-neutral: no lib/ module depends on a platform adapter (1.1-B2).
  for (const [f, src] of stripped.filter(([f]) => f.startsWith("lib/"))) assert.doesNotMatch(src, /platform\//, f);
  const pages = code.filter(([f]) => /^(popup|options)\//.test(f));
  for (const [f, src] of pages) assert.doesNotMatch(src, /service\.js|crypto\.js|fixtures\.js|totp\.js|vault\.js|export\.js|kdf\.js|platform\//, f);
});

test("release gate: the development-only demo unlock cannot ship in a 1.x release", () => {
  const major = Number(json("manifest.json").version.split(".")[0]);
  const users = stripped.filter(([, src]) => /devUnlock|unlockDemo/.test(src)).map(([f]) => f);
  if (major >= 1) assert.deepEqual(users, [], "remove devUnlock (Phase C master password) before 1.0.0");
  else assert.ok(major === 0, "pre-release versions only");
});

test("release gate: 0.x shows the development notice (with the export-only recovery warning) on the options page in every state", () => {
  const major = Number(json("manifest.json").version.split(".")[0]);
  const html = code.find(([f]) => f === "options/options.html")[1];
  const notice = html.match(/<p id="devNotice"[^>]*>/)?.[0];
  if (major >= 1) { // removed by the 1.0 release decision, with its strings
    assert.equal(notice, undefined, "1.x: no devNotice");
    for (const l of ["en", "de"]) assert.equal("devNotice" in json(`_locales/${l}/messages.json`), false, `${l}: devNotice string removed`);
    return;
  }
  assert.ok(notice && !/\bhidden\b/.test(notice), "devNotice present and not hidden");
  assert.ok(html.indexOf(notice) < html.indexOf("<section"), "devNotice sits outside the state sections");
  assert.doesNotMatch(readFileSync(join(SRC, "options/options.js"), "utf8"), /devNotice/, "options.js never toggles it");
  assert.match(json("_locales/en/messages.json").devNotice.message, /not for production use.*only be restored from an export/);
});

test("locales: identical keys, every referenced key exists", () => {
  const en = json("_locales/en/messages.json");
  // Every locale directory, so new languages (ROADMAP R1.7) are checked without a test change.
  const locales = readdirSync(join(SRC, "_locales")).filter((l) => l !== "en");
  assert.ok(locales.includes("de"), "German stays (DOK-002)");
  for (const l of locales) {
    const m = json(`_locales/${l}/messages.json`);
    assert.deepEqual(Object.keys(m).sort(), Object.keys(en).sort(), `${l}: same keys as en`);
    for (const [k, v] of Object.entries(m)) {
      assert.ok(v.message.trim(), `${l}: ${k} not empty`);
      assert.equal((v.message.match(/\$[A-Z]+\$/g) ?? []).sort().join(), (en[k].message.match(/\$[A-Z]+\$/g) ?? []).sort().join(), `${l}: placeholders ${k}`);
      assert.deepEqual(Object.keys(v.placeholders ?? {}).sort(), Object.keys(en[k].placeholders ?? {}).sort(), `${l}: placeholder definitions ${k}`);
    }
  }
  const used = new Set();
  for (const [, src] of stripped) {
    for (const m of src.matchAll(/data-i18n="([^"]+)"/g)) used.add(m[1]);
    for (const m of src.matchAll(/data-i18n-attr="([^"]+)"/g)) m[1].split(";").forEach((p) => used.add(p.split(":")[1]));
    for (const m of src.matchAll(/\bt\("([A-Za-z0-9_]+)"/g)) used.add(m[1]);
    for (const m of src.matchAll(/"(err[A-Z][A-Za-z]+|status[A-Z][A-Za-z]+)"/g)) used.add(m[1]);
  }
  used.add("extName").add("extDescription");
  for (const k of used) assert.ok(k in en, `missing locale key ${k}`);
});

// Localization rule (DEVELOPMENT.md): every key in en is referenced somewhere in the shipped code.
// Error reasons are built dynamically (errorText: reason_<code with - as _>), so a reason key
// counts as used when its code appears as a string literal.
test("locales: no unused keys", () => {
  const en = json("_locales/en/messages.json");
  const all = stripped.filter(([f]) => !f.startsWith("vendor/")).map(([, src]) => src).join("\n") + JSON.stringify(json("manifest.json"));
  const lit = (x) => all.includes(`"${x}"`) || all.includes(`'${x}'`);
  const used = (k) => k.startsWith("reason_") ? lit(k.slice(7).replace(/_/g, "-"))
    : k.startsWith("syncErr_") ? lit(`sync-${k.slice(8).replace(/_/g, "-")}`) : lit(k) || new RegExp(`[:;"]${k}[;"]`).test(all) || all.includes(`__MSG_${k}__`);
  const unused = Object.keys(en).filter((k) => !used(k));
  assert.deepEqual(unused, [], "unused locale keys (remove them or reference them)");
});

// Localization rule: no hardcoded user-facing text in the pages. Technical tokens (algorithm
// names, digits, example placeholders, arrows) are allowed.
test("locales: no hardcoded user-facing text in HTML or page scripts", () => {
  const ALLOWED = new Set(["SHA-1", "SHA-256", "SHA-512", "6", "7", "8", "example.com", "otpauth://totp/…", "↑", "↓", "Compact TOTP Authenticator"]);
  const offenders = [];
  const fixed = (lit) => /[A-Za-z]{3,}/.test(lit.replace(/\$\{[^}]*\}/g, "")); // only the literal parts of a template count
  for (const [f, src] of code.filter(([name]) => name.endsWith(".html"))) {
    const html = src.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|svg|template)\b[\s\S]*?<\/(script|style|svg|template)>/g, "");
    for (const m of html.matchAll(/>([^<>]+)</g)) {
      const text = m[1].trim();
      if (text && /[A-Za-zÄÖÜäöüß]/.test(text) && !ALLOWED.has(text)) offenders.push(`${f}: text "${text.slice(0, 40)}"`);
    }
    for (const m of html.matchAll(/\s(title|aria-label|placeholder|alt)="([^"]*)"/g)) {
      if (/[A-Za-z]/.test(m[2]) && !ALLOWED.has(m[2])) offenders.push(`${f}: ${m[1]}="${m[2].slice(0, 40)}"`);
    }
  }
  for (const [f, src] of stripped.filter(([name]) => /^(popup|options|scan)\/.*\.js$/.test(name))) {
    for (const m of src.matchAll(/\.(textContent|title|placeholder)\s*=\s*(["'`])([^"'`]*[A-Za-z]{3,}[^"'`]*)\2/g)) if (fixed(m[3])) offenders.push(`${f}: .${m[1]} = "${m[3].slice(0, 40)}"`);
    for (const m of src.matchAll(/setAttribute\("(aria-label|title|placeholder|alt)",\s*(["'`])([^"'`]*[A-Za-z]{3,}[^"'`]*)\2/g)) if (fixed(m[3])) offenders.push(`${f}: ${m[1]} "${m[3].slice(0, 40)}"`);
  }
  assert.deepEqual(offenders, [], "hardcoded user-facing text (use data-i18n / t())");
});

test("licensing: the package ships the root MIT LICENSE unchanged", () => {
  const root = readFileSync(join(SRC, "..", "LICENSE"), "utf8");
  assert.equal(readFileSync(join(SRC, "LICENSE"), "utf8"), root, "src/LICENSE must equal the root LICENSE");
  assert.match(root, /^MIT License/);
  assert.match(root, /Copyright \(c\) 2017 Rayquaza01/, "original project's notice preserved");
  assert.equal(JSON.parse(readFileSync(join(SRC, "..", "package.json"), "utf8")).license, "MIT");
});

test("icons: transparent shield, theme variants for the toolbar, neutral icon for about:addons and AMO", async () => {
  const { contrast, UI_CONTRAST } = await import("../src/lib/appearance.js");
  const m = json("manifest.json");
  const svg = (p) => readFileSync(join(SRC, p), "utf8");
  const colours = (p) => [...new Set(svg(p).match(/#[0-9a-f]{6}/gi))];
  // MDN: "light" is the icon for dark themes, "dark" the one for light themes.
  assert.deepEqual(m.action.theme_icons, [16, 32].map((size) => ({ light: "icons/shield-light.svg", dark: "icons/shield-dark.svg", size })));
  assert.equal(m.action.default_icon, "icons/shield-dark.svg");
  assert.deepEqual(m.icons, { 48: "icons/icon.svg", 96: "icons/icon.svg" });
  const LIGHT_BAR = "#f9f9fb", DARK_BAR = "#2b2a33"; // Firefox default toolbar backgrounds
  // Firefox 161 shows the "dark" variant also in the dark extensions panel (#171519), so the
  // glyph for light themes is a mid-grey that reads on both.
  const DARK_PANEL = "#171519";
  for (const [file, bg] of [["icons/shield-dark.svg", LIGHT_BAR], ["icons/shield-dark.svg", DARK_PANEL], ["icons/shield-light.svg", DARK_BAR]]) {
    assert.doesNotMatch(svg(file), /<rect/, `${file}: transparent, no tile`);
    const [c, ...rest] = colours(file);
    assert.equal(rest.length, 0, `${file}: monochrome`);
    assert.ok(contrast(c, bg) >= UI_CONTRAST, `${file}: ${c} on ${bg}`);
  }
  const [n, ...rest] = colours("icons/icon.svg");
  assert.equal(rest.length, 0, "icon.svg: one neutral colour");
  for (const bg of ["#ffffff", LIGHT_BAR, DARK_BAR, "#1c1b22"]) assert.ok(contrast(n, bg) >= UI_CONTRAST, `icon.svg: ${n} on ${bg}`);
});

test("popup settings button: gear icon, keeps its label, tooltip and button semantics", () => {
  const html = readFileSync(join(SRC, "popup/popup.html"), "utf8");
  const btn = html.match(/<button id="settings"[^>]*>([\s\S]*?)<\/button>/);
  assert.ok(btn, "settings button");
  assert.match(btn[0], /class="icon-btn" type="button" data-i18n-attr="title:settings;aria-label:settings"/);
  assert.match(btn[1], /aria-hidden="true"/);
  assert.match(btn[1], /fill-rule="evenodd"/, "gear with a hole");
  assert.equal((btn[1].match(/L/g) ?? []).length, 23, "six teeth: 24 outline points");
});

test("website field: visible hint on site highlighting, linked to the input, in every locale (Chrome Web Store Limited Use)", () => {
  const html = readFileSync(join(SRC, "options/options.html"), "utf8");
  assert.match(html, /<input name="url"[^>]*aria-describedby="urlHint"/);
  assert.match(html, /<small id="urlHint" class="note" data-i18n="fieldUrlHint"><\/small>/);
  assert.doesNotMatch(html.match(/<small id="urlHint"[^>]*>/)[0], /hidden/, "always visible");
  for (const l of readdirSync(join(SRC, "_locales"))) {
    const m = JSON.parse(readFileSync(join(SRC, "_locales", l, "messages.json"), "utf8")).fieldUrlHint?.message ?? "";
    assert.ok(m.length > 20 && m.length <= 100, `${l}: fieldUrlHint present and short`);
  }
});

// #193: a server's permission is requested in one place, the agreeing button of CTA's own dialog.
test("only the consent dialog asks for a server; in doubt nothing is sent", () => {
  const read = (f) => readFileSync(join(SRC, f), "utf8"), page = read("options/sync.js");
  assert.equal(page.match(/browser\.permissions\.request\(/g).length, 1);
  const click = page.slice(page.indexOf('$("syncConsentAgree").onclick'), page.indexOf("dialog.showModal()"));
  assert.match(click, /browser\.permissions\.request\(access\)/);
  assert.doesNotMatch(click.slice(0, click.indexOf("browser.permissions.request(")), /await/); // else the user's click is over
  for (const f of ["background.js", "popup/popup.js", "lib/sync.js", "lib/webdav.js"]) assert.doesNotMatch(read(f), /browser\.permissions\.request\(/, f);
  const check = read("background.js");
  assert.match(check, /if \(has !== true\) return false;/);
  assert.match(check, /if \(!sync_regranted\.some\(\(o\) => covers\(o, url\)\)\) return false;\s+await browser\.storage\.local\.remove\("sync_withdrawn"\)/); // another server's access does not end a pause
});
