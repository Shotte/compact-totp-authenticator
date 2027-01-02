// Store screenshots (1280 x 800) for the Chrome Web Store and Edge Add-ons, taken in real Chrome
// or Edge with the Chromium build and synthetic accounts only. Test tooling; ships nothing.
// Usage: node test/chromium/store-screenshots.mjs [path-to-chrome-or-msedge] --lang=en|de
//        [--ext=dist/targets/chromium] [--out=docs/store/screenshots/chromium] [--native]
// --native (visible run, Windows): also the real toolbar popup, captured from the screen.
// Writes <lang>-1-popup.png, <lang>-2-accounts.png, <lang>-3-qr-preview.png, <lang>-4-appearance.png;
// <lang>-5-popup-two-columns.png, <lang>-6-vault.png, <lang>-7-vault-connected.png, <lang>-8-consent.png and, as whole pages, <lang>-full-<tab>.png for every Settings tab, plus
// <lang>-manifest.json (commit, browser, platform, locale, checksums);
// The shared vault is on cloud.example.org, a reserved name that this script serves itself: no real address can appear.
// with --lang=en also promo-440x280.png and edge-logo-300x300.png (from icons/icon.svg, no text).
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchChromium, sleep } from "./cdp.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";
import { httpsServer } from "../helpers/https-server.mjs";
import { fakeWebdav } from "../helpers/fake-webdav.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const opt = (name, dflt) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? dflt;
const LANG = opt("lang", "en");
const EXT = resolve(root, opt("ext", "dist/targets/chromium"));
const OUT = resolve(root, opt("out", "docs/store/screenshots/chromium"));
const BROWSER = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? process.env.CHROMIUM_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PW = "Synthetic-Store-Master-2026";
// Fictional names (the same set as the AMO screenshots); secrets are the CTA-SYNTHETIC-* values.
const NAMES = {
  en: ["Mail", "Bank", "Cloud Storage Plus", "City Services Portal", "Code Hosting", "Family Password Vault",
    "Photo Archive", "Tax Portal", "Online Shop North", "Music Streaming", "Chat", "Domain Registrar"],
  de: ["Mail", "Bank", "Wolkenspeicher Plus", "Bürgerportal Musterstadt", "Code-Hosting", "Passwort-Tresor Familie",
    "Fotoarchiv", "Steuerportal", "Versandhändler Nord", "Musik-Streaming", "Chat", "Domain-Registrar"],
}[LANG];
// A synthetic otpauth link for the QR preview (secret is a fixed test value, shown masked).
const QR_LINK = "otpauth://totp/Example%20Forum:demo%40example.test?secret=JBSWY3DPEHPK3PXP&issuer=Example%20Forum";

const HOST = "cloud.example.org", USER = "demo", APP = "synthetic-app-password", SHARED = "Synthetic-Shared-Vault-2026";
const dav = fakeWebdav({ user: USER, password: APP, now: Date.now });
const server = await httpsServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const a = dav.handle(req.method, `https://${HOST}${req.url}`, req.headers, Buffer.concat(chunks).toString()); res.writeHead(a.status, a.headers).end(a.body);
}, { host: HOST });

mkdirSync(OUT, { recursive: true });
const br = await launchChromium({ browser: BROWSER, extensionDir: EXT, lang: LANG === "en" ? "en-US" : LANG,
  args: ["--ignore-certificate-errors", `--host-resolver-rules=MAP ${HOST} localhost:${server.address().port}`, "--disable-features=msImplicitSignin,msForceBrowserSignIn,msEdgeImplicitSignin"] }); // Edge would sign in with the Windows account and show its picture
const written = [];
try {
  const shot = async (sessionId, file, clip) => {
    await br.cdp("Page.bringToFront", {}, sessionId); // a tab in the background may never be painted
    const r = await br.cdp("Page.captureScreenshot", { format: "png", ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }, sessionId);
    writeFileSync(join(OUT, file), Buffer.from(r.data, "base64"));
    written.push(file);
  };
  const size = (sessionId, width, height) => br.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
  const until = async (page, cond, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { try { if (await page.ev(cond)) return true; } catch { /* loading */ } } return false; };

  const options = await br.openTab("options/options.html#entries");
  const msg = (cmd, args = {}) => options.ev(`chrome.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`);
  if (!(await msg("setup", { password: PW, confirm: PW })).ok) throw new Error("setup");
  let revision = 1;
  for (const [i, name] of NAMES.entries()) {
    const account = { name, secret: syntheticSecret(900 + i), ...(i === 2 ? { url: "example.com" } : {}) };
    revision = (await msg("addAccount", { revision, account })).result.revision;
  }
  // UI language for this run (the language setting, as a user would choose it).
  await options.ev(`(async () => { const { settings = {} } = await chrome.storage.local.get("settings"); await chrome.storage.local.set({ settings: { ...settings, language: ${JSON.stringify(LANG)} } }); })()`);

  // Popup: rendered at 1.5x on a plain backdrop, like the AMO image. Light, whatever the system uses.
  const light = (sessionId) => br.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] }, sessionId);
  await light(options.sessionId);
  await br.cdp("Emulation.setScrollbarsHidden", { hidden: true }, options.sessionId);
  const popup = await br.openTab("popup/popup.html");
  await light(popup.sessionId);
  const { targetId } = await br.cdp("Target.createTarget", { url: "about:blank" });
  const backdrop = await br.attach(targetId);
  const popupShot = async (file, width) => {
    await br.cdp("Emulation.setDeviceMetricsOverride", { width, height: 640, deviceScaleFactor: 1.5, mobile: false }, popup.sessionId);
    await popup.ev("location.reload()").catch(() => {});
    if (!(await until(popup, `document.querySelectorAll("#list li").length === ${NAMES.length}`))) throw new Error("popup list");
    await sleep(400);
    const box = await popup.ev("(() => { const b = document.body.getBoundingClientRect(); return { width: Math.ceil(b.width), height: Math.ceil(b.height) }; })()");
    const pop = await br.cdp("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: box.width, height: box.height, scale: 1 } }, popup.sessionId);
    const html = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:1280px;height:800px;background:#e9ecef;display:grid;place-items:center}img{width:${Math.round(box.width * 1.5)}px;box-shadow:0 6px 28px rgba(0,0,0,.35);border-radius:6px}</style><img src="data:image/png;base64,${pop.data}">`;
    await size(backdrop, 1280, 800);
    await br.cdp("Page.setDocumentContent", { frameId: (await br.cdp("Page.getFrameTree", {}, backdrop)).frameTree.frame.id, html }, backdrop);
    await sleep(500);
    await shot(backdrop, file);
  };
  const columns = (n) => options.ev(`(async () => { const { settings } = await chrome.storage.local.get("settings"); await chrome.storage.local.set({ settings: { ...settings, columns: ${n} } }); })()`);
  // The real popup over an empty page in a window of its own, 1280 x 800 pixels.
  const native = async (file) => {
    if (!process.argv.includes("--native")) return;
    const pid = await br.browserPid();
    const first = await options.ev("chrome.windows.getCurrent().then((w) => w.id)");
    const windowId = await options.ev(`chrome.windows.create({ url: "about:blank", focused: true, left: 60, top: 40, width: 1280, height: 800 }).then((w) => w.id)`);
    await options.ev(`chrome.windows.update(${first}, { state: "minimized" }).then(() => true)`); // only the new window is left to capture
    const grab = (out) => { const r = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(root, "test/browser/window-shot.ps1"), "-ProcessId", String(pid), ...(out ? ["-Out", out] : [])], { encoding: "utf8", windowsHide: true });
      if (r.status) throw new Error(r.stderr); return r.stdout.trim().split(" ").map(Number); };
    await sleep(1000);
    for (let i = 0; i < 4; i++) { const [x, y] = grab(); if (x === 1280 && y === 800) break;
      await options.ev(`chrome.windows.get(${windowId}).then((w) => chrome.windows.update(w.id, { width: w.width + ${1280 - x}, height: w.height + ${800 - y} })).then(() => true)`); await sleep(500); }
    const isPopup = (t) => t.url.endsWith("/popup/popup.html") && t.targetId !== popup.targetId;
    for (let i = 0; i < 3 && !(await br.targets()).some(isPopup); i++) {
      await options.ev(`chrome.windows.update(${windowId}, { focused: true }).then(() => chrome.action.openPopup({ windowId: ${windowId} })).then(() => true)`).catch(() => {});
      await sleep(2500);
    }
    if (!(await br.targets()).some(isPopup)) throw new Error("toolbar popup did not open");
    const size = grab(join(OUT, file));
    if (size.join() !== "1280,800" || !(await br.targets()).some(isPopup)) throw new Error(`popup window ${size}`);
    written.push(file);
    await options.ev(`chrome.windows.remove(${windowId}).then(() => chrome.windows.update(${first}, { state: "normal" })).then(() => true)`);
  };
  await popupShot(`${LANG}-1-popup.png`, 360);
  await native(`${LANG}-popup-native.png`);
  await columns(2);
  await popupShot(`${LANG}-5-popup-two-columns.png`, 800);
  await native(`${LANG}-popup-two-columns-native.png`);
  await columns(1);

  // 2-4 options page at 1280 x 800.
  await size(options.sessionId, 1280, 800);
  await options.ev("location.reload()").catch(() => {});
  if (!(await until(options, `document.body.dataset.state === "unlocked" && document.documentElement.lang === ${JSON.stringify(LANG)}`))) throw new Error("options unlocked");
  await sleep(400);
  await shot(options.sessionId, `${LANG}-2-accounts.png`);
  await options.ev(`(() => { const g = document.getElementById("qrGroup"); if (g) g.open = true; document.getElementById("qrUri").value = ${JSON.stringify(QR_LINK)}; document.getElementById("qrRead").click(); })()`);
  if (!(await until(options, `document.body.dataset.qrPreview === "shown"`))) throw new Error("qr preview");
  await options.ev(`document.getElementById("qrImport").scrollIntoView({ block: "start" })`);
  await sleep(400);
  await shot(options.sessionId, `${LANG}-3-qr-preview.png`);
  await options.ev(`location.hash = "appearance"`);
  if (!(await until(options, `!document.getElementById("panel-appearance").hidden`))) throw new Error("appearance");
  await options.ev("scrollTo(0, 0)");
  await sleep(400);
  await shot(options.sessionId, `${LANG}-4-appearance.png`);
  for (const tab of ["entries", "vault", "general", "security", "appearance", "scanner"]) {
    await size(options.sessionId, 1280, 800);
    await options.ev(`location.hash = ${JSON.stringify(tab)}`);
    if (!(await until(options, `!document.getElementById("panel-${tab}").hidden`))) throw new Error(tab);
    await sleep(400);
    if (tab === "vault") await shot(options.sessionId, `${LANG}-6-vault.png`);
    await size(options.sessionId, 1280, Math.max(800, await options.ev("document.documentElement.scrollHeight")));
    await sleep(200);
    await shot(options.sessionId, `${LANG}-full-${tab}.png`);
  }

  // The shared vault through the real form and CTA's dialog. Access is given on the browser's details page first, so no prompt waits.
  const { targetId: details } = await br.cdp("Target.createTarget", { url: "chrome://extensions/" }), ds = await br.attach(details);
  await sleep(1000);
  await br.evaluate(ds, `chrome.developerPrivate.addHostPermission("${br.extensionId}", "https://${HOST}/*").then(() => true)`);
  await br.cdp("Target.closeTarget", { targetId: details });
  await size(options.sessionId, 1280, 800);
  await options.ev(`(() => { location.hash = "vault"; const f = document.getElementById("syncForm"), e = f.elements;
    f.querySelector('input[value="create"]').click();
    Object.entries(${JSON.stringify({ address: HOST, user: USER, appPassword: APP, sharedPassword: SHARED, sharedConfirm: SHARED, masterPassword: PW })}).forEach(([k, v]) => { e[k].value = v; });
    document.getElementById("syncSubmit").click(); })()`);
  if (!(await until(options, `document.getElementById("syncConsent").open`))) throw new Error("consent dialog");
  await sleep(400);
  await shot(options.sessionId, `${LANG}-8-consent.png`);
  await br.cdp("Runtime.evaluate", { expression: `document.getElementById("syncConsentAgree").click()`, userGesture: true }, options.sessionId);
  if (!(await until(options, `!document.getElementById("syncOn").hidden`, 20000))) throw new Error(`not connected: ${await options.ev(`document.getElementById("syncStatus").textContent`)}`);
  await options.ev("location.reload()").catch(() => {});
  if (!(await until(options, `!document.getElementById("syncOn").hidden && document.getElementById("syncError").hidden`))) throw new Error("connected view");
  await options.ev(`document.activeElement?.blur(); scrollTo(0, 0)`);
  await sleep(600);
  await shot(options.sessionId, `${LANG}-7-vault-connected.png`);

  // Language-neutral store graphics from the product icon (no text): small promo tile 440 x 280
  // (Chrome and Edge) and the Edge store logo 300 x 300 (transparent background).
  if (LANG === "en") {
    const svg = readFileSync(join(root, "src/icons/icon.svg"), "utf8"); // the vector source of the package icons
    const icon = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
    for (const [file, w, h, bg, px] of [["promo-440x280.png", 440, 280, "#e9ecef", 168], ["edge-logo-300x300.png", 300, 300, "transparent", 300]]) {
      await size(backdrop, w, h);
      await br.cdp("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: bg === "transparent" ? 0 : 1 } }, backdrop);
      await br.cdp("Page.setDocumentContent", { frameId: (await br.cdp("Page.getFrameTree", {}, backdrop)).frameTree.frame.id,
        html: `<!doctype html><style>html,body{margin:0;width:${w}px;height:${h}px;background:${bg};display:grid;place-items:center}img{width:${px}px;height:${px}px}</style><img src="${icon}">` }, backdrop);
      await sleep(400);
      await shot(backdrop, file);
    }
  }
  const git = (...a) => execFileSync("git", ["-C", EXT, ...a], { encoding: "utf8" }).trim();
  writeFileSync(join(OUT, `${LANG}-manifest.json`), JSON.stringify({ takenAt: new Date().toISOString(), commit: git("rev-parse", "HEAD"), clean: !git("status", "--porcelain"),
    extension: JSON.parse(readFileSync(join(EXT, "manifest.json"), "utf8")).version, browser: br.version, platform: process.platform, locale: LANG,
    images: written.map((file) => ({ file, sha256: createHash("sha256").update(readFileSync(join(OUT, file))).digest("hex") })) }, null, 2) + "\n");
  console.log(`${br.version}: wrote ${written.join(", ")} to ${OUT}`);
} finally {
  await br.close();
  server.close(); server.closeAllConnections();
}
