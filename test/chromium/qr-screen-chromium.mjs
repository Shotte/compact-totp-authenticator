// End-to-end screen-region QR scan in Chrome and Edge (1.1). Like test/browser/qr-screen-desktop.mjs
// for Firefox: automation cannot produce the activeTab grant of a real toolbar click, so a
// TEST-ONLY copy of the Chromium build gets host_permissions <all_urls> (never shipped); the real
// activeTab path is NOT_TESTED here. Synthetic data only.
// Usage: node test/chromium/qr-screen-chromium.mjs <browser binary> [--port]
import { createServer } from "node:http";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { launchChromium, sleep } from "./cdp.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const BROWSER = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = process.argv.includes("--port");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/chromium/results");
mkdirSync(OUT, { recursive: true });
const qrcode = createRequire(import.meta.url)("qrcode-generator");
const SECRET = syntheticSecret(52), PW = "Synthetic-Chromium-Screen-2026";
const SECRET_FAIL = syntheticSecret(55), SECRET_OFF = syntheticSecret(56); // one QR code per add, or the second is a duplicate
const SECRET_REG = syntheticSecret(58);
const SECRETS = [SECRET, SECRET_FAIL, SECRET_OFF, SECRET_REG];
const results = { startedAt: new Date().toISOString(), suite: "qr-screen-chromium", checks: [] };
const record = (id, name, pass, details = {}) => { const verdict = pass ? "PASS" : "FAIL"; results.checks.push({ id, name, verdict, details }); console.log(`${verdict.padEnd(10)} ${id} ${name} ${JSON.stringify(details).slice(0, 400)}`); };
const notTested = (id, name, why) => { results.checks.push({ id, name, verdict: "NOT_TESTED", details: { why } }); console.log(`NOT_TESTED ${id} ${name} (${why})`); };

// Test-only build: the Chromium target plus host_permissions (never shipped).
const b = spawnSync(process.execPath, [join(root, "scripts/build-targets.mjs"), "chromium"], { encoding: "utf8" });
if (b.status !== 0) throw new Error("build: " + b.stderr);
const EXT = mkdtempSync(join(tmpdir(), "cta-qr-screen-chromium-"));
cpSync(join(root, "dist/targets/chromium"), EXT, { recursive: true });
const m = JSON.parse(readFileSync(join(EXT, "manifest.json"), "utf8"));
m.host_permissions = ["<all_urls>"];
writeFileSync(join(EXT, "manifest.json"), JSON.stringify(m, null, 2));

const qrHtml = (secret, issuer) => { const q = qrcode(0, "M"); q.addData(`otpauth://totp/${encodeURIComponent(issuer)}:qr%40example.test?secret=${secret}&issuer=${encodeURIComponent(issuer)}`); q.make();
  return `<!doctype html><meta charset="utf-8"><title>Synthetic QR</title><body style="margin:0;background:#fff">
<p style="font:16px sans-serif;margin:20px">Synthetic enrollment page</p><img alt="synthetic QR" src="${q.createDataURL(6, 4)}" style="position:absolute;left:420px;top:160px;width:240px;image-rendering:pixelated"></body>`; };
let html = qrHtml(SECRET, "Chromium Screen");
const server = createServer((req, res) => { res.setHeader("content-type", "text/html; charset=utf-8"); res.end(html); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PAGE = `http://127.0.0.1:${server.address().port}/qr.html`;

const br = await launchChromium({ browser: BROWSER, extensionDir: EXT, port: PORT, debugPort: 9371 });
results.browser = br.version;
const waitFor = async (t, cond, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await t.ev(cond)) return true; } catch { /* loading */ } await sleep(150); } return false; };
try {
  let opt = null;
  for (let i = 0; i < 20; i++) { // Edge may need a moment before extension pages work (as in chromium-check)
    opt = await br.openTab("options/options.html");
    if (await opt.ev("typeof browser !== 'undefined' && !!browser.runtime?.id").catch(() => false)) break;
    await br.cdp("Target.closeTarget", { targetId: opt.targetId }).catch(() => {});
    await sleep(500);
  }
  const msg = (cmd, a = {}) => opt.ev(`browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`);
  await msg("setup", { password: PW, confirm: PW });
  const { targetId: pageId } = await br.cdp("Target.createTarget", { url: PAGE });
  await sleep(800);
  const accounts = async () => (await msg("listAccounts")).result.accounts;
  // #84: typed text in the user's own options tab keeps it out of reuse, so every capture here opens its own tab.
  const TYPED = "typed, not saved";
  await waitFor(opt, `document.body.dataset.state === "unlocked" || document.body.dataset.locked`);
  await opt.ev(`document.getElementById("accountForm").elements.name.value = ${JSON.stringify(TYPED)}, true`);

  async function captureRun() {
    await br.cdp("Target.activateTarget", { targetId: pageId });
    await sleep(500);
    const before = new Set((await br.targets()).map((t) => t.targetId));
    const r = await msg("scanCapture");
    let cap = null;
    for (let i = 0; i < 40 && !cap; i++) { await sleep(150); cap = (await br.targets()).find((t) => !before.has(t.targetId) && t.type === "page" && t.url.includes("/options/options.html")) ?? null; }
    if (!cap) return { r, cap: null };
    const sessionId = await br.attach(cap.targetId);
    const t = { targetId: cap.targetId, sessionId, ev: (e) => br.evaluate(sessionId, e) };
    await waitFor(t, `!document.getElementById("captureOverlay").hidden && document.getElementById("captureImage").naturalWidth > 0`);
    return { r, cap: t };
  }
  const mouse = (t, type, x, y) => br.cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1, buttons: type === "mouseReleased" ? 0 : 1 }, t.sessionId);

  const run1 = await captureRun();
  if (!run1.cap) { record("SC-1", "screen capture opens the capture page", false, { capture: run1.r }); throw new Error("no capture page"); }
  const geo = await run1.cap.ev(`(() => { const i = document.getElementById("captureImage").getBoundingClientRect(); return { x: i.left, y: i.top, w: i.width }; })()`);
  const pageWidth = await (async () => { const s = await br.attach(pageId); return br.evaluate(s, "innerWidth"); })();
  const k = geo.w / pageWidth;
  const [x1, y1, x2, y2] = [400, 140, 680, 420].map((v, i) => Math.round((i % 2 ? geo.y : geo.x) + v * k));
  await mouse(run1.cap, "mousePressed", x1, y1);
  for (let s = 1; s <= 5; s++) await mouse(run1.cap, "mouseMoved", Math.round(x1 + (x2 - x1) * s / 5), Math.round(y1 + (y2 - y1) * s / 5));
  await mouse(run1.cap, "mouseReleased", x2, y2);
  await run1.cap.ev(`document.getElementById("captureScan").click(), true`);
  await waitFor(run1.cap, `!document.getElementById("qrPreview").hidden`);
  const p1 = await run1.cap.ev(`({ name: document.getElementById("qrName").value, masked: !/[A-Z2-7]{4}/.test(document.getElementById("qrSecretValue").textContent),
    overlayHidden: document.getElementById("captureOverlay").hidden, imageGone: !document.getElementById("captureImage").getAttribute("src") })`);
  const n0 = (await accounts()).length;
  const ids = async () => (await br.targets()).map((t) => t.targetId);
  const closes = async (id) => { for (let i = 0; i < 40; i++) { await sleep(150); if (!(await ids()).includes(id)) return true; } return false; };
  const pageSession = await br.attach(pageId);
  const sourceVisible = () => br.evaluate(pageSession, `document.visibilityState === "visible"`);
  await run1.cap.ev(`document.getElementById("qrAdd").click(), true`);
  // scanCloseCapture (default on): the tab was opened only for this scan, so it closes after the save.
  const c1 = { closed: await closes(run1.cap.targetId), sourceVisible: await sourceVisible(), optionsTabKept: (await ids()).includes(opt.targetId) };
  const stored = (await accounts()).find((a) => a.name === "Chromium Screen (qr@example.test)");
  record("SC-1", `${br.version}: capture of the active tab, rectangle drawn by mouse, offline decode, masked preview, explicit confirm stores exactly that account, capture leaves the page`,
    run1.r.ok && p1.name === "Chromium Screen (qr@example.test)" && p1.masked && p1.overlayHidden && p1.imageGone && !!stored && (await accounts()).length === n0 + 1,
    { capture: run1.r, geometry: { ...geo, pageWidth }, preview: p1, stored: !!stored });
  record("SC-1a", "scanCloseCapture on (default): after the saved add the scan-only tab closes, the source page is shown, the user's own options tab stays",
    c1.closed && c1.sourceVisible && c1.optionsTabKept, c1);
  const once = await msg("scanTake");
  record("SC-2", "the capture is handed out once", once.ok === false && once.reason === "screen-expired", { reason: once.reason });

  // Next QR code on the source page, select it in a fresh capture, wait for the preview.
  async function scanNext(secret, issuer) {
    html = qrHtml(secret, issuer);
    await br.evaluate(pageSession, "location.reload(), true");
    await sleep(800);
    const run = await captureRun();
    if (!run.cap) return run;
    await mouse(run.cap, "mousePressed", x1, y1);
    for (let s = 1; s <= 5; s++) await mouse(run.cap, "mouseMoved", Math.round(x1 + (x2 - x1) * s / 5), Math.round(y1 + (y2 - y1) * s / 5));
    await mouse(run.cap, "mouseReleased", x2, y2);
    await run.cap.ev(`document.getElementById("captureScan").click(), true`);
    run.preview = await waitFor(run.cap, `!document.getElementById("qrPreview").hidden`);
    return run;
  }

  // SC-1c: the save fails (empty name): the tab stays with the error, nothing stored, even with the setting on.
  const runF = await scanNext(SECRET_FAIL, "Chromium Fail");
  await runF.cap.ev(`document.getElementById("qrName").value = "", document.getElementById("qrAdd").click(), true`);
  await waitFor(runF.cap, `!!document.querySelector("#qrPreview .field-error")`);
  await sleep(1000);
  const cF = { preview: runF.preview, kept: (await ids()).includes(runF.cap.targetId), error: await runF.cap.ev(`(() => { const p = document.querySelector("#qrPreview .field-error"); return { text: p?.textContent ?? "", field: document.activeElement?.id, linked: !!p && document.getElementById("qrName").getAttribute("aria-describedby") === p.id }; })()`) };
  record("SC-1c", "a failed save (empty name) keeps the scan-only tab open with the error at the name field and stores nothing, also with scanCloseCapture on",
    cF.preview && cF.kept && cF.error.text.length > 5 && cF.error.field === "qrName" && cF.error.linked && (await accounts()).length === n0 + 1, cF);
  await br.cdp("Target.closeTarget", { targetId: runF.cap.targetId });

  // SC-1d: an options tab the user opened (not for a scan) stays after a saved add, with the setting on.
  const reg = await br.openTab("options/options.html");
  const regUnlocked = await waitFor(reg, `document.body.dataset.state === "unlocked"`);
  await reg.ev(`document.getElementById("qrUri").value = ${JSON.stringify(`otpauth://totp/Chromium%20Regular:qr%40example.test?secret=${SECRET_REG}&issuer=Chromium%20Regular`)}, document.getElementById("qrRead").click(), true`);
  const regPreview = await waitFor(reg, `!document.getElementById("qrPreview").hidden`);
  await reg.ev(`document.getElementById("qrAdd").click(), true`);
  await waitFor(reg, `document.getElementById("qrPreview").hidden`);
  await sleep(1000);
  const cR = { unlocked: regUnlocked, preview: regPreview, kept: (await ids()).includes(reg.targetId), stored: (await accounts()).some((a) => a.name === "Chromium Regular (qr@example.test)") };
  record("SC-1d", "a regular options tab (opened by the user) stays open after a saved add, also with scanCloseCapture on", cR.unlocked && cR.preview && cR.kept && cR.stored && (await accounts()).length === n0 + 2, cR);
  await br.cdp("Target.closeTarget", { targetId: reg.targetId });

  // SC-1b: the user turns scanCloseCapture off in the QR Scanner tab: the tab stays after the saved add.
  await opt.ev(`document.getElementById("settingsForm").elements.scanCloseCapture.click(), true`);
  const off = await waitFor(opt, `browser.storage.local.get("settings").then(({ settings }) => settings?.scanCloseCapture === false)`);
  const runO = await scanNext(SECRET_OFF, "Chromium Keep");
  await runO.cap.ev(`document.getElementById("qrAdd").click(), true`);
  await waitFor(runO.cap, `document.getElementById("qrPreview").hidden`);
  await sleep(1000);
  const cO = { off, preview: runO.preview, kept: (await ids()).includes(runO.cap.targetId), stored: (await accounts()).some((a) => a.name === "Chromium Keep (qr@example.test)") };
  record("SC-1b", "scanCloseCapture off: the saved add keeps the scan-only tab open", cO.off && cO.preview && cO.kept && cO.stored && (await accounts()).length === n0 + 3, cO);
  await br.cdp("Target.closeTarget", { targetId: runO.cap.targetId });

  const run2 = await captureRun();
  await br.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, run2.cap.sessionId);
  await br.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, run2.cap.sessionId)
    .catch((e) => { if (!/Session with given id not found/.test(e.message)) throw e; }); // keyDown already closes the tab; SC-3 checks that
  // #85: the tab was opened only for this selection, so Escape closes it and shows the source page
  // (independent of scanCloseCapture, which is off here).
  let closed = false;
  for (let i = 0; i < 40 && !closed; i++) { await sleep(150); closed = !(await ids()).includes(run2.cap.targetId); }
  const c2 = { closed, sourceVisible: await sourceVisible(), optionsTabKept: (await ids()).includes(opt.targetId) };
  record("SC-3", "Escape cancels the selection in a tab opened only for it (#85): that tab closes, the source page is shown again, the user's own options tab stays, nothing stored",
    c2.closed && c2.sourceVisible && c2.optionsTabKept && (await accounts()).length === n0 + 3, c2);
  // SC-3b: in a regular options tab (opened by the user, not for a scan) Escape changes nothing.
  await br.cdp("Target.activateTarget", { targetId: opt.targetId });
  for (const type of ["keyDown", "keyUp"]) await br.cdp("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, opt.sessionId);
  await sleep(500);
  record("SC-3b", "Escape in a regular options tab keeps the tab open and stores nothing", (await ids()).includes(opt.targetId) && (await accounts()).length === n0 + 3, {});

  record("SC-5", "#84: the user's own options tab kept its typed text through all captures",
    await opt.ev(`document.getElementById("accountForm").elements.name.value`) === TYPED, {});

  // SC-6: without the typed text the same tab takes the capture (#84); Escape ends it and keeps the tab.
  await opt.ev(`document.getElementById("cancelEdit").click(), true`);
  await br.cdp("Target.activateTarget", { targetId: pageId });
  await sleep(500);
  const optionTabs = async () => (await br.targets()).filter((t) => t.type === "page" && t.url.includes("/options/options.html")).length;
  const tabs6 = await optionTabs(), r6 = await msg("scanCapture");
  const inOpt = await waitFor(opt, `!document.getElementById("captureOverlay").hidden && document.getElementById("captureImage").naturalWidth > 0`);
  const during = await optionTabs();
  for (const type of ["keyDown", "keyUp"]) await br.cdp("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, opt.sessionId);
  const ended = await waitFor(opt, `document.getElementById("captureOverlay").hidden`);
  await sleep(1000);
  const c6 = { ok: r6.ok, inOpt, opened: during - tabs6, ended, kept: (await ids()).includes(opt.targetId) };
  record("SC-6", "#84: a screen capture uses the open options tab without unsaved input; Escape ends the selection and keeps that tab", c6.ok && inOpt && !c6.opened && ended && c6.kept, c6);

  const dump = await opt.ev(`Promise.all([browser.storage.local.get(null), browser.storage.session.get(null)]).then(([l, s]) => JSON.stringify([l, Object.keys(s)]))`);
  record("SC-4", "no secret, otpauth link or capture image in extension storage", SECRETS.every((x) => !dump.includes(x)) && !dump.includes("otpauth") && !dump.includes("data:image"), { size: dump.length });
  notTested("SC-real", "activeTab grant from a real toolbar click", "automation cannot click the toolbar; manual check with the shipped build");
} catch (e) {
  results.checks.push({ id: "ERR", name: "harness error", verdict: "ERROR", details: { message: e.message } });
  console.log("ERROR", e.message);
} finally {
  results.finishedAt = new Date().toISOString();
  if (SECRETS.some((x) => JSON.stringify(results).includes(x))) results.checks.push({ id: "SC-nolog", name: "no secret in the results", verdict: "FAIL", details: {} });
  const name = (results.browser ?? "unknown").replace(/[^A-Za-z0-9.]+/g, "-").toLowerCase();
  writeFileSync(join(OUT, `qr-screen-${name}.json`), JSON.stringify(results, null, 2) + "\n");
  server.close();
  await br.close();
  const bad = results.checks.filter((c) => c.verdict === "FAIL" || c.verdict === "ERROR").length;
  console.log(`\n${results.checks.filter((c) => c.verdict === "PASS").length} PASS, ${bad} FAIL/ERROR, ${results.browser}`);
  process.exit(bad ? 1 : 0);
}
