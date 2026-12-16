
// SCRATCH (not committed): RC1 1-9 to 1-12 (SD-real) with the signed 1.1.90 XPI, visible Firefox,
// REAL Windows mouse input on the toolbar button and in the popup (os-input.ps1, acts only on this Firefox).
// Usage: node test/browser/rc1-sdreal-scratch.mjs <1.1.90.xpi> <out.json>
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { launchFirefox, sleep } from "./bidi.mjs";
import { startOsInput } from "./os-input.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";
const here = dirname(fileURLToPath(import.meta.url));
const [NEW, OUT] = process.argv.slice(2).map((p) => resolve(p));
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const PW = "RC1-Testpasswort-2026";
const qrcode = createRequire(import.meta.url)("qrcode-generator");
const qrHtml = (secret, issuer) => { const q = qrcode(0, "M"); q.addData(`otpauth://totp/${encodeURIComponent(issuer)}:qr%40example.test?secret=${secret}&issuer=${encodeURIComponent(issuer)}`); q.make();
  return `<!doctype html><meta charset="utf-8"><title>RC1 QR-Testkarte</title><body style="margin:0;background:#fff"><p style="font:16px sans-serif;margin:20px">Synthetic QR test card</p><img alt="synthetic QR" src="${q.createDataURL(6, 4)}" style="position:absolute;left:420px;top:160px;width:240px;image-rendering:pixelated"></body>`; };
let html = "";
const server = createServer((q, s) => { s.setHeader("content-type", "text/html; charset=utf-8"); s.end(html); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PAGE = `http://127.0.0.1:${server.address().port}/card.html`;
const AM = "ChromeUtils.importESModule(\"resource://gre/modules/AddonManager.sys.mjs\").AddonManager";
const SVC = "(typeof Services !== \"undefined\" ? Services : ChromeUtils.importESModule(\"resource://gre/modules/Services.sys.mjs\").Services)";
const results = [];
const record = (id, name, pass, details) => { results.push({ id, name, verdict: pass ? "PASS" : "FAIL", details }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${name}`); };

const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", port: 9337, prefs: {
  "extensions.autoDisableScopes": 0, "browser.shell.checkDefaultBrowser": false,
  "datareporting.policy.dataSubmissionEnabled": false, "toolkit.telemetry.reportingpolicy.firstRun": false } });
const call = (m, p) => ff.call(m, p);
await call("session.new", { capabilities: {} });
async function evalIn(ctx, src) {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
}
const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
let page;
async function install(path) {
  const r = await evalIn(top, `async () => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(${JSON.stringify(path)});
    const i = await ${AM}.getInstallForFile(f); if (i.error) return { error: i.error }; const a = await i.install();
    const uuids = JSON.parse(${SVC}.prefs.getStringPref("extensions.webextensions.uuids", "{}"));
    return { version: a.version, signedState: a.signedState, temporary: a.temporarilyInstalled, uuid: uuids[${JSON.stringify(EXT_ID)}] }; }`);
  page ??= (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: page, url: `moz-extension://${r.uuid}/options/options.html`, wait: "complete" });
  await sleep(500);
  return r;
}
const uninstall = async () => { await evalIn(top, `async () => { const a = await ${AM}.getAddonByID(${JSON.stringify(EXT_ID)}); await a.uninstall(); return true; }`); page = undefined; }; // Firefox closes the extension tab
async function msg(cmd, args = {}) {
  for (let i = 1; ; i++) {
    try { return await evalIn(page, `async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`); }
    catch (e) { if (i >= 5) throw e; await sleep(500); }
  }
}

const ctxs = async () => (await call("browsingContext.getTree", {})).contexts;
const waitFor = async (ctx, cond, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await evalIn(ctx, `async () => !!(${cond})`)) return true; } catch { /* loading */ } await sleep(150); } return false; };
const list = async () => (await msg("listAccounts")).result.accounts;
let osInput;
try {
  const n = await install(NEW);
  const BASE = `moz-extension://${n.uuid}/`;
  await msg("setup", { password: PW, confirm: PW });
  const card = (await call("browsingContext.create", { type: "tab" })).context;
  const ffPid = await evalIn(top, `async () => ${SVC}.appinfo.processID`);
  const scr = await evalIn(top, `async () => ({ sx: window.mozInnerScreenX, sy: window.mozInnerScreenY, dpr: window.devicePixelRatio })`);
  // pin the button to the nav bar if Firefox put it in the extensions panel
  const placed = await evalIn(top, `async () => { const id = "_f587432b-b553-483e-b08d-4feac6378113_-browser-action"; const p = CustomizableUI.getPlacementOfWidget(id); if (p?.area !== "nav-bar") CustomizableUI.addWidgetToArea(id, "nav-bar"); return p?.area ?? null; }`);
  osInput = await startOsInput(join(here, "os-input.ps1"), ffPid);
  const osAt = async (action, x = 0, y = 0) => osInput.send([action, Math.round((scr.sx + x) * scr.dpr), Math.round((scr.sy + y) * scr.dpr), 0].join(" "));
  const popupRect = () => evalIn(top, `async () => { const b = [...document.querySelectorAll("browser")].find((x) => x.currentURI?.spec?.endsWith("/popup/popup.html")); if (!b || b.closest("panel")?.state !== "open") return null; const r = b.getBoundingClientRect(); return { x: r.x, y: r.y }; }`);
  const pv = (body) => evalIn(page, `async () => { const w = browser.extension.getViews({ type: "popup" })[0]; if (!w) return null; const d = w.document; ${body} }`);
  // One real run: card page in front, REAL click on the toolbar button, REAL clicks on "scan" and "screen region".
  async function realRun(secret, issuer) {
    html = qrHtml(secret, issuer);
    await call("browsingContext.navigate", { context: card, url: `${PAGE}?${encodeURIComponent(issuer)}`, wait: "complete" });
    await call("browsingContext.activate", { context: card });
    await sleep(500);
    const before = new Set((await ctxs()).map((c) => c.context));
    const btn = await evalIn(top, `async () => { const r = document.getElementById("_f587432b-b553-483e-b08d-4feac6378113_-BAP").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }`);
    const input = [await osAt("focus"), await osAt("toolbar", btn.x, btn.y)];
    let rect = null; for (let i = 0; i < 40 && !rect; i++) { await sleep(150); rect = await popupRect(); }
    if (!rect) return { input, popup: false };
    await waitFor(page, `browser.extension.getViews({ type: "popup" })[0]?.document.readyState === "complete"`);
    await sleep(400);
    const at = async (sel) => { const p = await pv(`const e = d.querySelector(${JSON.stringify(sel)}); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };`); return p && osAt("click", rect.x + p.x, rect.y + p.y); };
    input.push(await at("#scan"));
    await sleep(500);
    input.push(await at('.scan-choice[data-method="screen"]'));
    let cap = null;
    for (let i = 0; i < 50 && !cap; i++) { await sleep(150); cap = (await ctxs()).find((c) => !before.has(c.context) && c.url.startsWith(BASE + "options/options.html"))?.context ?? null; }
    const shown = cap && await waitFor(cap, `!document.getElementById("captureOverlay").hidden && document.getElementById("captureImage").naturalWidth > 0`);
    return { input, popup: true, cap, shown };
  }
  async function select(cap) {
    const geo = await evalIn(cap, `async () => { const i = document.getElementById("captureImage").getBoundingClientRect(); return { x: i.left, y: i.top, w: i.width }; }`);
    const pageWidth = await evalIn(card, `async () => innerWidth`);
    const k = geo.w / pageWidth;
    const [x1, y1, x2, y2] = [400, 140, 680, 420].map((v, i) => Math.round((i % 2 ? geo.y : geo.x) + v * k));
    await call("input.performActions", { context: cap, actions: [{ type: "pointer", id: "mouse", parameters: { pointerType: "mouse" }, actions: [
      { type: "pointerMove", x: x1, y: y1 }, { type: "pointerDown", button: 0 }, { type: "pointerMove", x: x2, y: y2, duration: 200 }, { type: "pointerUp", button: 0 }] }] });
    await sleep(200);
    await evalIn(cap, `async () => { document.getElementById("captureScan").click(); return true; }`);
    return waitFor(cap, `!document.getElementById("qrPreview").hidden`);
  }
  const closes = async (ctx) => { for (let i = 0; i < 40; i++) { await sleep(150); if (!(await ctxs()).some((c) => c.context === ctx)) return true; } return false; };
  const cardFront = () => evalIn(card, `async () => document.visibilityState === "visible"`);
  const exists = async (ctx) => (await ctxs()).some((c) => c.context === ctx);
  const setClose = async (on) => { await evalIn(page, `async () => { const { settings } = await browser.storage.local.get("settings"); const f = document.getElementById("settingsForm").elements.scanCloseCapture; if (f.checked !== ${on}) f.click(); return true; }`); return waitFor(page, `browser.storage.local.get("settings").then(({ settings }) => settings?.scanCloseCapture === ${on})`); };
  const n0 = (await list()).length;

  // 1-9: setting on (default), real toolbar click, add -> scan tab closes, card in front, account stored
  const r9 = await realRun(syntheticSecret(61), "RC1 Real On");
  const p9 = r9.shown && await select(r9.cap);
  if (p9) await evalIn(r9.cap, `async () => { document.getElementById("qrAdd").click(); return true; }`);
  const c9 = { ...r9, preview: p9, closed: p9 && await closes(r9.cap), cardFront: await cardFront(), stored: (await list()).some((a) => a.name === "RC1 Real On (qr@example.test)") };
  record("1-9", "SD-real: real toolbar click + real popup clicks, screen region, add: scan tab closes, card in front, stored", c9.shown && c9.preview && c9.closed && c9.cardFront && c9.stored, { ...c9, cap: undefined });

  // 1-12: empty name -> error, tab stays, nothing stored
  const r12 = await realRun(syntheticSecret(62), "RC1 Real Fail");
  const p12 = r12.shown && await select(r12.cap);
  if (p12) await evalIn(r12.cap, `async () => { document.getElementById("qrName").value = ""; document.getElementById("qrAdd").click(); return true; }`);
  const err12 = p12 && await waitFor(r12.cap, `document.getElementById("qrStatus").dataset.kind === "error"`);
  await sleep(1000);
  const c12 = { ...r12, preview: p12, error: err12, kept: r12.cap && await exists(r12.cap), count: (await list()).length };
  record("1-12", "empty name in the preview: error, tab stays, nothing stored", c12.preview && c12.error && c12.kept && c12.count === n0 + 1, { ...c12, cap: undefined });
  if (r12.cap) await call("browsingContext.close", { context: r12.cap });

  // 1-11 (setting on): Escape during the selection
  const r11a = await realRun(syntheticSecret(63), "RC1 Real Esc On");
  if (r11a.shown) await call("input.performActions", { context: r11a.cap, actions: [{ type: "key", id: "kb", actions: [{ type: "keyDown", value: "" }, { type: "keyUp", value: "" }] }] });
  const c11a = { ...r11a, closed: r11a.shown && await closes(r11a.cap), cardFront: await cardFront(), count: (await list()).length };

  // 1-10: setting off -> tab stays with "saved"
  const off = await setClose(false);
  const r10 = await realRun(syntheticSecret(64), "RC1 Real Off");
  const p10 = r10.shown && await select(r10.cap);
  if (p10) await evalIn(r10.cap, `async () => { document.getElementById("qrAdd").click(); return true; }`);
  const done10 = p10 && await waitFor(r10.cap, `document.getElementById("qrPreview").hidden`);
  await sleep(1000);
  const c10 = { ...r10, off, preview: p10, done: done10, kept: r10.cap && await exists(r10.cap), status: r10.cap && await evalIn(r10.cap, `async () => document.getElementById("qrStatus").textContent`), stored: (await list()).some((a) => a.name === "RC1 Real Off (qr@example.test)") };
  record("1-10", "setting off: the scan tab stays with the saved status", c10.off && c10.preview && c10.kept && c10.stored, { ...c10, cap: undefined });
  if (r10.cap) await call("browsingContext.close", { context: r10.cap });

  // 1-11 (setting off)
  const r11b = await realRun(syntheticSecret(65), "RC1 Real Esc Off");
  if (r11b.shown) await call("input.performActions", { context: r11b.cap, actions: [{ type: "key", id: "kb", actions: [{ type: "keyDown", value: "" }, { type: "keyUp", value: "" }] }] });
  const c11b = { ...r11b, closed: r11b.shown && await closes(r11b.cap), cardFront: await cardFront(), count: (await list()).length };
  record("1-11", "Escape during the selection (real toolbar click), setting on and off: scan tab closes, card in front, nothing stored",
    c11a.closed && c11a.cardFront && c11b.closed && c11b.cardFront && c11b.count === n0 + 2, { on: { ...c11a, cap: undefined }, off: { ...c11b, cap: undefined } });
  results.unshift({ id: "env", version: n.version, signedState: n.signedState, toolbarPlacementBefore: placed, firefox: await evalIn(top, `async () => ${SVC}.appinfo.version`) });
} catch (e) {
  console.error(e); record("ERR", "aborted", false, { error: String(e?.stack ?? e) });
} finally {
  osInput?.close();
  try { await ff.close(); } catch { /* gone */ }
  server.close();
  writeFileSync(OUT, JSON.stringify(results, null, 2));
}
