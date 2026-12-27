// End-to-end screen-region QR scan in Firefox desktop (1.1). Automation cannot produce the
// activeTab grant of a real toolbar click (B3-real-2), so this uses a TEST-ONLY build of src/
// with host_permissions <all_urls> added in a temporary directory; it is never shipped. The real
// activeTab path is NOT_TESTED here and part of the manual check. Synthetic data only.
// Checks: capture of the active tab, frozen capture with selection, offline decode, masked
// preview, explicit confirm stores the account (in a scan-only tab it then closes and shows the
// source page if scanCloseCapture is on; it stays when the setting is off or the save fails),
// cancel and Escape store nothing (Escape in a scan-only tab closes it and shows the source page,
// #85), the capture is handed out once and leaves the page, nothing secret in storage.
import { createServer } from "node:http";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { launchFirefox, sleep } from "./bidi.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FIREFOX = process.env.FIREFOX_BIN ?? (process.platform === "win32" ? "C:/Program Files/Mozilla Firefox/firefox.exe" : "firefox");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/browser/results");
mkdirSync(OUT, { recursive: true });
const qrcode = createRequire(import.meta.url)("qrcode-generator");
const SECRET = syntheticSecret(51), PW = "Synthetic-Screen-Master-2026";
const SECRET_FAIL = syntheticSecret(53), SECRET_OFF = syntheticSecret(54); // one QR code per add, or the second is a duplicate
const SECRET_REG = syntheticSecret(57);
const SECRETS = [SECRET, SECRET_FAIL, SECRET_OFF, SECRET_REG];

const results = { startedAt: new Date().toISOString(), suite: "qr-screen-desktop", checks: [] };
const record = (id, name, pass, details = {}) => { const verdict = pass ? "PASS" : "FAIL"; results.checks.push({ id, name, verdict, details }); console.log(`${verdict.padEnd(10)} ${id} ${name} ${JSON.stringify(details).slice(0, 400)}`); };
const notTested = (id, name, why) => { results.checks.push({ id, name, verdict: "NOT_TESTED", details: { why } }); console.log(`NOT_TESTED ${id} ${name} (${why})`); };

// Test-only build: src/ plus host_permissions (never shipped).
const ext = mkdtempSync(join(tmpdir(), "cta-qr-screen-"));
cpSync(join(root, "src"), ext, { recursive: true });
const m = JSON.parse(readFileSync(join(ext, "manifest.json"), "utf8"));
m.host_permissions = ["<all_urls>"];
writeFileSync(join(ext, "manifest.json"), JSON.stringify(m, null, 2));

// Local page with a synthetic QR code, placed off-centre to exercise the selection.
const qrHtml = (secret, issuer) => { const q = qrcode(0, "M"); q.addData(`otpauth://totp/${encodeURIComponent(issuer)}:qr%40example.test?secret=${secret}&issuer=${encodeURIComponent(issuer)}`); q.make();
  return `<!doctype html><meta charset="utf-8"><title>Synthetic QR</title><body style="margin:0;background:#fff">
<p style="font:16px sans-serif;margin:20px">Synthetic enrollment page</p><img alt="synthetic QR" src="${q.createDataURL(6, 4)}" style="position:absolute;left:420px;top:160px;width:240px;image-rendering:pixelated"></body>`; };
let html = qrHtml(SECRET, "Desktop Screen");
const server = createServer((req, res) => { res.setHeader("content-type", "text/html; charset=utf-8"); res.end(html); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PAGE = `http://127.0.0.1:${server.address().port}/qr.html`;

const ff = await launchFirefox({ firefox: FIREFOX, port: 9341, prefs: {
  "extensions.originControls.grantByDefault": true, // grant the test build's host permission at install
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false } });
const call = (method, params) => ff.call(method, params);
const ev = async (ctx, expr) => { const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(async () => JSON.stringify(await (${expr})))()` });
  if (r.type === "exception") throw new Error(r.exceptionDetails.text); return JSON.parse(r.result.value); };
const waitFor = async (ctx, cond, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await ev(ctx, `Promise.resolve(${cond})`)) return true; } catch { /* loading */ } await sleep(150); } return false; };

try {
  await call("session.new", { capabilities: {} });
  results.browser = (await call("session.status", {}).catch(() => ({}))).message ?? null;
  const { extension } = await call("webExtension.install", { extensionData: { type: "path", path: ext } });
  const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
  const uuid = await ev(top, `Promise.resolve(JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids"))[${JSON.stringify(extension)}])`);
  const BASE = `moz-extension://${uuid}/`;
  results.firefox = await ev(top, `Promise.resolve(Services.appinfo.version)`);
  const opt = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: opt, url: BASE + "options/options.html", wait: "complete" });
  const msg = (cmd, a = {}) => ev(opt, `browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`);
  await msg("setup", { password: PW, confirm: PW });
  const pageTab = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: pageTab, url: PAGE, wait: "complete" });

  // One capture run: activate the QR page, ask the background (as the popup would), find the capture page.
  async function captureRun() {
    await call("browsingContext.activate", { context: pageTab });
    await sleep(400);
    const before = new Set((await call("browsingContext.getTree", {})).contexts.map((c) => c.context));
    const r = await msg("scanCapture");
    let cap = null;
    for (let i = 0; i < 40 && !cap; i++) { await sleep(150); cap = (await call("browsingContext.getTree", {})).contexts.find((c) => !before.has(c.context) && c.url.startsWith(BASE + "options/options.html"))?.context ?? null; }
    if (cap) await waitFor(cap, `!document.getElementById("captureOverlay").hidden && document.getElementById("captureImage").naturalWidth > 0`);
    return { r, cap };
  }
  const accounts = async () => (await msg("listAccounts")).result.accounts;
  // #84: typed text in the user's own options tab keeps it out of reuse, so every capture here opens its own tab.
  const TYPED = "typed, not saved";
  await waitFor(opt, `document.body.dataset.state === "unlocked" || !!document.body.dataset.locked`);
  await ev(opt, `Promise.resolve(document.getElementById("accountForm").elements.name.value = ${JSON.stringify(TYPED)})`);

  // SD-1: capture, select the QR region by pointer drag, decode, masked preview, confirm stores it.
  const run1 = await captureRun();
  if (!run1.cap) { record("SD-1", "screen capture opens the capture page", false, { capture: run1.r }); throw new Error("no capture page"); }
  const geo = await ev(run1.cap, `Promise.resolve((() => { const i = document.getElementById("captureImage").getBoundingClientRect(); return { x: i.left, y: i.top, w: i.width, nw: document.getElementById("captureImage").naturalWidth }; })())`);
  const pageWidth = await ev(pageTab, `Promise.resolve(innerWidth)`);
  const k = geo.w / pageWidth; // page CSS px → shown px
  results.geometry = { ...geo, pageWidth, capture: run1.r };
  if (!Number.isFinite(k) || !geo.w) { record("SD-1", "capture shown with a usable size", false, results.geometry); throw new Error("capture not laid out"); }
  const [x1, y1, x2, y2] = [400, 140, 680, 420].map((v, i) => Math.round((i % 2 ? geo.y : geo.x) + v * k));
  await call("input.performActions", { context: run1.cap, actions: [{ type: "pointer", id: "mouse", parameters: { pointerType: "mouse" }, actions: [
    { type: "pointerMove", x: x1, y: y1 }, { type: "pointerDown", button: 0 }, { type: "pointerMove", x: x2, y: y2, duration: 200 }, { type: "pointerUp", button: 0 }] }] });
  await sleep(200);
  await ev(run1.cap, `Promise.resolve(document.getElementById("captureScan").click()).then(() => true)`);
  await waitFor(run1.cap, `!document.getElementById("qrPreview").hidden`);
  const p1 = await ev(run1.cap, `Promise.resolve({ name: document.getElementById("qrName").value, masked: !/[A-Z2-7]{4}/.test(document.getElementById("qrSecretValue").textContent),
    overlayHidden: document.getElementById("captureOverlay").hidden, imageGone: !document.getElementById("captureImage").getAttribute("src") })`);
  const n0 = (await accounts()).length;
  const contexts = async () => (await call("browsingContext.getTree", {})).contexts.map((c) => c.context);
  const closes = async (ctx) => { for (let i = 0; i < 40; i++) { await sleep(150); if (!(await contexts()).includes(ctx)) return true; } return false; };
  await ev(run1.cap, `Promise.resolve(document.getElementById("qrAdd").click()).then(() => true)`);
  // scanCloseCapture (default on): the tab was opened only for this scan, so it closes after the save.
  const c1 = { closed: await closes(run1.cap), sourceVisible: await ev(pageTab, `Promise.resolve(document.visibilityState === "visible")`), optionsTabKept: (await contexts()).includes(opt) };
  const stored = (await accounts()).find((a) => a.name === "Desktop Screen (qr@example.test)");
  record("SD-1", "Firefox: capture of the active tab, rectangle drawn by pointer, offline decode, masked preview, explicit confirm stores exactly that account, capture leaves the page",
    run1.r.ok && p1.name === "Desktop Screen (qr@example.test)" && p1.masked && p1.overlayHidden && p1.imageGone && !!stored && (await accounts()).length === n0 + 1,
    { capture: run1.r, preview: p1, stored: !!stored });
  record("SD-1a", "scanCloseCapture on (default): after the saved add the scan-only tab closes, the source page is shown, the user's own options tab stays",
    c1.closed && c1.sourceVisible && c1.optionsTabKept, c1);
  const once = await msg("scanTake");
  record("SD-2", "the capture is handed out once (a second take finds nothing)", once.ok === false && once.reason === "screen-expired", { reason: once.reason });

  // Next QR code on the source page, select it in a fresh capture, wait for the preview.
  async function scanNext(secret, issuer) {
    html = qrHtml(secret, issuer);
    await call("browsingContext.navigate", { context: pageTab, url: PAGE + "?" + issuer.length, wait: "complete" });
    const run = await captureRun();
    if (!run.cap) return run;
    await call("input.performActions", { context: run.cap, actions: [{ type: "pointer", id: "mouse", parameters: { pointerType: "mouse" }, actions: [
      { type: "pointerMove", x: x1, y: y1 }, { type: "pointerDown", button: 0 }, { type: "pointerMove", x: x2, y: y2, duration: 200 }, { type: "pointerUp", button: 0 }] }] });
    await sleep(200);
    await ev(run.cap, `Promise.resolve(document.getElementById("captureScan").click()).then(() => true)`);
    run.preview = await waitFor(run.cap, `!document.getElementById("qrPreview").hidden`);
    return run;
  }

  // SD-1c: the save fails (empty name): the tab stays with the error, nothing stored, even with the setting on.
  const runF = await scanNext(SECRET_FAIL, "Desktop Fail");
  await ev(runF.cap, `Promise.resolve((() => { document.getElementById("qrName").value = ""; document.getElementById("qrAdd").click(); return true; })())`);
  await waitFor(runF.cap, `document.querySelector("#qrPreview .field-error")`);
  await sleep(1000);
  const cF = { preview: runF.preview, kept: (await contexts()).includes(runF.cap), error: await ev(runF.cap, `Promise.resolve((() => { const p = document.querySelector("#qrPreview .field-error"); return { text: p?.textContent ?? "", field: document.activeElement?.id, linked: !!p && document.getElementById("qrName").getAttribute("aria-describedby") === p.id }; })())`) };
  record("SD-1c", "a failed save (empty name) keeps the scan-only tab open with the error at the name field and stores nothing, also with scanCloseCapture on",
    cF.preview && cF.kept && cF.error.text.length > 5 && cF.error.field === "qrName" && cF.error.linked && (await accounts()).length === n0 + 1, cF);
  await call("browsingContext.close", { context: runF.cap });

  // SD-1d: an options tab the user opened (not for a scan) stays after a saved add, with the setting on.
  const addInOpt = `Promise.resolve((() => { document.getElementById("qrUri").value = ${JSON.stringify(`otpauth://totp/Desktop%20Regular:qr%40example.test?secret=${SECRET_REG}&issuer=Desktop%20Regular`)}; document.getElementById("qrRead").click(); return true; })())`;
  const reg = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: reg, url: BASE + "options/options.html", wait: "complete" });
  const regUnlocked = await waitFor(reg, `document.body.dataset.state === "unlocked"`);
  await ev(reg, addInOpt);
  const regPreview = await waitFor(reg, `!document.getElementById("qrPreview").hidden`);
  await ev(reg, `Promise.resolve(document.getElementById("qrAdd").click()).then(() => true)`);
  await waitFor(reg, `document.getElementById("qrPreview").hidden`);
  await sleep(1000);
  const cR = { unlocked: regUnlocked, preview: regPreview, status: await ev(reg, `Promise.resolve(document.getElementById("qrStatus").textContent)`), kept: (await contexts()).includes(reg), stored: (await accounts()).some((a) => a.name === "Desktop Regular (qr@example.test)") };
  record("SD-1d", "a regular options tab (opened by the user) stays open after a saved add, also with scanCloseCapture on", cR.unlocked && cR.preview && cR.kept && cR.stored && (await accounts()).length === n0 + 2, cR);
  await call("browsingContext.close", { context: reg });

  // SD-1b: the user turns scanCloseCapture off in the QR Scanner tab: the tab stays after the saved add.
  await ev(opt, `Promise.resolve(document.getElementById("settingsForm").elements.scanCloseCapture.click()).then(() => true)`);
  const off = await waitFor(opt, `browser.storage.local.get("settings").then(({ settings }) => settings?.scanCloseCapture === false)`);
  const runO = await scanNext(SECRET_OFF, "Desktop Keep");
  await ev(runO.cap, `Promise.resolve(document.getElementById("qrAdd").click()).then(() => true)`);
  await waitFor(runO.cap, `document.getElementById("qrPreview").hidden`);
  await sleep(1000);
  const cO = { off, preview: runO.preview, kept: (await contexts()).includes(runO.cap), stored: (await accounts()).some((a) => a.name === "Desktop Keep (qr@example.test)") };
  record("SD-1b", "scanCloseCapture off: the saved add keeps the scan-only tab open", cO.off && cO.preview && cO.kept && cO.stored && (await accounts()).length === n0 + 3, cO);
  await call("browsingContext.close", { context: runO.cap });

  // SD-3: Escape cancels; nothing stored, overlay removed.
  const run2 = await captureRun();
  await call("input.performActions", { context: run2.cap, actions: [{ type: "key", id: "kb", actions: [{ type: "keyDown", value: "\uE00C" }, { type: "keyUp", value: "\uE00C" }] }] });
  // #85: the tab was opened only for this selection, so Escape closes it and shows the source page
  // (independent of scanCloseCapture, which is off here).
  let closed = false;
  for (let i = 0; i < 40 && !closed; i++) { await sleep(150); closed = !(await contexts()).includes(run2.cap); }
  const c2 = { closed, sourceVisible: await ev(pageTab, `Promise.resolve(document.visibilityState === "visible")`), optionsTabKept: (await contexts()).includes(opt) };
  record("SD-3", "Escape cancels the selection in a tab opened only for it (#85): that tab closes, the source page is shown again, the user's own options tab stays, nothing stored",
    c2.closed && c2.sourceVisible && c2.optionsTabKept && (await accounts()).length === n0 + 3, c2);

  // SD-3b: in a regular options tab (opened by the user, not for a scan) Escape changes nothing.
  await call("input.performActions", { context: opt, actions: [{ type: "key", id: "kb", actions: [{ type: "keyDown", value: "\uE00C" }, { type: "keyUp", value: "\uE00C" }] }] });
  await sleep(500);
  record("SD-3b", "Escape in a regular options tab keeps the tab open and stores nothing", (await contexts()).includes(opt) && (await accounts()).length === n0 + 3, {});

  // SD-4: a selection without a QR code reports it and keeps the overlay; Cancel then ends it.
  const run3 = await captureRun();
  await call("input.performActions", { context: run3.cap, actions: [{ type: "pointer", id: "mouse", parameters: { pointerType: "mouse" }, actions: [
    { type: "pointerMove", x: Math.round(geo.x + 10), y: Math.round(geo.y + 10) }, { type: "pointerDown", button: 0 }, { type: "pointerMove", x: Math.round(geo.x + 120), y: Math.round(geo.y + 60), duration: 100 }, { type: "pointerUp", button: 0 }] }] });
  await ev(run3.cap, `Promise.resolve(document.getElementById("captureScan").click()).then(() => true)`);
  await sleep(300);
  const miss = await ev(run3.cap, `Promise.resolve({ overlay: !document.getElementById("captureOverlay").hidden, status: document.getElementById("qrStatus").textContent, kind: document.getElementById("qrStatus").dataset.kind ?? null })`);
  await ev(run3.cap, `Promise.resolve(document.getElementById("captureCancel").click()).then(() => true)`);
  record("SD-4", "a selection without a QR code is reported as such (error), the overlay stays for another try; Cancel ends it without storing",
    miss.overlay && miss.kind === "error" && !!miss.status && (await accounts()).length === n0 + 3, miss);

  // SD-5: unsupported page (about: page) is refused with a reason; no capture page.
  // A content tab cannot navigate to about:robots, so the browser opens and selects it (chrome scope).
  await ev(top, `Promise.resolve((() => { const w = Services.wm.getMostRecentWindow("navigator:browser");
    w.gBrowser.selectedTab = w.gBrowser.addTab("about:robots", { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }); return true; })())`);
  await sleep(1200);
  const activeUrl = await ev(top, `Promise.resolve(Services.wm.getMostRecentWindow("navigator:browser").gBrowser.currentURI.spec)`);
  const tabsBefore5 = (await call("browsingContext.getTree", {})).contexts.length;
  const ref = await msg("scanCapture");
  await sleep(500);
  const tabsAfter5 = (await call("browsingContext.getTree", {})).contexts.length;
  // The test build's <all_urls> lets Firefox capture about: pages; the shipped build has only
  // activeTab, which does not cover browser pages. So this is INFO about the test build; the
  // shipped refusal path (no grant → screen-restricted, no tab) is QS-3 in the browser suite.
  results.checks.push({ id: "SD-5", name: "browser page (about:robots) with the test build's host permission", verdict: "INFO",
    details: { activeUrl, captured: ref.ok === true, reason: ref.reason ?? null, tabsOpened: tabsAfter5 - tabsBefore5, note: "shipped refusal path: QS-3" } });
  console.log(`INFO       SD-5 about:robots with <all_urls> test build: captured=${ref.ok === true}`);

  record("SD-7", "#84: the user's own options tab kept its typed text through all captures",
    await ev(opt, `Promise.resolve(document.getElementById("accountForm").elements.name.value)`) === TYPED, {});

  // SD-8: without the typed text the same tab takes the capture (#84); Escape ends it and keeps the tab.
  await ev(opt, `Promise.resolve(document.getElementById("cancelEdit").click()).then(() => true)`);
  await call("browsingContext.activate", { context: pageTab });
  await sleep(400);
  const tabs8 = (await contexts()).length, r8 = await msg("scanCapture");
  const inOpt = await waitFor(opt, `!document.getElementById("captureOverlay").hidden && document.getElementById("captureImage").naturalWidth > 0`);
  const during = (await contexts()).length;
  await call("input.performActions", { context: opt, actions: [{ type: "key", id: "kb", actions: [{ type: "keyDown", value: "\uE00C" }, { type: "keyUp", value: "\uE00C" }] }] });
  const ended = await waitFor(opt, `document.getElementById("captureOverlay").hidden`);
  await sleep(1000);
  const c8 = { ok: r8.ok, inOpt, opened: during - tabs8, ended, kept: (await contexts()).includes(opt) };
  record("SD-8", "#84: a screen capture uses the open options tab without unsaved input; Escape ends the selection and keeps that tab", c8.ok && inOpt && !c8.opened && ended && c8.kept, c8);

  // SD-6: nothing secret or image-like in extension storage.
  const dump = await ev(opt, `Promise.all([browser.storage.local.get(null), browser.storage.session.get(null)]).then(([l, s]) => JSON.stringify([l, Object.keys(s)]))`);
  record("SD-6", "no secret, otpauth link or capture image in extension storage", SECRETS.every((x) => !dump.includes(x)) && !dump.includes("otpauth") && !dump.includes("data:image"), { size: dump.length });
  notTested("SD-real", "activeTab grant from a real toolbar click", "automation cannot click the toolbar; manual check (desktop test plan) with the shipped build");
} catch (e) {
  results.checks.push({ id: "ERR", name: "harness error", verdict: "ERROR", details: { message: e.message } });
  console.log("ERROR", e.message);
} finally {
  results.finishedAt = new Date().toISOString();
  const leak = SECRETS.some((x) => JSON.stringify(results).includes(x));
  if (leak) results.checks.push({ id: "SD-nolog", name: "no secret in the results", verdict: "FAIL", details: {} });
  writeFileSync(join(OUT, "qr-screen-desktop.json"), JSON.stringify(results, null, 2) + "\n");
  server.close();
  try { await ff.close(); } catch { /* gone */ }
  const bad = results.checks.filter((c) => c.verdict === "FAIL" || c.verdict === "ERROR").length;
  console.log(`\n${results.checks.filter((c) => c.verdict === "PASS").length} PASS, ${bad} FAIL/ERROR, firefox ${results.firefox ?? "?"}`);
  process.exit(bad ? 1 : 0);
}
