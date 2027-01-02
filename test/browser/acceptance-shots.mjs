// Acceptance and store screenshots in real Firefox, synthetic data only (docs/SCREENSHOTS-1.3.0.md).
//   node test/browser/acceptance-shots.mjs --lang=de|en --out=<dir> [--src=<built or source extension>] [--native]
// Full-page images of every Settings tab, the popup and both kinds of conflict, plus 1280 x 800 images for
// the stores. --native (visible run, Windows): also the real toolbar popup, captured from the screen.
// The second device is the same background code in this process. The server is this process too, under the
// reserved name cloud.example.org, so no real address can appear. Retake after a UI change.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { httpsServer } from "../helpers/https-server.mjs";
import { fakeWebdav } from "../helpers/fake-webdav.mjs";
import { fakeAlarms, fakeArea } from "../helpers/fakes.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";
import { createService } from "../../src/lib/service.js";
import { createWebdav } from "../../src/lib/webdav.js";
import { MAX_SHARED_LENGTH } from "../../src/lib/shared-file.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const opt = (name, dflt) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? dflt;
const LANG = opt("lang", "en"), OUT = resolve(opt("out")), SRC = resolve(opt("src", join(ROOT, "src"))), NATIVE = process.argv.includes("--native");
const FIREFOX = process.env.FIREFOX_BIN ?? "C:/Program Files/Mozilla Firefox/firefox.exe";
const HOST = "cloud.example.org", USER = "demo", APP = "synthetic-app-password", PW = "Synthetic-Screenshot-Master-2026", OTHER = "Synthetic-Second-Device-2026", SHARED = "Synthetic-Shared-Vault-2026";
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}", UUID = "6f1c2a7e-0b5d-4c3e-9a8f-1d2e3f4a5b6d", BASE = `moz-extension://${UUID}/`;
const TABS = ["entries", "vault", "general", "security", "appearance", "scanner"];
const NAMES = {
  en: ["Mail", "Bank", "Cloud Storage Plus", "City Services Portal", "Code Hosting", "Family Password Vault", "Photo Archive", "Tax Portal",
    "Online Shop North", "Music Streaming", "Chat", "Domain Registrar", "Office VPN", "University Student Portal", "Forum", "Server Administration"],
  de: ["Mail", "Bank", "Wolkenspeicher Plus", "Bürgerportal Musterstadt", "Code-Hosting", "Passwort-Tresor Familie", "Fotoarchiv", "Steuerportal",
    "Versandhändler Nord", "Musik-Streaming", "Chat", "Domain-Registrar", "VPN Büro", "Universität – Studierendenportal", "Forum", "Server-Administration"] }[LANG];
const EDITS = { en: { mine: "Cloud Storage (private)", theirs: "Cloud Storage (family)", late: "Forum (new address)" },
  de: { mine: "Wolkenspeicher (privat)", theirs: "Wolkenspeicher (Familie)", late: "Forum (neue Adresse)" } }[LANG];

for (const d of ["full", "store"]) mkdirSync(join(OUT, LANG, d), { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "cta-shots-"));
const images = [];
const keep = (file, bytes, shows) => {
  writeFileSync(join(OUT, LANG, file), bytes);
  images.push({ file: `${LANG}/${file}`, width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), sha256: createHash("sha256").update(bytes).digest("hex"), shows });
};

const fake = fakeWebdav({ user: USER, password: APP, now: Date.now });
let cut = false;
const server = await httpsServer(async (req, res) => {
  if (cut) { req.socket.destroy(); return; }
  let body = "";
  for await (const c of req) body += c;
  const r = fake.handle(req.method, `https://${req.headers.host}${req.url}`, req.headers, body);
  res.writeHead(r.status, r.headers).end(r.body);
}, { port: 443, host: HOST });
const ff = await launchFirefox({ firefox: FIREFOX, port: 9341, prefs: {
  "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }), "intl.locale.requested": LANG === "en" ? "en-US" : "de",
  "extensions.webextOptionalPermissionPrompts": false, "network.dns.localDomains": HOST, "layout.css.prefers-color-scheme.content-override": 1,
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false, "browser.startup.homepage_override.mstone": "ignore",
  "browser.zoom.siteSpecific": false, "browser.toolbars.bookmarks.visibility": "never",
  "ui.popup.disable_autohide": true } });
const { call } = ff;
try {
  const { capabilities } = await call("session.new", { capabilities: { alwaysMatch: { acceptInsecureCerts: true } } });
  await call("webExtension.install", { extensionData: { type: "path", path: SRC } });
  const ev = async (context, src) => {
    const r = await call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(async () => { ${src} })().then((v) => JSON.stringify(v ?? null))` });
    if (r.type === "exception") throw new Error(r.exceptionDetails.text);
    return JSON.parse(r.result.value);
  };
  const until = async (fn, what, ms = 40_000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) if (await Promise.resolve().then(fn).catch(() => false)) return; throw new Error(`timeout: ${what}`); };
  const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
  const chrome = (src) => ev(top, `const w = window; ${src}`);
  const newTab = async (path) => { const { context } = await call("browsingContext.create", { type: "tab" });
    if (path) await call("browsingContext.navigate", { context, url: BASE + path, wait: "complete" }); return context; };
  const go = async (context, path) => {
    await call("browsingContext.navigate", { context, url: "about:blank", wait: "complete" });
    await call("browsingContext.navigate", { context, url: BASE + path, wait: "complete" });
    await until(() => ev(context, `return document.body.dataset.state === "unlocked"`), path);
    await sleep(500);
  };
  // browsingContext.activate is refused for extension pages: select their tab by address.
  const front = (path) => chrome(`w.gBrowser.selectedTab = w.gBrowser.tabs.find((t) => t.linkedBrowser.currentURI.spec.startsWith(${JSON.stringify(BASE + path)})); await new Promise((r) => setTimeout(r, 200));`);
  const png = async (context, args = {}) => Buffer.from((await call("browsingContext.captureScreenshot", { context, ...args })).data, "base64");

  // Vault, second device, language.
  const opts = await newTab("options/options.html");
  const device = (send) => {
    const ok = async (cmd, args = {}) => { const r = await send({ cmd, ...args }); if (!r?.ok) throw new Error(`${cmd}: ${r?.error} ${r?.reason}`); return r.result; };
    return { ok, change: async (name, patch) => { const { accounts, revision } = await ok("listAccounts"), id = accounts.find((a) => a.name === name).id;
      return patch ? ok("updateAccount", { id, patch, revision }) : ok("deleteAccount", { id, revision }); } };
  };
  const mine = device((m) => ev(opts, `return browser.runtime.sendMessage(${JSON.stringify(m)})`));
  const svc = createService({ session: fakeArea(), local: fakeArea(), alarms: fakeAlarms(), now: Date.now, transport: createWebdav({ fetch: fake.fetch, maxLength: MAX_SHARED_LENGTH }) });
  const theirs = device((m) => svc.handle(m));
  await mine.ok("setup", { password: PW, confirm: PW });
  for (const [i, name] of NAMES.entries()) await mine.ok("addAccount", { account: { name, url: i === 2 ? "https://example.com" : "", secret: syntheticSecret(900 + i) }, revision: (await mine.ok("listAccounts")).revision });
  const settings = (patch) => ev(opts, `const { settings = {} } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, ...${JSON.stringify(patch)} } });`);
  await settings({ language: LANG });

  // The popup document on a plain backdrop, like the earlier store images.
  const pop = await newTab(), backdrop = await newTab();
  const onBackdrop = async (file, shows, { dark = false, scale = 1.5 } = {}) => {
    await chrome(`Services.prefs.setIntPref("layout.css.prefers-color-scheme.content-override", ${dark ? 0 : 1});`);
    await go(pop, "popup/popup.html");
    await front("popup/");
    await chrome(`w.ZoomManager.setZoomForBrowser(w.gBrowser.selectedBrowser, ${scale}); await new Promise((r) => setTimeout(r, 500));`);
    const box = await ev(pop, `const b = document.body.getBoundingClientRect(); return { width: b.width, height: b.height, x: 0, y: 0 };`);
    const image = await png(pop, { clip: { type: "box", ...box } });
    const f = join(tmp, "backdrop.html");
    writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:1280px;height:800px;background:${dark ? "#1f2124" : "#e9ecef"};display:grid;place-items:center}
      img{width:${Math.round(box.width * scale)}px;box-shadow:0 6px 28px rgba(0,0,0,.35);border-radius:6px}</style><img src="data:image/png;base64,${image.toString("base64")}">`);
    await call("browsingContext.navigate", { context: backdrop, url: pathToFileURL(f).href, wait: "complete" });
    await call("browsingContext.activate", { context: backdrop });
    await call("browsingContext.setViewport", { context: backdrop, viewport: { width: 1280, height: 800 }, devicePixelRatio: 1 });
    await sleep(300);
    keep(`store/${file}.png`, await png(backdrop), shows);
    keep(`full/${file}.png`, image, shows);
    await chrome(`Services.prefs.setIntPref("layout.css.prefers-color-scheme.content-override", 1);`);
  };
  // The real popup in its window, 1280 x 800 pixels. The page behind it is empty.
  const native = async (file, shows) => {
    if (!NATIVE) return;
    const blank = await newTab();
    await call("browsingContext.activate", { context: blank });
    // Only the empty tab stays in the tab bar: another title could show a local path.
    await chrome(`for (const t of w.gBrowser.tabs) if (t !== w.gBrowser.selectedTab) w.gBrowser.hideTab(t);`);
    const pid = await chrome(`return Services.appinfo.processID`);
    const shot = (out) => { const r = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(ROOT, "test/browser/window-shot.ps1"), "-ProcessId", String(pid), ...(out ? ["-Out", out] : [])], { encoding: "utf8", windowsHide: true });
      if (r.status) throw new Error(r.stderr); return r.stdout.trim().split(" ").map(Number); };
    for (let i = 0; i < 4; i++) { const [x, y] = shot(); if (x === 1280 && y === 800) break;
      await chrome(`w.restore?.(); w.resizeTo(w.outerWidth + ${1280 - x} / w.devicePixelRatio, w.outerHeight + ${800 - y} / w.devicePixelRatio); await new Promise((r) => setTimeout(r, 500));`); }
    await chrome(`const { CustomizableUI } = ChromeUtils.importESModule("moz-src:///browser/components/customizableui/CustomizableUI.sys.mjs");
      CustomizableUI.addWidgetToArea("_f587432b-b553-483e-b08d-4feac6378113_-browser-action", "nav-bar");
      w.focus(); await new Promise((r) => setTimeout(r, 400)); document.getElementById("_f587432b-b553-483e-b08d-4feac6378113_-BAP").click();`);
    await sleep(2500);
    const f = join(tmp, "native.png");
    shot(f);
    keep(`store/${file}.png`, readFileSync(f), `${shows} (real toolbar popup)`);
    await chrome(`for (const p of document.querySelectorAll("panel[open], panel[panelopen]")) p.hidePopup(); for (const t of w.gBrowser.tabs) w.gBrowser.showTab(t);`);
    await call("browsingContext.close", { context: blank });
  };
  // Settings: the whole page, and the first 1280 x 800 of it (or from `from` on).
  const page = async (file, tab, shows, from) => {
    await go(opts, `options/options.html#${tab}`);
    await front("options/");
    const [cw, ch] = await chrome(`for (let i = 0; i < 4; i++) { const b = w.gBrowser.selectedBrowser, dw = 1280 - b.clientWidth, dh = 800 - b.clientHeight; if (!dw && !dh) break;
      w.resizeTo(w.outerWidth + dw, w.outerHeight + dh); await new Promise((r) => setTimeout(r, 400)); } const b = w.gBrowser.selectedBrowser; return [b.clientWidth, b.clientHeight];`);
    keep(`full/${file}.png`, await png(opts, { origin: "document" }), shows);
    if (cw !== 1280 || ch !== 800) { console.log(`content area ${cw} x ${ch}: no store image of ${file}`); return; }
    if (from) await ev(opts, `document.activeElement?.blur(); document.querySelector(${JSON.stringify(from)}).scrollIntoView({ block: "start" }); scrollBy(0, -8);`);
    await sleep(300);
    keep(`store/${file}.png`, await png(opts), shows);
  };

  await onBackdrop("popup-light", "Popup, one column, light");
  await onBackdrop("popup-dark", "Popup, one column, dark", { dark: true });
  await native("popup-native", "Popup, one column");
  await settings({ columns: 2 });
  await onBackdrop("popup-two-columns", "Popup, two columns");
  await native("popup-two-columns-native", "Popup, two columns");
  await settings({ columns: 1 });
  for (const tab of TABS) await page(`settings-${tab}`, tab, `Settings, tab "${tab}"${tab === "vault" ? ", shared vault not set up" : ""}`);

  // Connect both devices.
  await go(opts, "options/options.html#vault");
  await ev(opts, `const e = document.getElementById("syncForm").elements;
    for (const [k, v] of Object.entries(${JSON.stringify({ address: HOST, user: USER, appPassword: APP, sharedPassword: SHARED, sharedConfirm: SHARED, masterPassword: PW })})) e[k].value = v;
    document.getElementById("syncSubmit").scrollIntoView({ block: "center" });`);
  for (const id of ["syncSubmit", "syncConsentAgree"]) { // the form, then CTA's own question (#193)
  await until(() => ev(opts, `return document.getElementById("${id}").offsetHeight > 0`), id);
  const { result } = await call("script.evaluate", { target: { context: opts }, awaitPromise: false, expression: `document.getElementById("${id}")`, resultOwnership: "root" });
  await call("input.performActions", { context: opts, actions: [{ type: "pointer", id: "m", parameters: { pointerType: "mouse" }, actions: [
    { type: "pointerMove", x: 0, y: 0, origin: { type: "element", element: { sharedId: result.sharedId } } }, { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] });
  }
  await until(() => ev(opts, `return !document.getElementById("syncOn").hidden`), "shared vault created");
  await theirs.ok("setup", { password: OTHER, confirm: OTHER });
  const { token } = await theirs.ok("syncPreview", { address: HOST, user: USER, appPassword: APP, masterPassword: OTHER, sharedPassword: SHARED });
  await theirs.ok("syncConnect", { token });
  await theirs.ok("syncNow"); await mine.ok("syncNow");
  await page("vault-connected", "vault", "Vault tab with a connected shared vault");

  // One entry edited on both devices, the other one deleted there and edited here.
  cut = true;
  await mine.change(NAMES[2], { name: EDITS.mine });
  await mine.change("Forum", { name: EDITS.late });
  await sleep(1100);
  await theirs.change(NAMES[2], { name: EDITS.theirs, url: "https://example.org" });
  // Its own automatic sync may change the revision in between: try again.
  await until(() => theirs.change("Forum").then(() => true), "deletion on the second device");
  await theirs.ok("syncNow");
  cut = false;
  await until(async () => { await mine.ok("syncNow"); return (await mine.ok("syncInfo")).review.length === 2; }, "two conflicts");
  await onBackdrop("popup-conflicts", "Popup with the notice of open conflicts");
  await native("popup-conflicts-native", "Popup with the notice of open conflicts");
  await page("vault-conflicts", "vault", "Vault tab: shared and waiting versions side by side", "#syncReview");

  const git = (...a) => execFileSync("git", ["-C", SRC, ...a], { encoding: "utf8" }).trim();
  writeFileSync(join(OUT, LANG, "manifest.json"), JSON.stringify({ takenAt: new Date().toISOString(), commit: git("rev-parse", "HEAD"), clean: !git("status", "--porcelain"),
    extension: JSON.parse(readFileSync(join(SRC, "manifest.json"), "utf8")).version, browser: `Firefox ${capabilities.browserVersion}`, platform: `${capabilities.platformName} ${process.getSystemVersion?.() ?? ""}`.trim(),
    locale: LANG, visibleRun: NATIVE, images }, null, 2) + "\n");
  console.log(`${LANG}: ${images.length} images`);
} finally {
  await ff.close();
  server.closeAllConnections(); server.close();
  rmSync(tmp, { recursive: true, force: true });
}
