// SCRATCH (not committed as a test): RC1 2-5 (real toolbar scan, as 1-9 to 1-11) and 2-7 (Edge popup
// rapid open/close) on the reviewed RC1 Chromium package, visible browser, REAL Windows mouse input on
// the pinned toolbar button and in the popup (os-input.ps1 -Family chromium: acts only on windows of
// this browser process). The capture tab itself is driven by CDP, as in the Firefox run. Synthetic data.
// Usage: node test/chromium/rc1-real-toolbar-scratch.mjs <browser-exe> <extensionDir> <out.json> [cycles]
import { writeFileSync, mkdtempSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { launchChromium, sleep } from "./cdp.mjs";
import { startOsInput } from "../browser/os-input.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const [BROWSER, EXT_ARG, OUT, CYCLES = "20"] = process.argv.slice(2);
const EXT = resolve(EXT_ARG);
const edge = /msedge/i.test(BROWSER);
const PW = "Synthetic-RC1-Chromium-2026";
const qrcode = createRequire(import.meta.url)("qrcode-generator");
const qrHtml = (secret, issuer) => { const q = qrcode(0, "M"); q.addData(`otpauth://totp/${encodeURIComponent(issuer)}:qr%40example.test?secret=${secret}&issuer=${encodeURIComponent(issuer)}`); q.make();
  return `<!doctype html><meta charset="utf-8"><title>RC1 QR-Testkarte</title><body style="margin:0;background:#fff"><p style="font:16px sans-serif;margin:20px">Synthetic QR test card</p><img alt="synthetic QR" src="${q.createDataURL(6, 4)}" style="position:absolute;left:420px;top:160px;width:240px;image-rendering:pixelated"></body>`; };
let html = "";
const server = createServer((q, s) => { s.setHeader("content-type", "text/html; charset=utf-8"); s.end(html); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PAGE = `http://127.0.0.1:${server.address().port}/card.html`;
const results = { browser: BROWSER, checks: [] };
const record = (id, name, pass, details) => { results.checks.push({ id, name, verdict: pass ? "PASS" : "FAIL", details }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${name}`); };
const save = () => writeFileSync(OUT, JSON.stringify(results, null, 2));

async function launch(profile) {
  const br = await launchChromium({ browser: BROWSER, extensionDir: EXT, port: edge, profile });
  let id = br.extensionId;
  if (edge) { // port mode guesses a built-in extension's id: find ours by its manifest
    await sleep(3000);
    for (const t of (await br.targets()).filter((x) => x.url.endsWith("/background.js"))) {
      const host = new URL(t.url).host;
      const s = await br.attach((await br.cdp("Target.createTarget", { url: `chrome-extension://${host}/manifest.json` })).targetId);
      await sleep(500);
      if (/Compact TOTP|__MSG_extName__/.test(await br.evaluate(s, "document.body.textContent").catch(() => ""))) id = host;
    }
  }
  return { br, id };
}

let br, osInput;
try {
  // 1. The unpacked id follows from the package path: learn it, then start a fresh profile in which
  //    the button is pinned (Chrome and Edge put a new extension only into the extensions menu).
  const first = await launch();
  const ID = first.id;
  await first.br.close();
  const profile = mkdtempSync(join(tmpdir(), "cta-rc1-real-"));
  mkdirSync(join(profile, "Default"));
  writeFileSync(join(profile, "Default", "Preferences"), JSON.stringify({ extensions: { pinned_extensions: [ID] } }));
  ({ br } = await launch(profile));
  results.version = br.version; results.extensionId = ID; results.pid = br.proc.pid;
  const BASE = `chrome-extension://${ID}/`;
  // Not br.openTab: in Edge port mode it uses the guessed id of a built-in extension, not ours.
  const optId = await br.attach((await br.cdp("Target.createTarget", { url: `${BASE}options/options.html` })).targetId);
  for (let i = 0; i < 40; i++) { try { if (await br.evaluate(optId, "document.readyState") === "complete") break; } catch { /* loading */ } await sleep(100); }
  const opt = { sessionId: optId, ev: (e) => br.evaluate(optId, e) };
  // Gate before any setup or OS input: this tab must be CTA's options page in this test profile.
  results.optionsPage = await opt.ev(`({ href: location.href, runtimeId: chrome.runtime.id, name: chrome.i18n.getMessage("extName"), hasBrowser: typeof browser !== "undefined" })`).catch((e) => ({ error: String(e) }));
  results.optionsPage.profile = profile;
  const okPage = results.optionsPage.href === `${BASE}options/options.html` && results.optionsPage.runtimeId === ID
    && /Compact TOTP/.test(results.optionsPage.name ?? "") && results.optionsPage.hasBrowser;
  console.log(`${okPage ? "OK  " : "STOP"}  options page: ${JSON.stringify(results.optionsPage)}`);
  if (!okPage) throw new Error("not CTA's options page in the test profile; no input sent");
  const msg = (cmd, a = {}) => opt.ev(`browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`);
  await msg("setup", { password: PW, confirm: PW });
  const NAMES = process.env.MODE === "resize" ? Array.from({ length: 20 }, (_, i) => `Resize ${String(i + 1).padStart(2, "0")}`) : ["RC1 One", "RC1 Two", "RC1 Three"];
  for (const [i, n] of NAMES.entries()) {
    const rev = (await msg("listAccounts")).result.revision;
    await msg("addAccount", { revision: rev, account: { name: n, secret: syntheticSecret(70 + i) } });
  }
  const list = async () => (await msg("listAccounts")).result.accounts;
  const { targetId: cardId } = await br.cdp("Target.createTarget", { url: "about:blank" });
  const card = await br.attach(cardId);
  await br.cdp("Page.enable", {}, card);
  // Edge hands over from the spawned launcher to another browser process: the windows belong to
  // the browser process CDP reports, not to br.proc.pid.
  const info = await br.cdp("SystemInfo.getProcessInfo").catch(() => null);
  results.windowPid = info?.processInfo?.find((p) => p.type === "browser")?.id ?? br.proc.pid;
  osInput = await startOsInput(join(here, "../browser/os-input.ps1"), results.windowPid, "chromium");
  // Gate before the first click or key: (1) the window process runs the disposable profile,
  // (2) its window is in the foreground, (3) CTA's toolbar button is there. Any failure stops here.
  const cmdLine = execFileSync("powershell", ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter "ProcessId=${results.windowPid}").CommandLine`], { encoding: "utf8" });
  const norm = (p) => p.replace(/\//g, "\\").toLowerCase();
  results.gate = { windowPid: results.windowPid, spawnedPid: br.proc.pid, profile, profileInCmdLine: norm(cmdLine).includes(norm(profile)), isEdgeExe: /msedge\.exe/i.test(cmdLine) || !edge };
  results.focus = await osInput.send("focus");
  await sleep(800);
  const btnLine = await osInput.send("button Compact TOTP");
  results.button = btnLine;
  Object.assign(results.gate, { foreground: results.focus, button: btnLine });
  const gateOk = results.gate.profileInCmdLine && results.gate.isEdgeExe && results.focus === "OK" && btnLine.startsWith("BUTTON");
  console.log(`${gateOk ? "OK  " : "STOP"}  input gate: ${JSON.stringify(results.gate)}`);
  save();
  if (!gateOk) throw new Error("input gate failed; no click or key was sent");
  const [bx, by] = btnLine.split(" ").slice(1, 3).map(Number);
  const popupTarget = async (before) => (await br.targets()).find((t) => !before.has(t.targetId) && t.url === BASE + "popup/popup.html");
  // Real click on the pinned button; returns the popup's session once it has rendered its rows.
  async function openPopup() {
    const before = new Set((await br.targets()).map((t) => t.targetId));
    const input = [await osInput.send("focus"), await osInput.send(`toolbar ${bx} ${by}`)];
    let t = null; for (let i = 0; i < 40 && !t; i++) { await sleep(100); t = await popupTarget(before); }
    if (!t) return { input, popup: false };
    const s = await br.attach(t.targetId);
    let rows = 0; const t0 = Date.now();
    for (let i = 0; i < 50 && rows < NAMES.length; i++) { rows = await br.evaluate(s, `document.querySelectorAll(".row").length`).catch(() => 0); if (rows < NAMES.length) await sleep(100); }
    return { input, popup: true, targetId: t.targetId, s, rows, renderMs: Date.now() - t0 };
  }
  async function clickInPopup(s, sel) {
    const g = await br.evaluate(s, `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.hidden) return null; const r = e.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, sx: screenX, sy: screenY, ow: outerWidth, iw: innerWidth, oh: outerHeight, ih: innerHeight, dpr: devicePixelRatio }; })()`);
    if (!g) return "NO-ELEMENT";
    const x = Math.round((g.sx + (g.ow - g.iw) / 2 + g.x) * g.dpr), y = Math.round((g.sy + (g.oh - g.ih) + g.y) * g.dpr);
    return osInput.send(`click ${x} ${y}`);
  }
  const gone = async (id) => { for (let i = 0; i < 40; i++) { if (!(await br.targets()).some((t) => t.targetId === id)) return true; await sleep(150); } return false; };

  if (process.env.MODE === "resize") {
    // Prototype #140 (PR #141): real drag on the grip, as in proto-resize-firefox-scratch.mjs.
    const DX = 120, DY = -150;
    const measure = (s) => br.evaluate(s, `({ bodyW: document.body.offsetWidth, listH: document.getElementById("list").offsetHeight, winW: innerWidth, winH: innerHeight })`);
    const stored = () => opt.ev(`browser.storage.local.get("settings").then(({ settings }) => ({ popupWidth: settings?.popupWidth, listMaxHeight: settings?.listMaxHeight }))`);
    const closePopup = async (p) => { await osInput.send(`toolbar ${bx} ${by}`); await gone(p.targetId); await sleep(400); };
    const p1 = await openPopup();
    await sleep(500);
    const before = await measure(p1.s);
    const g = await br.evaluate(p1.s, `(() => { const r = document.getElementById("resizeGrip").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, sx: screenX, sy: screenY, ow: outerWidth, iw: innerWidth, oh: outerHeight, ih: innerHeight, dpr: devicePixelRatio }; })()`);
    const gx = Math.round((g.sx + (g.ow - g.iw) / 2 + g.x) * g.dpr), gy = Math.round((g.sy + (g.oh - g.ih) + g.y) * g.dpr);
    const drag = await osInput.send(`drag ${gx} ${gy} ${Math.round(DX * g.dpr)} ${Math.round(DY * g.dpr)}`);
    await sleep(800);
    const after = await measure(p1.s).catch((e) => ({ error: String(e) }));
    const saved = await stored();
    record("R-1", `real drag on the grip (+${DX}, ${DY}): popup content and window resized, values saved`,
      drag === "OK" && Math.abs(after.bodyW - (before.bodyW + DX)) <= 6 && Math.abs(after.listH - (before.listH + DY)) <= 6 && Math.abs(after.winW - after.bodyW) <= 6
        && saved.popupWidth === after.bodyW && Math.abs(saved.listMaxHeight - after.listH) <= 1, { input: p1.input, drag, before, after, saved });
    await closePopup(p1);
    const p2 = await openPopup();
    await sleep(500);
    const reopened = await measure(p2.s);
    record("R-2", "next opening uses the saved width and list ceiling", Math.abs(reopened.bodyW - saved.popupWidth) <= 1 && Math.abs(reopened.listH - saved.listMaxHeight) <= 1, { reopened, saved });
    await closePopup(p2);
    await br.cdp("Page.navigate", { url: BASE + "options/options.html#appearance" }, opt.sessionId).catch(() => {});
    await sleep(1500);
    const note = await opt.ev(`({ note: document.getElementById("popupSizeNote").textContent, disabled: document.getElementById("restoreAutoSize").disabled })`);
    await opt.ev(`document.getElementById("restoreAutoSize").click(), true`);
    await sleep(800);
    const restored = await stored();
    const p3 = await openPopup();
    await sleep(500);
    const auto = await measure(p3.s);
    record("R-3", "'Restore automatic size': settings back to auto, next opening automatic (270-360 px, list <= 560 px)",
      !note.disabled && restored.popupWidth === "auto" && restored.listMaxHeight === "auto" && auto.bodyW >= 270 && auto.bodyW <= 360 && auto.listH <= 560, { note, restored, auto });
    save();
  }
  if (process.env.MODE !== "2-7" && process.env.MODE !== "resize") {
    const ev = (s, e) => br.evaluate(s, e);
    const waitFor = async (s, cond, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await ev(s, `!!(${cond})`).catch(() => false)) return true; await sleep(150); } return false; };
    async function realRun(secret, issuer) {
      html = qrHtml(secret, issuer);
      await br.cdp("Page.navigate", { url: `${PAGE}?${encodeURIComponent(issuer)}` }, card);
      await br.cdp("Target.activateTarget", { targetId: cardId });
      await sleep(800);
      const before = new Set((await br.targets()).map((t) => t.targetId));
      const p = await openPopup();
      if (!p.popup) return { ...p };
      const input = [...p.input, await clickInPopup(p.s, "#scan")];
      await sleep(500);
      if (await br.targets().then((ts) => ts.some((t) => t.targetId === p.targetId))) input.push(await clickInPopup(p.s, '.scan-choice[data-method="screen"]').catch(() => "popup-closed"));
      let cap = null;
      for (let i = 0; i < 60 && !cap; i++) { await sleep(150); cap = (await br.targets()).find((t) => !before.has(t.targetId) && t.type === "page" && t.url.startsWith(BASE + "options/options.html")) ?? null; }
      if (!cap) return { input, popup: true, cap: null };
      const s = await br.attach(cap.targetId);
      const shown = await waitFor(s, `!document.getElementById("captureOverlay").hidden && document.getElementById("captureImage").naturalWidth > 0`, 10000);
      return { input, popup: true, cap: cap.targetId, s, shown };
    }
    async function select(s) {
      const geo = await ev(s, `(() => { const i = document.getElementById("captureImage").getBoundingClientRect(); return { x: i.left, y: i.top, w: i.width }; })()`);
      const pageWidth = await ev(card, "innerWidth");
      const k = geo.w / pageWidth;
      const [x1, y1, x2, y2] = [400, 140, 680, 420].map((v, i) => Math.round((i % 2 ? geo.y : geo.x) + v * k));
      for (const [type, x, y] of [["mouseMoved", x1, y1], ["mousePressed", x1, y1], ["mouseMoved", (x1 + x2) / 2, (y1 + y2) / 2], ["mouseMoved", x2, y2], ["mouseReleased", x2, y2]]) {
        await br.cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 }, s);
        await sleep(40);
      }
      await sleep(200);
      await ev(s, `document.getElementById("captureScan").click(), true`);
      return waitFor(s, `!document.getElementById("qrPreview").hidden`, 10000);
    }
    const cardFront = () => ev(card, "document.visibilityState === 'visible'");
    const escape = (s) => br.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, s)
      .then(() => br.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }, s));
    const n0 = (await list()).length;
    // 1-9: setting on (default): add -> scan tab closes, card in front, stored
    const r9 = await realRun(syntheticSecret(81), "RC1 Real On");
    const p9 = !!r9.shown && await select(r9.s);
    if (p9) await ev(r9.s, `document.getElementById("qrAdd").click(), true`);
    const c9 = { ...r9, s: undefined, preview: p9, closed: p9 && await gone(r9.cap), cardFront: await cardFront(), stored: (await list()).some((a) => a.name === "RC1 Real On (qr@example.test)") };
    record("2-5/1-9", "real toolbar click + real popup click, screen region, add: scan tab closes, card in front, stored", c9.shown && c9.preview && c9.closed && c9.cardFront && c9.stored, c9);
    save();
    // 1-11 (setting on): Escape during the selection
    const r11 = await realRun(syntheticSecret(82), "RC1 Real Esc");
    if (r11.shown) await escape(r11.s);
    const c11 = { ...r11, s: undefined, closed: !!r11.shown && await gone(r11.cap), cardFront: await cardFront(), count: (await list()).length };
    record("2-5/1-11", "Escape during the selection (real toolbar click): scan tab closes, card in front, nothing stored", c11.closed && c11.cardFront && c11.count === n0 + 1, c11);
    save();
    // 1-10: setting off -> the scan tab stays with the saved status
    await opt.ev(`(async () => { const f = document.getElementById("settingsForm").elements.scanCloseCapture; if (f.checked) f.click(); return true; })()`);
    await sleep(800);
    const off = await opt.ev(`browser.storage.local.get("settings").then(({ settings }) => settings?.scanCloseCapture === false)`);
    const r10 = await realRun(syntheticSecret(83), "RC1 Real Off");
    const p10 = !!r10.shown && await select(r10.s);
    if (p10) await ev(r10.s, `document.getElementById("qrAdd").click(), true`);
    await sleep(1500);
    const c10 = { ...r10, s: undefined, off, preview: p10, kept: !!r10.cap && (await br.targets()).some((t) => t.targetId === r10.cap),
      status: r10.s && await ev(r10.s, `document.getElementById("qrStatus").textContent`).catch(() => null), stored: (await list()).some((a) => a.name === "RC1 Real Off (qr@example.test)") };
    record("2-5/1-10", "setting off: the scan tab stays with the saved status, account stored", c10.off && c10.preview && c10.kept && c10.stored, c10);
    save();
    if (r10.cap) await br.cdp("Target.closeTarget", { targetId: r10.cap }).catch(() => {});
  }

  if (edge && (process.env.MODE ?? "2-7") === "2-7" || edge && !process.env.MODE) {
    // 2-7: rapid open/close with real clicks on the button; the second click closes the popup.
    await br.cdp("Target.activateTarget", { targetId: cardId });
    const cycles = [];
    for (let i = 0; i < Number(CYCLES); i++) {
      const at = new Date().toISOString();
      const p = await openPopup();
      const c = { i, at, input: p.input, popup: p.popup, rows: p.rows ?? 0, renderMs: p.renderMs ?? null };
      if (p.popup) { c.closeInput = await osInput.send(`toolbar ${bx} ${by}`); c.closed = await gone(p.targetId); }
      c.ok = c.popup && c.rows === 3 && c.closed;
      cycles.push(c); console.log(JSON.stringify(c));
      await sleep(300);
    }
    const bad = cycles.filter((c) => !c.ok);
    record("2-7", `Edge: popup opened ${CYCLES}x by real clicks on the button, rendered completely each time and closed again`, bad.length === 0, { failures: bad, cycles });
    save();
  }
} catch (e) {
  console.error(e); record("ERR", "aborted", false, { error: String(e?.stack ?? e) });
} finally {
  osInput?.close();
  try { await br?.close(); } catch { /* gone */ }
  server.close();
  results.finishedAt = new Date().toISOString();
  save();
}
