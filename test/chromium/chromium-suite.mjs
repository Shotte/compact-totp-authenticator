// Chromium functional suite (1.1-B2). Same check IDs as the Firefox suite
// (test/browser/run-browser-tests.mjs) where the behaviour is the same; a check that covers only
// part of its Firefox counterpart says so in its name. Real toolbar popup and options page of
// the Chromium build, driven over the DevTools protocol (trusted input via Input.dispatch*).
// Visible window, throwaway profile, synthetic data only. About 8 minutes.
// Usage: node test/chromium/chromium-suite.mjs [path-to-chrome-or-msedge] [--port]
// Writes $RESULTS_DIR (default test/chromium/results)/chromium-suite-<browser>.json.
// The session-key lifetime checks (keepalive, auto-lock periods, restarts) are in
// chromium-check.mjs. Platform differences: docs/evidence/1.1-b2/README.md.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual as same } from "node:util";
import { launchChromium, sleep } from "./cdp.mjs";
import { environment, gate, diagnostics, pageState, dirListing, within, popupCheckVerdict, lockRaceProblems, withPopupRecovery, recoveryVerdict } from "./report.mjs";
import { downloadsSince, checkExport, checkNoExport } from "./downloads.mjs";
import { syntheticAccounts, syntheticSecret, exportRoundTripAccounts, SCAN_REUSE_SECRETS } from "../helpers/fixtures.mjs";
import { scanReuseChecks } from "../helpers/scan-reuse-checks.mjs";
import { passwordFormChecks, changeWrongPasswordCheck, popupPasswordCheck } from "../helpers/password-form-checks.mjs";
import { parseExport, openExport } from "../../src/lib/export.js";
import { deriveKey } from "../../src/lib/kdf.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const BROWSER = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? process.env.CHROMIUM_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = process.argv.includes("--port");
const EXT = join(root, "dist/targets/chromium");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/chromium/results");
const DL = mkdtempSync(join(tmpdir(), "cta-chromium-dl-"));
const PW = "Synthetic-Chromium-Suite-2026", WRONG = "Wrong-Synthetic-Pass-2026", EXP = "Synthetic-Export-Pass-2026";
// Security-critical checks (security, vault, recovery, import/export, locking). FAIL, NOT_TESTED or
// missing fails the run (report.mjs). Layout, theme and keyboard checks report but do not gate on
// NOT_TESTED; their FAIL still fails the run.
const CRITICAL = ["B6-1", "B6-2", "B6-3", "C2-1", "C2-2", "C2-4", "C2-5", "C2-5b", "C2-6", "C2-7-400", "C2-7-1200", "C2-8-350",
  "C3-2", "C3-3", "C4-1", "C4-2", "C4-3", "C4-5", "C4-6", "C4-7", "C4-9", "R-1", "R-3", "C5-1", "C5-2", "C5-3", "C5-4", "C5-5", "C6-3", "B3-copy"];
const results = { startedAt: new Date().toISOString(), environment: environment(), suite: "chromium-functional", checks: [] };
// #75: a popup the browser closed and the harness reopened during a check is named in that check,
// because state read afterwards (for example visibility and focus) belongs to the new popup.
let reopensSeen = 0;
// Diagnostics only: read the current popup session directly, never through the reopening wrapper.
const popupState = () => (pop ? pageState({ ev: (e) => br.evaluate(pop.sessionId, e) }) : { error: "no popup" });
const reopensDuringCheck = () => { const n = (results.popupReopens?.length ?? 0) - reopensSeen; reopensSeen += n; return n; };
// pass: true/false, or a verdict string (RECOVERED, #115).
const record = (id, name, pass, details = {}) => { const verdict = typeof pass === "string" ? pass : pass ? "PASS" : "FAIL"; const reopened = reopensDuringCheck(); if (reopened) details = { ...details, popupReopenedDuringCheck: reopened }; results.checks.push({ id, name, verdict, details }); console.log(`${verdict.padEnd(10)} ${id} ${name}`); if (!pass) console.log("           ", JSON.stringify(details).slice(0, 400)); };
const notTested = (id, name, why) => { const reopened = reopensDuringCheck(); results.checks.push({ id, name, verdict: "NOT_TESTED", details: { why, ...(reopened ? { popupReopenedDuringCheck: reopened } : {}) } }); console.log(`NOT_TESTED ${id} ${name} (${why})`); };
const platformDiff = (id, name, why) => { results.checks.push({ id, name, verdict: "PLATFORM_DIFFERENCE", details: { why } }); console.log(`PLATFORM   ${id} ${name} (${why})`); };

if (spawnSync(process.execPath, [join(root, "scripts/build-targets.mjs"), "chromium"]).status !== 0) throw new Error("build failed");

let br, opt, pop = null;
// #115 self-test only: CTA_SIMULATE_POPUP_LOSS=B3-real-1 closes the popup target once right before
// the B3-real-1 measurement (expects B3-real-1 RECOVERED). Never set in ci.yml.
const SIMULATE_LOSS = process.env.CTA_SIMULATE_POPUP_LOSS || null;
const msg = (cmd, args = {}) => opt.ev(`browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`);
const okr = (r, what) => { if (!r.ok) throw new Error(`${what}: ${JSON.stringify(r)}`); return r.result; };
async function waitFor(page, cond, timeout = 8000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { try { if (await page.ev(`!!(${cond})`)) return true; } catch { /* loading */ } await sleep(80); }
  return false;
}
async function optionsPage() {
  for (let i = 0; i < 20; i++) {
    opt = await br.openTab("options/options.html");
    if (await opt.ev("typeof browser !== 'undefined' && !!browser.runtime?.id").catch(() => false)) return opt;
    await br.cdp("Target.closeTarget", { targetId: opt.targetId }).catch(() => {});
    await sleep(500);
  }
  throw new Error("options page not available");
}
// action.openPopup() needs a focused, active browser window. Right after a restart or a
// closed popup Chromium sometimes reports no active window or opens nothing; the harness then
// refocuses and tries again (at most 3 attempts, each retry recorded in results.popupRetries).
async function openPopup() {
  await closePopup();
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const before = new Set((await br.targets()).map((t) => t.targetId));
    await br.cdp("Target.activateTarget", { targetId: opt.targetId }).catch(() => {});
    try {
      await opt.ev("browser.windows.getCurrent().then((w) => browser.windows.update(w.id, { focused: true }).then(() => browser.action.openPopup({ windowId: w.id }))).then(() => true)");
    } catch (e) { lastError = e.message; }
    for (let i = 0; i < 50; i++) {
      const t = (await br.targets()).find((x) => !before.has(x.targetId) && x.url.endsWith("/popup/popup.html"));
      if (t) {
        const sessionId = await br.attach(t.targetId);
        // If the browser closes the popup on its own between two steps (seen once in Edge on CI),
        // reopen it once and repeat the read; every such reopen is recorded in results.popupReopens.
        // A check that depends on the closed popup's state still fails on its own condition.
        const ev = async (e, again = true) => {
          try { return await br.evaluate(sessionId, e); } catch (err) {
            if (!again || !/Session with given id not found|No target with given id/.test(err.message)) throw err;
            (results.popupReopens ??= []).push({ at: new Date().toISOString(), expression: e.slice(0, 80) });
            pop = null;
            const fresh = await openPopup();
            await waitFor(fresh, "document.readyState === 'complete'");
            return fresh.ev(e, false);
          }
        };
        pop = { targetId: t.targetId, sessionId, ev };
        await waitFor(pop, "document.readyState === 'complete'");
        if (attempt > 1) (results.popupRetries ??= []).push({ attempt, lastError });
        return pop;
      }
      await sleep(100);
    }
    lastError ??= "no popup target";
    await sleep(1000);
  }
  throw new Error(`toolbar popup did not open after 3 attempts (${lastError})`);
}
async function closePopup() { if (pop) { await br.cdp("Target.closeTarget", { targetId: pop.targetId }).catch(() => {}); pop = null; await sleep(300); } }
// Trusted input in a page (Input.dispatch* runs in the browser process: real user activation).
async function click(page, selector) {
  const r = await page.ev(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
  if (!r) throw new Error(`no element ${selector}`);
  for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) {
    await br.cdp("Input.dispatchMouseEvent", { type, x: r.x, y: r.y, button: "left", clickCount: 1 }, page.sessionId);
  }
}
const KEYS = { Tab: [9, "\t"], Enter: [13, "\r"], ArrowDown: [40, ""], ArrowUp: [38, ""], Home: [36, ""], End: [35, ""], Escape: [27, ""], Space: [32, " "] };
async function key(page, name, shift = false) {
  const [code, text] = KEYS[name];
  await br.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: name === "Space" ? " " : name, code: name, windowsVirtualKeyCode: code, text, unmodifiedText: text, modifiers: shift ? 8 : 0 }, page.sessionId);
  await br.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: name === "Space" ? " " : name, code: name, windowsVirtualKeyCode: code, modifiers: shift ? 8 : 0 }, page.sessionId);
}
async function setFile(page, selector, path) {
  const { result } = await br.cdp("Runtime.evaluate", { expression: `document.querySelector(${JSON.stringify(selector)})` }, page.sessionId);
  await br.cdp("DOM.setFileInputFiles", { files: [path], objectId: result.objectId }, page.sessionId);
}
async function fill(page, formId, values) {
  await page.ev(`(() => { const f = document.getElementById(${JSON.stringify(formId)}).elements;
    for (const [k, v] of Object.entries(${JSON.stringify(values)})) { const el = f[k]; if (el.type === "checkbox") el.checked = v; else el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }
    return true; })()`);
}
const pfEv = async (src) => JSON.parse(await opt.ev(`(${src})().then((v) => JSON.stringify(v ?? null))`));
const submit = (page, formId) => page.ev(`(document.getElementById(${JSON.stringify(formId)}).requestSubmit(), true)`);
const statusOf = (page) => page.ev(`(() => { const s = [...document.querySelectorAll(".status, .field-error")].find((e) => e.textContent && e.dataset.kind !== "progress"); return s ? { text: s.textContent, kind: s.className === "field-error" ? "error" : s.dataset.kind, area: s.id } : null; })()`);
async function settle(page, timeout = 20000) { await waitFor(page, `![...document.querySelectorAll(".status")].some((e) => e.dataset.kind === "progress")`, timeout); return statusOf(page); }
async function seed(accounts) {
  let { revision } = okr(await msg("listAccounts"), "list");
  for (const a of accounts) revision = okr(await msg("addAccount", { revision, account: a }), "add").revision;
  return revision;
}
async function clearAccounts() {
  let { revision, accounts } = okr(await msg("listAccounts"), "list");
  for (const a of accounts) revision = okr(await msg("deleteAccount", { id: a.id, revision }), "delete").revision;
}
const downloads = () => readdirSync(DL).filter((f) => !f.endsWith(".crdownload") && !f.endsWith(".tmp"));
// A finished download (#75 B3): the file the browser reported with Browser.downloadWillBegin
// since `sinceMs`, completed, on disk and holding complete JSON (bytes may still be flushing).
// Never "the first file in the folder": Chrome writes its own downloads.htm there.
async function awaitDownload(sinceMs, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const d = downloadsSince(br.events(), sinceMs).find((x) => x.state === "completed");
    if (d?.file) { try { JSON.parse(readFileSync(join(DL, d.file), "utf8")); return d.file; } catch { /* still writing */ } }
    await sleep(150);
  }
  return null;
}
// A file the browser itself holds open (Chrome's downloads.htm) is recorded, not fatal; a CTA
// export that cannot be removed still stops the run.
const clearDownloads = () => {
  for (const f of readdirSync(DL)) {
    try { rmSync(join(DL, f), { force: true }); }
    catch (e) { if (/^cta-export-/.test(f)) throw e; (results.foreignDownloadFiles ??= []).push({ name: f, error: e.code ?? e.message, at: new Date().toISOString() }); }
  }
};
const SECRETS = () => [...SCAN_REUSE_SECRETS, ...[...syntheticAccounts(25), ...exportRoundTripAccounts()].map((a) => a.secret)];
const leaks = (text) => SECRETS().filter((s) => text.includes(s));

// Watchdog: the whole run must finish within 15 minutes; otherwise the results so far are
// written with an ERROR and the process exits with 1 (never a silent hang).
const watchdog = setTimeout(() => {
  results.checks.push({ id: "ERR", name: "harness watchdog", verdict: "ERROR", details: { message: "run exceeded 15 minutes" } });
  results.finishedAt = new Date().toISOString();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `chromium-suite-watchdog-${Date.now()}.json`), JSON.stringify(results, null, 2) + "\n");
  console.log("ERROR harness watchdog: run exceeded 15 minutes");
  try { br?.proc?.kill(); } catch { /* gone */ }
  process.exit(1);
}, 15 * 60_000);
watchdog.unref();
try {
  br = await launchChromium({ browser: BROWSER, extensionDir: EXT, port: PORT });
  results.browser = br.version;
  await br.cdp("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DL, eventsEnabled: true });
  await optionsPage();

  // B6-1: fresh install
  {
    const st = okr(await msg("status"), "status");
    const sens = await Promise.all(["getCodes", "listAccounts"].map((c) => msg(c)));
    const setupShown = await waitFor(opt, "document.body.dataset.state === 'locked' && document.body.dataset.locked === 'setup'");
    record("B6-1", "fresh install: not initialized, setup shown, sensitive commands rejected",
      st.initialized === false && st.unlocked === false && sens.every((r) => r.ok === false && r.error === "locked") && setupShown, { status: st, setupShown });
  }

  // C2-1: setup through the options UI
  {
    await passwordFormChecks({ ev: pfEv, record, forms: ["setupForm"], password: PW }); // #175
    await fill(opt, "setupForm", { password: PW, confirm: PW });
    await submit(opt, "setupForm");
    const unlocked = await waitFor(opt, "document.body.dataset.state === 'unlocked'", 15000);
    const cleared = await opt.ev(`[...document.querySelectorAll("#setupForm input")].every((i) => !i.value)`);
    const st = okr(await msg("status"), "status");
    record("C2-1", "setup via UI: vault created and unlocked, inputs cleared (Chromium: length rules are the shared code, unit-tested)", unlocked && cleared && st.initialized && st.unlocked, { unlocked, cleared, status: st });
  }

  // B4-1 (partial): create through the options UI; edit, reorder, delete and a stale revision through the same messages the UI sends
  {
    await fill(opt, "accountForm", { name: "UI Created", secret: syntheticSecret(600) });
    await submit(opt, "accountForm");
    const created = await waitFor(opt, `[...document.querySelectorAll("#accounts tr, #accounts li")].some((r) => r.textContent.includes("UI Created"))`, 8000);
    let { revision, accounts } = okr(await msg("listAccounts"), "list");
    const id = accounts.find((a) => a.name === "UI Created")?.id;
    revision = okr(await msg("updateAccount", { id, revision, patch: { name: "UI Edited" } }), "edit").revision;
    const stale = await msg("deleteAccount", { id, revision: revision - 1 });
    revision = okr(await msg("deleteAccount", { id, revision }), "delete").revision;
    const after = okr(await msg("listAccounts"), "list").accounts.length;
    record("B4-1", "accounts (partial): create via the options UI; edit and delete; a stale revision is rejected",
      created && !!id && stale.ok === false && stale.error === "conflict" && after === 0, { created, stale: stale.error, remaining: after });
  }

  // Popup with 25 accounts
  await seed(syntheticAccounts(25));
  await openPopup();
  {
    // #115: reads go to the current popup session directly (no silent reopen by the pop.ev wrapper).
    // A documented popup-target loss is recovered once (withPopupRecovery) and the check is then
    // RECOVERED, never PASS; a second loss, a popup that never gets ready or a wrong layout is FAIL.
    const direct = { ev: (e) => pop.ev(e, false) };
    const lostId = pop.targetId;
    const READY = `document.body.dataset.rendered === "25" && document.querySelectorAll("#list li").length === 25`;
    const { value, recovery } = await withPopupRecovery({
      read: async () => {
        const ready = await waitFor(direct, READY, 8000);
        if (SIMULATE_LOSS === "B3-real-1" && !results.simulatedPopupLoss) { results.simulatedPopupLoss = "B3-real-1"; await br.cdp("Target.closeTarget", { targetId: pop.targetId }).catch(() => {}); await sleep(300); }
        const m = await direct.ev(`(() => { const rows = [...document.querySelectorAll("#list li")]; const h = rows.map((r) => Math.round(r.getBoundingClientRect().height));
          return { rows: rows.length, heights: [...new Set(h)], width: document.documentElement.getBoundingClientRect().width, height: document.documentElement.getBoundingClientRect().height, inner: [innerWidth, innerHeight] }; })()`);
        return { ready, ...m };
      },
      targetGone: async () => !(await br.targets().catch(() => [])).some((t) => t.targetId === lostId),
      reopen: async () => { pop = null; await openPopup(); },
      // Ready = all 25 accounts rendered in a popup with a real viewport. Run 49389205985 measured a
      // reopened popup before the browser had given it a window: a 25 × 25 viewport and no rows.
      ready: async () => { const t0 = Date.now(); const ok = await waitFor(direct, `${READY} && innerWidth > 100 && innerHeight > 100`, 8000); return { ok, ms: Date.now() - t0 }; },
    });
    const m = value ?? {};
    const pass = !!value && m.ready && m.rows === 25 && m.heights.length === 1 && m.heights[0] === 25 && m.inner[0] <= 800 && m.inner[1] <= 600;
    record("B3-real-1", "real toolbar popup: 25 accounts, 25 px rows, within the Chromium popup limit of 800 × 600",
      recoveryVerdict(pass, recovery), recovery ? { ...m, popupLoss: recovery } : m);
    if (recovery) (results.popupLosses ??= []).push({ check: "B3-real-1", ok: recovery.ok });
    if (!pop) await openPopup(); // after a failed recovery B3-real-3 still measures a fresh popup
    await pop.ev(`document.querySelector("#list li:last-child")?.scrollIntoView(), true`);
    const s = await pop.ev(`(() => { const last = document.querySelector("#list li:last-child").getBoundingClientRect(), foot = document.querySelector("footer").getBoundingClientRect();
      return { lastVisible: last.bottom <= foot.top + 1 && last.top >= 0, footerVisible: foot.bottom <= innerHeight + 1 && foot.height > 0 }; })()`);
    record("B3-real-3", "real popup: list scrolls to the last account; footer stays visible", s.lastVisible && s.footerVisible, s);
  }

  // B3-copy / B3-real-4: click-to-copy with trusted input; clipboard read back afterwards
  {
    // #75 B1. Local probe 2026-12-06 (Edge 158, 15 + 5 + 4 rounds): Edge closed the toolbar popup at
    // a fixed point about 5.3 s after the browser start, whatever the popup was doing; later popups
    // stayed open and the indicator reset after about 1.03 s. So the check starts no earlier than
    // POPUP_SETTLE_MS after the launch (usually already over; the wait is recorded), the popup must be
    // open, visible and focused right before the click, and the whole check reads the ORIGINAL popup
    // session only: a popup reopened by the harness would show "reset" without any copy.
    const POPUP_SETTLE_MS = 8000;
    const settleWaitMs = Math.max(0, POPUP_SETTLE_MS - br.elapsed());
    if (settleWaitMs) await sleep(settleWaitMs);
    let before = await popupState();
    let preparedByReopen = false;
    if (before.visibilityState !== "visible" || before.hasFocus !== true) {
      // Before the click no assertion has started: opening the popup again is preparation.
      await openPopup();
      await waitFor(pop, `document.body.dataset.rendered === "25"`);
      preparedByReopen = true;
      before = await popupState();
    }
    const target = pop.targetId, mark = br.elapsed();
    const sid = pop.sessionId;
    const orig = { sessionId: sid, ev: (e) => within(br.evaluate(sid, e), 3000) };
    let expectedCode = null, clickError = null;
    const t0 = Date.now();
    try {
      await orig.ev(`document.querySelector("#list li:first-child").scrollIntoView(), true`);
      expectedCode = await orig.ev(`document.querySelector("#list li:first-child .code")?.textContent?.replace(/\\s/g, "") ?? null`);
      await click(orig, "#list li:first-child .row");
    } catch (e) {
      clickError = e.message;
      await sleep(500); // let the browser's target event arrive before deciding the cause
      if (!br.events().some((x) => x.ms >= mark && x.method === "Target.targetDestroyed" && x.targetId === target)) throw e;
    }
    const copied = clickError ? false : await waitFor(orig, `document.querySelector("#list .row").dataset.copied === "ok"`, 3000);
    const announce = clickError ? null : await orig.ev(`document.getElementById("announce").textContent`).catch(() => null);
    const reset = clickError ? false : await waitFor(orig, `!document.querySelector("#list .row").dataset.copied`, 3000);
    const elapsedMs = Date.now() - t0;
    const after = await pageState(orig);
    const closedByBrowser = br.events().some((e) => e.ms >= mark && e.method === "Target.targetDestroyed" && e.targetId === target);
    const popupEvents = br.events().filter((e) => e.ms >= mark - 2000 && (/popup\.html/.test(e.url ?? "") || e.targetId === target || (e.method === "Target.targetCreated" && e.type === "page"))).slice(-10);
    const evidence = { copied, announce, reset, elapsedMs, settleWaitMs, sinceLaunchMs: mark, preparedByReopen, before, after, closedByBrowser, clickError, ...(reset && !closedByBrowser ? {} : { popupEvents }) };
    const copyName = "click copies (writeText resolved), indicator shown and reset";
    if (popupCheckVerdict({ passed: copied && reset && !!announce, closedByBrowser }) === "NOT_TESTED") {
      // The browser, not CTA, ended the measurement. B3-copy is critical, so the gate still fails.
      const reopened = reopensDuringCheck();
      results.checks.push({ id: "B3-copy", name: copyName, verdict: "NOT_TESTED", details: { why: "the browser closed the toolbar popup during the check (Target.targetDestroyed); no valid measurement", ...evidence, ...(reopened ? { popupReopenedDuringCheck: reopened } : {}) } });
      console.log(`NOT_TESTED B3-copy ${copyName} (the browser closed the popup during the check)`);
      console.log("           ", JSON.stringify(evidence).slice(0, 400));
    } else {
      record("B3-copy", copyName, copied && reset && !!announce, evidence);
    }
    // Reading the clipboard back needs a focused document; refocus the popup, at most 3 tries.
    let clip = null, readError = null;
    await br.cdp("Browser.grantPermissions", { origin: `chrome-extension://${br.extensionId}`, permissions: ["clipboardReadWrite"] }).catch(() => {});
    for (let i = 0; i < 3 && clip === null; i++) {
      await br.cdp("Target.activateTarget", { targetId: pop.targetId }).catch(() => {});
      await pop.ev(`window.focus(), true`).catch(() => {});
      try { clip = (await pop.ev(`navigator.clipboard.readText()`))?.replace(/\s/g, "") ?? ""; } catch (e) { readError = e.message.slice(0, 80); await sleep(300); }
    }
    const name = "real popup click-to-copy: trusted click (DevTools Input, browser-synthesized; not an OS mouse), the clipboard holds exactly the shown code";
    if (clip === null) notTested("B3-real-4", name, `clipboard could not be read back (${readError}); B3-copy covers the write`);
    else record("B3-real-4", name, copied && !!expectedCode && clip === expectedCode, { expected: expectedCode, clipboard: clip });
  }

  // B8-4: keyboard only
  {
    await openPopup();
    await waitFor(pop, `document.body.dataset.rendered === "25"`);
    await key(pop, "Tab");
    const first = await pop.ev(`(() => { const a = document.activeElement; return { inRow: !!a?.closest("#list li"), index: [...document.querySelectorAll("#list li")].indexOf(a?.closest("li")), listIsStop: a?.id === "list" }; })()`);
    await key(pop, "Tab");
    const second = await pop.ev(`[...document.querySelectorAll("#list li")].indexOf(document.activeElement?.closest("li"))`);
    await key(pop, "Enter");
    const copied = await waitFor(pop, `[...document.querySelectorAll("#list .row")][1]?.dataset.copied === "ok"`, 3000);
    const focusVisible = await pop.ev(`document.activeElement.matches(":focus-visible")`);
    record("B8-4", "keyboard only: first Tab lands on a row (list not a tab stop), Tab walks the rows, Enter copies the focused row, focus visible",
      first.inRow && first.index === 0 && !first.listIsStop && second === 1 && copied && focusVisible, { first, second, copied, focusVisible });
  }

  // B8-6 (#46): arrow keys move between rows, Home/End jump, no wrap-around
  {
    await openPopup();
    await waitFor(pop, `document.body.dataset.rendered === "25"`);
    const row = () => pop.ev(`[...document.querySelectorAll("#list .row")].indexOf(document.activeElement)`);
    await key(pop, "Tab"); const first = await row();
    await key(pop, "ArrowDown"); await key(pop, "ArrowDown"); const down2 = await row();
    await key(pop, "ArrowUp"); const up1 = await row();
    await key(pop, "End"); const end = await row();
    await key(pop, "ArrowDown"); const noWrapEnd = await row();
    await key(pop, "Home"); const home = await row();
    await key(pop, "ArrowUp"); const noWrapHome = await row();
    record("B8-6", "arrow keys (#46): Down/Up move one row, End/Home jump, no wrap-around",
      first === 0 && down2 === 2 && up1 === 1 && end === 24 && noWrapEnd === 24 && home === 0 && noWrapHome === 0,
      { first, down2, up1, end, noWrapEnd, home, noWrapHome });
  }

  // B8-7 (1.2 U1): popup search filters the list and Escape clears it
  {
    await openPopup();
    await waitFor(pop, `document.body.dataset.rendered === "25"`);
    const names = await pop.ev(`[...document.querySelectorAll("#list .row .name")].map((n) => n.textContent)`);
    const q = (() => { for (const name of names) { const c = name.slice(-4).trim(); const k = names.filter((x) => x.toLowerCase().includes(c.toLowerCase())).length; if (c.length >= 2 && !/\s/.test(c[0]) && k > 0 && k < 25) return c; } return names[0]; })(), expected = names.filter((n) => n.toLowerCase().includes(q.toLowerCase())).length;
    const hidden = await pop.ev(`document.getElementById("search").hidden`);
    await pop.ev(`(() => { document.getElementById("searchBtn").click(); const f = document.getElementById("search"); f.value = ${JSON.stringify(q.toUpperCase())}; f.dispatchEvent(new Event("input")); return true; })()`);
    const rows = await pop.ev(`document.querySelectorAll("#list .row").length`);
    await key(pop, "Escape");
    const after = await pop.ev(`({ hidden: document.getElementById("search").hidden, rows: document.querySelectorAll("#list .row").length })`);
    record("B8-7", "popup search: hidden by default, filters case-insensitively, Escape clears", hidden && rows === expected && expected > 0 && expected < 25 && after.hidden && after.rows === 25,
      { q, expected, hidden, rows, after });
  }

  // B7: themes in the real popup (explicit light/dark; auto follows the emulated color scheme)
  {
    const bg = () => pop.ev(`getComputedStyle(document.body).backgroundColor`);
    const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).map(Number); return (r + g + b) / 3; };
    const setTheme = async (theme) => { await opt.ev(`browser.storage.local.get("settings").then(({ settings }) => browser.storage.local.set({ settings: { ...(settings ?? {}), theme: ${JSON.stringify(theme)} } })).then(() => true)`); await openPopup(); await waitFor(pop, `document.body.dataset.rendered === "25"`); };
    await setTheme("light"); const light = await bg();
    await setTheme("dark"); const dark = await bg();
    await setTheme("auto");
    await br.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] }, pop.sessionId); await sleep(300);
    const autoDark = await bg();
    await br.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] }, pop.sessionId); await sleep(300);
    const autoLight = await bg();
    record("B7-light/dark", "appearance: explicit light and dark themes in the real popup", lum(light) > 200 && lum(dark) < 60, { light, dark });
    record("B7-auto", "theme auto follows live prefers-color-scheme changes", lum(autoDark) < 60 && lum(autoLight) > 200, { autoDark, autoLight, page: await popupState() });
  }

  // B6-2: no secrets in responses, DOM or storage; key never in storage
  {
    const codes = okr(await msg("getCodes"), "codes").codes;
    const popupDom = await pop.ev(`document.documentElement.outerHTML`);
    const optDom = await opt.ev(`document.documentElement.outerHTML`);
    const session = await opt.ev(`browser.storage.session.get(null).then((o) => JSON.stringify(o))`);
    const local = await opt.ev(`browser.storage.local.get(null).then((o) => JSON.stringify(o))`);
    const found = [...leaks(JSON.stringify(codes)), ...leaks(popupDom), ...leaks(optDom), ...leaks(session), ...leaks(local)];
    record("B6-2", "no secrets in responses, DOM or storage; the session key exists only as a memory marker (Chromium adapter)",
      found.length === 0 && /"\$memKey"/.test(session) && !/"kty"|"k":/.test(session), { leaks: found.length, sessionHasMarker: /"\$memKey"/.test(session) });
  }

  // C2-2: popup unlock, wrong password rejected without writing
  {
    okr(await msg("lock"), "lock");
    const localBefore = await opt.ev(`browser.storage.local.get(null).then((o) => JSON.stringify(o))`);
    await openPopup();
    await waitFor(pop, `!document.getElementById("unlockForm").hidden`);
    const tryPw = async (pw) => { await pop.ev(`(() => { const i = document.getElementById("password"); i.value = ${JSON.stringify(pw)}; document.getElementById("unlockForm").requestSubmit(); return true; })()`); };
    await tryPw(WRONG);
    const refused = await waitFor(pop, `!!document.getElementById("lockedMsg").textContent && document.getElementById("unlocked").hidden`, 8000);
    const localAfter = await opt.ev(`browser.storage.local.get(null).then((o) => JSON.stringify(o))`);
    await tryPw(PW);
    const shown = await waitFor(pop, `document.body.dataset.rendered === "25"`, 10000);
    record("C2-2", "popup unlock: a wrong password is rejected, storage.local byte-identical; the correct password shows codes", refused && localBefore === localAfter && shown, { refused, unchanged: localBefore === localAfter, shown });
  }

  // B6-3: lock wipes the key; popup shows the locked view
  {
    await click(pop, "#lock");
    const lockedView = await waitFor(pop, `!document.getElementById("locked").hidden`, 4000);
    const session = await opt.ev(`browser.storage.session.get(null).then((o) => JSON.stringify(o))`);
    const codes = await msg("getCodes");
    record("B6-3", "lock wipes the key; popup shows the locked view", lockedView && !/"session"/.test(session) && codes.ok === false && codes.error === "locked", { lockedView, session, getCodes: codes.error });
    okr(await msg("unlock", { password: PW }), "unlock");
  }

  // C4-1 / C4-2: encrypted export through the options UI
  const expected = exportRoundTripAccounts();
  let exportFile = null;
  {
    await closePopup();
    await clearAccounts();
    await seed(expected);
    await optionsPage();
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    await opt.ev(`document.getElementById("tab-vault").click(), true`); // import, export and restore live in Vault (1.3)
    const fillExport = (password, exportPassword = EXP, confirm = exportPassword) => opt.ev(`(() => { const f = document.getElementById("exportForm").elements;
      f.kind.value = "encrypted"; f.kind[0].dispatchEvent(new Event("change", { bubbles: true }));
      f.password.value = ${JSON.stringify(password)}; f.exportPassword.value = ${JSON.stringify(exportPassword)}; f.confirm.value = ${JSON.stringify(confirm)};
      return true; })()`);
    clearDownloads();
    await fillExport(PW);
    const mark1 = br.elapsed();
    await click(opt, "#exportButton");
    const m1 = await settle(opt);
    exportFile = await awaitDownload(mark1);
    const exportCheck = checkExport({ begun: downloadsSince(br.events(), mark1), files: downloads(), extensionId: br.extensionId });
    let accounts = null;
    if (exportFile) { const f = parseExport(readFileSync(join(DL, exportFile), "utf8")); accounts = (await openExport(await deriveKey(EXP, f.kdf), f)).accounts; }
    const strip = (list) => list?.map(({ name, url, secret, algorithm, digits, period }) => ({ name, url: url ?? "", secret, algorithm, digits, period }));
    const domLeaks = leaks(await opt.ev(`document.documentElement.outerHTML`)).length + await opt.ev(`document.querySelectorAll("a[download], a[href^='blob:']").length`);
    record("C4-1", "encrypted export via the options UI: file downloaded, decrypts outside the browser to identical accounts (all algorithms, digits, periods, Unicode, order); no secrets left in the page",
      m1?.kind === "ok" && exportCheck.ok && exportFile === exportCheck.file && same(strip(accounts), strip(expected)) && domLeaks === 0,
      { file: exportFile, message: m1, accounts: accounts?.length, domLeaks, download: exportCheck });
    if (exportFile) exportFile = join(DL, exportFile);
    if (exportFile) { const keep = join(tmpdir(), `cta-chromium-export-${Date.now()}.json`); writeFileSync(keep, readFileSync(exportFile)); exportFile = keep; }
    clearDownloads();
    await fillExport(WRONG);
    const mark2 = br.elapsed();
    await click(opt, "#exportButton");
    const m2 = await settle(opt);
    await sleep(800);
    // #75 B3: no download may begin and no export file may exist; files the browser wrote without
    // a download event (Chrome's downloads.htm) are listed as foreign, not counted.
    const refused = checkNoExport({ begun: downloadsSince(br.events(), mark2), files: downloads() });
    record("C4-2", "export with a wrong master password fails with an error, starts no download and creates no export file", m2?.kind === "error" && refused.ok,
      { message: m2, files: downloads(), download: refused, ...(refused.foreign.length || !refused.ok ? { fileDetails: dirListing(DL), downloadEvents: br.events().filter((e) => e.method.startsWith("Browser.download") && e.ms >= mark2) } : {}) });
  }

  // R-1: replace a populated vault from the encrypted backup through the UI (#25 V2)
  {
    await clearAccounts();
    await seed([{ name: "Local only", secret: syntheticSecret(650) }]);
    await optionsPage();
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    await opt.ev(`document.getElementById("tab-vault").click(), true`);
    // BR3: the one file field; a backup shows the check form, then "add selected" is the default
    // and the replacement is the secondary link.
    await setFile(opt, "#importFile", exportFile);
    await waitFor(opt, `!document.getElementById("restoreExportForm").hidden`, 10000);
    await fill(opt, "restoreExportForm", { password: EXP, masterPassword: PW });
    await submit(opt, "restoreExportForm");
    const selection = await waitFor(opt, `!document.getElementById("replaceSwitchBox").hidden && !document.getElementById("preview").hidden`, 20000);
    await click(opt, "#replaceSwitch");
    const preview = selection && await waitFor(opt, `!document.getElementById("replacePreview").hidden`, 4000);
    const summary = await opt.ev(`document.getElementById("replaceSummary").textContent`);
    await click(opt, "#replaceButton");
    const dialog = await waitFor(opt, `document.getElementById("replaceDialog").open`, 4000);
    const verified = await statusOf(opt);
    await click(opt, "#replaceDialogConfirm");
    // The check's "verified" message stays until the replacement reports its own outcome.
    const m = await (async () => { const end = Date.now() + 20000; let cur; while (Date.now() < end) { cur = await statusOf(opt); if (cur && cur.text !== verified?.text) return cur; await sleep(150); } return cur; })();
    const names = okr(await msg("listAccounts"), "list").accounts.map((a) => a.name);
    const previous = okr(await msg("previousStatus"), "previous");
    record("R-1", "replace a populated vault via the UI (#25 V2): check with both passwords, preview, confirm; the backup state is restored and the previous vault kept",
      preview && dialog && m?.kind === "ok" && same(names, expected.map((a) => a.name)) && previous.exists === true, { preview, summary: summary.slice(0, 120), dialog, message: m, count: names.length, previous });
  }

  // C5-1: legacy totp.json import through the options UI
  {
    const before = okr(await msg("listAccounts"), "list").accounts.length;
    await opt.ev(`document.getElementById("tab-vault").click(), true`);
    await setFile(opt, "#importFile", join(root, "test/fixtures/legacy-synthetic.json"));
    const previewed = await waitFor(opt, `!document.getElementById("preview").hidden || !!document.getElementById("importSummary").textContent`, 15000);
    await opt.ev(`(() => { const i = document.getElementById("importMasterPassword"); i.value = ${JSON.stringify(PW)}; i.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
    await click(opt, "#importApply");
    const m = await settle(opt);
    const after = okr(await msg("listAccounts"), "list").accounts.length;
    record("C5-1", "import via the options UI (legacy totp.json): preview, master password, apply appends the importable rows; nothing overwritten",
      previewed && m?.kind === "ok" && after > before, { previewed, message: m, before, after });
  }

  // R-3 / C5-5 (Chromium semantics): a service-worker stop between a checked operation and
  // its apply. Firefox keeps the session across an event-page suspension, so there the pending
  // operation survives. On Chromium the key lives only in worker memory: a stopped worker means
  // locked, the pending operation is gone, and nothing is written.
  const stopWorker = async () => {
    const sid = await br.attach(opt.targetId);
    await br.cdp("ServiceWorker.enable", {}, sid);
    await br.cdp("ServiceWorker.stopAllWorkers", {}, sid);
    await br.cdp("Target.detachFromTarget", { sessionId: sid }).catch(() => {});
    await sleep(1000);
  };
  const snapshot = async () => opt.ev(`browser.storage.local.get(null).then((o) => JSON.stringify(o))`);
  {
    await optionsPage();
    const unlocked = okr(await msg("status"), "status").unlocked;
    if (!unlocked) okr(await msg("unlock", { password: PW }), "unlock");
    const text = readFileSync(exportFile, "utf8");
    const pre = okr(await msg("replacePreview", { text, password: EXP, masterPassword: PW }), "replacePreview");
    const before = await snapshot();
    const pendingBefore = await opt.ev(`browser.storage.session.get("pendingReplace").then((o) => !!o.pendingReplace)`);
    await stopWorker();
    const apply = await msg("replaceApply", { token: pre.token });
    const after = await snapshot();
    const pendingAfter = await opt.ev(`browser.storage.session.get(null).then((o) => JSON.stringify(o))`);
    okr(await msg("unlock", { password: PW }), "unlock");
    const reapply = await msg("replaceApply", { token: pre.token });
    record("R-3", "pending replacement and a service-worker stop (Chromium): locked, the token no longer applies after a new unlock, nothing written, no pending state left",
      pendingBefore && apply.ok === false && apply.error === "locked" && before === after && pendingAfter === "{}" && reapply.ok === false,
      { pendingBefore, apply: apply.error, storageUnchanged: before === after, sessionAfterStop: pendingAfter, reapplyAfterUnlock: reapply.error });
  }
  {
    const text = readFileSync(join(root, "test/fixtures/legacy-synthetic.json"), "utf8");
    const pre = okr(await msg("importPreview", { text }), "importPreview");
    const before = await snapshot();
    const countBefore = okr(await msg("listAccounts"), "list").accounts.length;
    await stopWorker();
    const apply = await msg("importApply", { revision: pre.revision, fileHash: pre.fileHash, text, names: {}, masterPassword: PW });
    const after = await snapshot();
    okr(await msg("unlock", { password: PW }), "unlock");
    const reapply = await msg("importApply", { revision: pre.revision, fileHash: pre.fileHash, text, names: {}, masterPassword: PW });
    const countAfter = okr(await msg("listAccounts"), "list").accounts.length;
    const fresh = await msg("importPreview", { text });
    record("C5-5", "pending import and a service-worker stop (Chromium): locked, nothing imported; after a new unlock the old preview is refused and a new preview works",
      apply.ok === false && apply.error === "locked" && before === after && reapply.ok === false && countAfter === countBefore && fresh.ok === true,
      { apply: apply.error, storageUnchanged: before === after, reapplyAfterUnlock: reapply.error, countBefore, countAfter, newPreview: fresh.ok });
  }

  // Vault, import and export rules on Chromium storage (messages, the same calls as the UI)
  {
    const text = readFileSync(exportFile, "utf8");
    // C4-5
    const intoFull = await msg("importExport", { text, password: EXP, masterPassword: PW });
    await clearAccounts();
    const t = JSON.parse(text); t.ciphertext = (t.ciphertext[0] === "A" ? "B" : "A") + t.ciphertext.slice(1);
    const before = await snapshot();
    const tampered = await msg("importExport", { text: JSON.stringify(t), password: EXP, masterPassword: PW });
    const after = await snapshot();
    const restored = await msg("importExport", { text, password: EXP, masterPassword: PW });
    const names = okr(await msg("listAccounts"), "list").accounts.map((a) => a.name);
    record("C4-5", "restore refused into a non-empty vault; a modified encrypted export fails authentication; nothing written; the intact file restores into the empty vault (messages)",
      intoFull.reason === "vault-not-empty" && tampered.reason === "import-decrypt" && before === after && restored.ok && same(names, expected.map((a) => a.name)),
      { intoNonEmpty: intoFull.reason, tampered: tampered.reason, unchanged: before === after, restored: restored.ok });
    // C4-7 (partial)
    const noConfirm = await msg("exportVault", { password: PW, kind: "plain" });
    const plain = await msg("exportVault", { password: PW, kind: "plain", confirmed: true });
    const pj = plain.ok ? JSON.parse(plain.result.text) : null;
    const lossy = await msg("exportVault", { password: PW, kind: "legacy", confirmed: true });
    record("C4-7", "plaintext export only after confirmation, complete and versioned (cta-plain v1); a lossy totp.json (SHA-256/512, 7-8 digits, other periods) is refused (messages; the file dialog is C4-8)",
      noConfirm.ok === false && plain.ok && pj?.format === "cta-plain" && pj?.version === 1 && pj?.accounts?.length === expected.length && lossy.ok === false,
      { noConfirm: noConfirm.reason, format: pj?.format, version: pj?.version, count: pj?.accounts?.length, lossy: lossy.reason });
    // C5-2 / C5-3 / C5-4
    const legacy = readFileSync(join(root, "test/fixtures/legacy-synthetic.json"), "utf8");
    const p2 = okr(await msg("importPreview", { text: legacy }), "preview");
    const s2 = await snapshot();
    okr(await msg("importCancel"), "cancel");
    const afterCancel = await msg("importApply", { revision: p2.revision, fileHash: p2.fileHash, text: legacy, names: {}, masterPassword: PW });
    record("C5-2", "cancel after the preview: nothing written; the cancelled preview can no longer be applied (messages)", afterCancel.ok === false && s2 === await snapshot(), { applyAfterCancel: afterCancel.error });
    const p3 = okr(await msg("importPreview", { text: legacy }), "preview");
    const { revision: r3 } = okr(await msg("listAccounts"), "list");
    okr(await msg("addAccount", { revision: r3, account: { name: "Changed meanwhile", secret: syntheticSecret(660) } }), "add");
    const s3 = await snapshot();
    const conflict = await msg("importApply", { revision: p3.revision, fileHash: p3.fileHash, text: legacy, names: {}, masterPassword: PW });
    record("C5-3", "vault changed between preview and apply: conflict, nothing imported, a new preview is required (messages)", conflict.ok === false && conflict.error === "conflict" && s3 === await snapshot(), { apply: conflict.error });
    // C5-4, as in Firefox: wrong password -> error, nothing written; missing password -> reason
    // current-password; after a lock and a new unlock the cached preview is gone (conflict).
    const p4 = okr(await msg("importPreview", { text: legacy }), "preview");
    const s4 = await snapshot();
    const wrongPw = await msg("importApply", { revision: p4.revision, fileHash: p4.fileHash, text: legacy, names: {}, masterPassword: WRONG });
    const unchanged4 = s4 === await snapshot();
    const p4b = okr(await msg("importPreview", { text: legacy }), "preview");
    const missing = await msg("importApply", { revision: p4b.revision, fileHash: p4b.fileHash, text: legacy, names: {} });
    okr(await msg("lock"), "lock");
    okr(await msg("unlock", { password: PW }), "unlock");
    const stale = await msg("importApply", { revision: p4b.revision, fileHash: p4b.fileHash, text: legacy, names: {}, masterPassword: PW });
    record("C5-4", "import needs the fresh master password (wrong password: error, nothing written; missing password: current-password); after a lock the cached preview is gone and cannot be applied (messages)",
      wrongPw.ok === false && unchanged4 && missing.reason === "current-password" && stale.error === "conflict" && s4 === await snapshot(),
      { wrong: wrongPw.error, unchanged: unchanged4, missing: missing.reason, staleAfterLock: stale.error });
    // C2-4 (messages; the form sends the same call)
    const NEW = "Synthetic-Chromium-New-2026";
    const change = await msg("changePassword", { current: PW, next: NEW, confirm: NEW, discardPrevious: true });
    const lockedAfter = await msg("getCodes");
    const oldPw = await msg("unlock", { password: PW });
    const newPw = await msg("unlock", { password: NEW });
    const codesNew = await msg("getCodes");
    const back = await msg("changePassword", { current: NEW, next: PW, confirm: PW, discardPrevious: true });
    okr(await msg("unlock", { password: PW }), "unlock");
    record("C2-4", "password change locks at once; the old password is dead; the new password unlocks; changing back works (messages)",
      change.ok && lockedAfter.error === "locked" && (oldPw.ok === false || oldPw.result?.unlocked === false) && newPw.ok && codesNew.ok && back.ok,
      { change: change.ok, lockedAfter: lockedAfter.error, oldPassword: oldPw.ok ? oldPw.result : oldPw.error, newPassword: newPw.ok });
  }
  // B3-real-4a, B8-2, popup layouts, T-1
  {
    await clearAccounts();
    await seed(syntheticAccounts(25));
    await openPopup();
    await waitFor(pop, `document.body.dataset.rendered === "25"`);
    // No permission granted by the harness may remain (B3-real-4 granted clipboard access).
    await br.cdp("Browser.resetPermissions", {}).catch(() => {});
    await pop.ev(`[...document.querySelectorAll("#list .row")].at(-1).click(), true`);
    await sleep(400);
    const synth = await pop.ev(`[...document.querySelectorAll("#list .row")].at(-1).dataset.copied ?? null`);
    // Observed with reset permissions (Chrome and Edge 158): a focused extension popup may write
    // to the clipboard without user activation, while Firefox refuses it. Recorded, not weakened:
    // "error" would be PASS; "ok" is the documented platform difference. No security impact for
    // CTA: only its own popup code can call the copy; there are no content scripts.
    if (synth === "error") record("B3-real-4a", "real popup: script click without user activation is refused (error indicator)", true, { indicator: synth });
    else if (synth === "ok") platformDiff("B3-real-4a", "real popup: script click without user activation is refused (error indicator)", "Chromium lets a focused extension popup write to the clipboard without user activation (observed with reset permissions); Firefox refuses. Only CTA's own popup code can trigger it");
    else record("B3-real-4a", "real popup: script click without user activation is refused (error indicator)", false, { indicator: synth });
    await openPopup();
    await waitFor(pop, `document.body.dataset.rendered === "25"`);
    const box = () => pop.ev(`(() => { const r = document.querySelector("#list .row").getBoundingClientRect(); return [r.width, r.height]; })()`);
    const boxBefore = await box();
    await key(pop, "Tab");
    const f = await pop.ev(`(() => { const a = document.activeElement, cs = getComputedStyle(a); return { isRow: a.classList.contains("row"), focusVisible: a.matches(":focus-visible"), outline: cs.outlineStyle + " " + cs.outlineWidth, offset: cs.outlineOffset }; })()`);
    const boxAfter = await box();
    record("B8-2", "keyboard focus shows a visible outline without layout shift", f.isRow && f.focusVisible && !f.outline.startsWith("none") && same(boxBefore, boxAfter), { ...f, boxBefore, boxAfter });
    for (const n of [1, 50, 100]) {
      await clearAccounts();
      await seed(syntheticAccounts(n));
      await openPopup();
      const ok = await waitFor(pop, `document.body.dataset.rendered === "${n}"`, 10000);
      const m = await pop.ev(`(() => { const rows = [...document.querySelectorAll("#list li")]; return { rows: rows.length, heights: [...new Set(rows.map((r) => Math.round(r.getBoundingClientRect().height)))], overflowX: document.documentElement.scrollWidth > innerWidth, inner: [innerWidth, innerHeight] }; })()`);
      record(`B3-${n}`, `popup layout with ${n} account(s)`, ok && m.rows === n && same(m.heights, [25]) && !m.overflowX && m.inner[1] <= 600, m);
    }
    await closePopup();
    await optionsPage();
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    const t1 = await opt.ev(`(() => { const tabs = [...document.querySelectorAll('[role="tab"]')]; return { list: document.getElementById("tabs").getAttribute("role"),
      tabs: tabs.map((t) => ({ id: t.id, selected: t.getAttribute("aria-selected"), tabindex: t.tabIndex, controls: t.getAttribute("aria-controls"), panelHidden: document.getElementById(t.getAttribute("aria-controls")).hidden, labelledby: document.getElementById(t.getAttribute("aria-controls")).getAttribute("aria-labelledby") })) }; })()`);
    const sel = t1.tabs.filter((t) => t.selected === "true").map((t) => t.id);
    record("T-1", "options tabs: opens on the entries tab; tablist/tab/tabpanel roles, aria-selected, aria-controls, aria-labelledby, roving tabindex; only the selected panel visible",
      t1.list === "tablist" && same(sel, ["tab-entries"]) && t1.tabs.every((t) => (t.selected === "true") === (t.tabindex === 0) && t.panelHidden === (t.selected !== "true") && t.labelledby === t.id), t1);

    // L-1 (R1.9) on Chromium: manual language selection loads the bundled messages.json as a
    // JSON module (French: a 1.1 locale, never the browser language on CI). The options page
    // reloads in French, the real toolbar popup follows, and "automatic" returns to the
    // browser language. Same check ID as the Firefox suite.
    const fr = JSON.parse(readFileSync(join(root, "src/_locales/fr/messages.json"), "utf8"));
    const state = (page) => page.ev(`(async () => ({ lang: document.documentElement.lang, general: document.getElementById("tab-general")?.textContent ?? null,
      lock: document.getElementById("lock")?.getAttribute("aria-label") ?? null, choices: document.querySelectorAll('select[name="language"] option').length,
      stored: (await browser.storage.local.get("settings")).settings?.language ?? null }))()`);
    const pick = (v) => opt.ev(`(() => { const s = document.querySelector('select[name="language"]'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
    const base = await state(opt);
    await pick("fr");
    await sleep(800);
    await waitFor(opt, "document.readyState === 'complete' && document.documentElement.lang === 'fr' && document.getElementById('tab-general').textContent !== ''", 10000);
    const frOpt = await state(opt);
    await openPopup();
    await waitFor(pop, "document.documentElement.lang === 'fr'", 8000);
    const frPop = await state(pop);
    await closePopup();
    await pick("auto");
    await sleep(800);
    await waitFor(opt, "document.readyState === 'complete' && document.documentElement.lang !== 'fr' && document.getElementById('tab-general').textContent !== ''", 10000);
    const back = await state(opt);
    record("L-1", "language selection: 9 choices (automatic + 8); French applies to the options page after the reload and to the real popup; automatic returns to the browser language; stored validated",
      base.choices === 9 && frOpt.stored === "fr" && frOpt.lang === "fr" && frOpt.general === fr.tabGeneral.message && frPop.lang === "fr" &&
      frPop.lock === fr.lock.message && back.stored === "auto" && back.general === base.general && back.lang === base.lang, { base, frOpt, frPop, back });
  }

  // C6-2: shortcut
  {
    const cmds = await opt.ev(`browser.commands.getAll()`);
    const action = cmds.find((c) => c.name === "_execute_action");
    // Chromium returns the shortcut in the UI language ("Strg+Umschalttaste+2" in German).
    // Localized and case-varying ("Strg+Umschalttaste+2", "STRG+UMSCHALTTASTE+2" in Edge on a German VM).
    const norm = (action?.shortcut ?? "").split("+").map((k) => ({ strg: "Ctrl", ctrl: "Ctrl", umschalttaste: "Shift", umschalt: "Shift", shift: "Shift" })[k.trim().toLowerCase()] ?? k.trim()).join("+");
    record("C6-2", "default shortcut Ctrl+Shift+2 registered for the popup (API level; Chromium reports it localized; real key press: owner manual check M-8)", norm === "Ctrl+Shift+2", { action, normalized: norm });
  }
  platformDiff("C6-1", "toolbar button placed in the toolbar by default", "Chromium puts a new extension in the extensions (puzzle) menu; the user pins it. Firefox honours default_area navbar. Covered by the manual steps (pin once)");
  notTested("B3-real-2", "active-site highlight after a real toolbar click (activeTab)", "action.openPopup() does not grant activeTab, and the check needs a web page with a host; manual smoke test");

  // C2-6: hard kill and restart
  {
    okr(await msg("unlock", { password: PW }).catch(() => ({ ok: true })), "unlock");
    const profile = br.profile;
    try { process.kill(br.proc.pid); } catch { /* gone */ }
    await sleep(3000);
    br = await launchChromium({ browser: BROWSER, extensionDir: EXT, profile, port: PORT });
    await optionsPage();
    const st = okr(await msg("status"), "status");
    const session = await opt.ev(`browser.storage.session.get(null).then((o) => JSON.stringify(o))`);
    const unlock = await msg("unlock", { password: PW });
    const count = unlock.ok ? okr(await msg("listAccounts"), "list").accounts.length : 0;
    record("C2-6", "after a hard kill and restart: locked, session storage empty, vault persists and unlocks", st.initialized && !st.unlocked && session === "{}" && unlock.ok && count > 0, { status: st, session, unlocked: unlock.ok, count });
  }

  // C2-5: damaged vault, recovery from the same-generation backup
  {
    okr(await msg("lock"), "lock");
    await opt.ev(`browser.storage.local.get("vault").then(({ vault }) => { vault.ciphertext = (vault.ciphertext[0] === "A" ? "B" : "A") + vault.ciphertext.slice(1); return browser.storage.local.set({ vault }); }).then(() => true)`);
    const u = await msg("unlock", { password: PW });
    const noConfirm = await msg("restore", { password: PW });
    const wrong = await msg("restore", { password: WRONG, confirmed: true });
    const ok = await msg("restore", { password: PW, confirmed: true });
    const codes = await msg("getCodes");
    record("C2-5", "damaged vault: recovery offered without writing; confirmation and the correct password required; previous revision restored (messages, same as the UI)",
      u.ok === true && u.result.unlocked === false && u.result.recoverable === true && noConfirm.ok === false && wrong.ok === false && ok.ok === true && codes.ok === true, { unlock: u, noConfirm: noConfirm.error, wrong: wrong.error, restored: ok.ok, codes: codes.ok });
  }

  // Session timing on Chromium (the session record is JSON metadata in storage.session)
  const sessionRecord = async () => JSON.parse(await opt.ev(`browser.storage.session.get("session").then((o) => JSON.stringify(o.session ?? null))`));
  const setAutoLock = (min) => opt.ev(`browser.storage.local.get("settings").then(({ settings }) => browser.storage.local.set({ settings: { ...(settings ?? {}), autoLockMinutes: ${min} } })).then(() => true)`);
  {
    // C3-2
    await setAutoLock(15);
    okr(await msg("lock"), "lock");
    okr(await msg("unlock", { password: PW }), "unlock");
    const s0 = await sessionRecord();
    await setAutoLock(1);
    await sleep(800);
    const s1 = await sessionRecord();
    await setAutoLock(30);
    await sleep(800);
    const s2 = await sessionRecord();
    record("C3-2", "auto-lock setting: shorter applies at once, longer does not extend without activity (session record in storage.session)",
      s0?.timeoutMs === 15 * 60_000 && s1 && s1.id === s0.id && s1.lastActivity === s0.lastActivity && s1.deadline === s0.lastActivity + 60_000 &&
      s2?.timeoutMs === 60_000 && s2.deadline === s1.deadline, { before: s0 && { timeoutMs: s0.timeoutMs }, shorter: s1 && { deadline: s1.deadline - s0.lastActivity }, longer: s2 && { timeoutMs: s2.timeoutMs } });
    await setAutoLock(15);
    okr(await msg("activity"), "activity");
  }
  {
    // C3-3: a code refresh across a period boundary in the open popup is not activity. Opening the
    // popup is activity, so the check is valid only if the same popup stays open across the
    // boundary. If the browser closes it on its own during the wait (seen in Edge on CI), the
    // attempt is discarded and repeated once; a second close gives NOT_TESTED, never PASS.
    await clearAccounts();
    await seed(syntheticAccounts(3));
    let outcome = null;
    for (let attempt = 1; attempt <= 2 && !outcome; attempt++) {
      await openPopup();
      await waitFor(pop, `document.body.dataset.rendered === "3"`);
      const target = pop.targetId;
      const reopensBefore = (results.popupReopens ?? []).length;
      const codes = () => pop.ev(`[...document.querySelectorAll("#list .code")].map((c) => c.textContent.replace(/\\s/g, ""))`);
      const s0 = await sessionRecord();
      const c0 = await codes();
      await sleep(30_000 - (Date.now() % 30_000) + 2500);
      const stillOpen = (await br.targets()).some((t) => t.targetId === target);
      if (!stillOpen) { (results.c33Discarded ??= []).push({ attempt, reason: "popup closed by the browser during the wait" }); await closePopup(); continue; }
      const c1 = await codes();
      const s1 = await sessionRecord();
      if ((results.popupReopens ?? []).length !== reopensBefore) { (results.c33Discarded ??= []).push({ attempt, reason: "popup reopened during the check" }); await closePopup(); continue; }
      outcome = { c0, c1, s0, s1, attempt };
    }
    if (!outcome) notTested("C3-3", "popup code refresh across a period boundary does not extend the session", "the browser closed the popup during the 30 s wait in both attempts (opening it again is activity, so no valid measurement)");
    else {
      const { c0, c1, s0, s1, attempt } = outcome;
      record("C3-3", "popup code refresh across a period boundary does not extend the session",
        c0.length === 3 && c1.some((c, i) => c !== c0[i]) && s1?.id === s0?.id && s1.deadline === s0.deadline && s1.lastActivity === s0.lastActivity,
        { attempt, codesChanged: c1.filter((c, i) => c !== c0[i]).length, deadlineUnchanged: s1?.deadline === s0?.deadline });
    }
    await closePopup();
  }
  {
    // C4-3: lock while the export derives keys: nothing returned. #75: no page timer (Chromium
    // throttles timers of a hidden or unfocused page, so a timed lock could arrive after the
    // export). A test hook in the service worker holds the export inside its k-th PBKDF2
    // derivation (0 authorization, 1 seal, 2 self-check); the lock is sent and confirmed in
    // storage.session while it is held, then the export is released and must answer "locked".
    // Runs with the options tab in front, in the background and with the window minimized.
    const sw = (await br.targets()).find((t) => t.type === "service_worker" && t.url.startsWith(`chrome-extension://${br.extensionId}/`));
    const swSession = await br.attach(sw.targetId);
    const swEv = (e) => br.evaluate(swSession, e);
    await swEv(`(() => {
      if (globalThis.__c43) return true;
      const h = globalThis.__c43 = { armAt: -1, calls: 0, held: null, released: null, release: null };
      const derive = crypto.subtle.deriveKey.bind(crypto.subtle);
      crypto.subtle.deriveKey = async (...a) => {
        if (h.armAt >= 0 && h.calls++ === h.armAt) { h.held = Date.now(); await new Promise((r) => { h.release = () => { h.released = Date.now(); r(); }; }); }
        return derive(...a);
      };
      return true;
    })()`);
    const { windowId } = await br.cdp("Browser.getWindowForTarget", { targetId: opt.targetId });
    const conditions = {
      front: async () => { await br.cdp("Target.activateTarget", { targetId: opt.targetId }); return {}; },
      backgroundTab: async () => { const t = await br.openTab("options/options.html"); await br.cdp("Target.activateTarget", { targetId: t.targetId }); await sleep(1000); return { undo: () => br.cdp("Target.closeTarget", { targetId: t.targetId }), mustBeHidden: true }; },
      minimized: async () => { await br.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "minimized" } }); await sleep(1000); return { undo: () => br.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } }) }; },
    };
    const STAGES = ["authorize", "seal", "selfCheck"];
    const races = [], notHidden = [];
    for (const [condition, prepare] of Object.entries(conditions)) {
      for (const [stage, name] of STAGES.entries()) {
        const prep = await prepare();
        await swEv(`(Object.assign(globalThis.__c43, { armAt: ${stage}, calls: 0, held: null, released: null, release: null }), true)`);
        await opt.ev(`(window.__c43 = null, browser.runtime.sendMessage({ cmd: "exportVault", password: ${JSON.stringify(PW)}, kind: "encrypted", exportPassword: ${JSON.stringify(EXP)}, confirm: ${JSON.stringify(EXP)} })
          .then((e) => { window.__c43 = { at: Date.now(), ok: e.ok, error: e.error ?? null, hasResult: !!e.result }; }), true)`);
        const r = { condition, stage: name, held: null };
        for (let i = 0; i < 200 && r.held == null; i++) { r.held = await swEv("globalThis.__c43.held"); if (r.held == null) await sleep(50); }
        if (r.held != null) {
          Object.assign(r, await opt.ev(`(async () => { const lockSent = Date.now(); const l = await browser.runtime.sendMessage({ cmd: "lock" });
            return { lockSent, lockOk: l.ok, visibility: document.visibilityState }; })()`));
          const c = await swEv(`chrome.storage.session.get("session").then((s) => ({ at: Date.now(), present: !!s.session }))`);
          r.lockConfirmed = c.at; r.sessionAfterLock = c.present;
          r.exportReplyBeforeRelease = await opt.ev("window.__c43 !== null");
          r.released = await swEv("(globalThis.__c43.release(), globalThis.__c43.released)");
          if (!(await waitFor(opt, "window.__c43 !== null", 20000))) r.exportReply = null;
          else { const e = await opt.ev("window.__c43"); Object.assign(r, { exportReply: e.at, ok: e.ok, error: e.error, hasResult: e.hasResult }); }
          if (prep.mustBeHidden && r.visibility !== "hidden") notHidden.push(`${condition}/${name}`);
        }
        await swEv("(globalThis.__c43.armAt = -1, globalThis.__c43.release?.(), true)");
        await prep.undo?.();
        races.push(r);
        okr(await msg("unlock", { password: PW }), "unlock");
      }
    }
    await br.cdp("Target.activateTarget", { targetId: opt.targetId });
    const problems = [...lockRaceProblems(races, 3 * STAGES.length), ...notHidden.map((x) => `${x}: the options page was not hidden in the background condition`)];
    record("C4-3", "lock during an export (session ends while PBKDF2 runs): nothing returned (messages; no file without a result); coordinated, also with the page in the background or minimized",
      problems.length === 0, { problems, races });
  }
  {
    // C4-6 / C4-9: empty and 1,000-account vaults round trip; a file sealed outside the browser (Node) restores identically
    await clearAccounts();
    const e0 = await msg("exportVault", { password: PW, kind: "encrypted", exportPassword: EXP, confirm: EXP });
    const i0 = await msg("importExport", { text: e0.result.text, password: EXP, masterPassword: PW });
    const big = syntheticAccounts(1000).map(({ name, secret, url, algorithm, digits, period }) => ({ name, secret, url: url ?? "", algorithm, digits, period }));
    const kdf = (await import("../../src/lib/kdf.js")).newKdf();
    const { sealExport } = await import("../../src/lib/export.js");
    const sealed = JSON.stringify(await sealExport(await deriveKey(EXP, kdf), kdf, big, new Date().toISOString()));
    const missing = await msg("importExport", { text: sealed, password: EXP });
    const tIn = Date.now();
    const iBig = await msg("importExport", { text: sealed, password: EXP, masterPassword: PW });
    const importMs = Date.now() - tIn;
    const eBig = await msg("exportVault", { password: PW, kind: "encrypted", exportPassword: EXP, confirm: EXP });
    let back = null;
    if (eBig.ok) { const f = parseExport(eBig.result.text); back = (await openExport(await deriveKey(EXP, f.kdf), f)).accounts.map(({ name, secret, url, algorithm, digits, period }) => ({ name, secret, url: url ?? "", algorithm, digits, period })); }
    record("C4-6", "empty vault and 1,000-account vault: export and restore round trip identical",
      e0.result?.count === 0 && i0.result?.imported === 0 && iBig.result?.imported === 1000 && eBig.result?.count === 1000 && same(back, big),
      { emptyExport: e0.result?.count, bigImported: iBig.result?.imported, bigImportMs: importMs, bigFileBytes: sealed.length });
    okr(await msg("lock"), "lock");
    const lockedOut = await msg("importExport", { text: sealed, password: EXP, masterPassword: PW });
    okr(await msg("unlock", { password: PW }), "unlock");
    record("C4-9", "restore (partial): needs the fresh master password; a locked session is refused; a file sealed outside the browser (Node) restores identically (messages; the lock race is C4-3)",
      missing.reason === "current-password" && lockedOut.error === "locked" && iBig.result?.imported === 1000 && same(back, big),
      { missingMasterPassword: missing.reason, locked: lockedOut.error });
  }
  {
    // C2-5b: destroyed vault header: no recovery possible, nothing written
    const original = await opt.ev(`browser.storage.local.get("vault").then((o) => JSON.stringify(o.vault))`);
    okr(await msg("lock"), "lock");
    await opt.ev(`browser.storage.local.get("vault").then(({ vault }) => { delete vault.kdf; return browser.storage.local.set({ vault }); }).then(() => true)`);
    const before = await snapshot();
    const right = await msg("unlock", { password: PW });
    const wrong = await msg("unlock", { password: WRONG });
    const restore = await msg("restore", { password: PW, confirmed: true });
    const untouched = before === await snapshot();
    await opt.ev(`browser.storage.local.set({ vault: ${original} }).then(() => true)`);
    const back = await msg("unlock", { password: PW });
    record("C2-5b", "destroyed vault header: the right and a wrong password both report damage, no restore is possible, nothing written; restoring the original header unlocks again (messages)",
      (right.ok === false || right.result?.unlocked === false) && (wrong.ok === false || wrong.result?.unlocked === false) && restore.ok === false && untouched && back.ok && back.result?.unlocked !== false,
      { right: right.ok ? right.result : right.reason ?? right.error, wrong: wrong.ok ? wrong.result : wrong.reason ?? wrong.error, restore: restore.reason ?? restore.error, untouched });
  }
  // C2-7 / C2-8: hard kill during writes (browser process terminated)
  async function killAndRelaunch() {
    const profile = br.profile;
    try { process.kill(br.proc.pid); } catch { /* gone */ }
    await sleep(3000);
    br = await launchChromium({ browser: BROWSER, extensionDir: EXT, profile, port: PORT });
    await optionsPage();
  }
  for (const delay of [400, 1200]) {
    const n0 = okr(await msg("listAccounts"), "list").accounts.length;
    await opt.ev(`(async () => { let { result: { revision } } = await browser.runtime.sendMessage({ cmd: "listAccounts" });
      for (let i = 0; i < 300; i++) { const r = await browser.runtime.sendMessage({ cmd: "addAccount", revision, account: { name: "Burst " + i, secret: "JBSWY3DPEHPK3PXP" } }); if (!r.ok) break; revision = r.result.revision; } })(); true`);
    await sleep(delay);
    await killAndRelaunch();
    let u = await msg("unlock", { password: PW });
    let restoredFromBackup = false;
    if (u.ok && u.result?.recoverable) { u = await msg("restore", { password: PW, confirmed: true }); restoredFromBackup = true; }
    const nAfter = u.ok ? okr(await msg("listAccounts"), "list").accounts.length : null;
    record(`C2-7-${delay}`, `kill ${delay} ms into a write burst: vault opens (directly or via confirmed restore), data consistent`,
      u.ok && Number.isInteger(nAfter) && nAfter >= n0 && nAfter <= n0 + 300, { accountsBefore: n0, accountsAfter: nAfter, restoredFromBackup });
  }
  {
    const n0 = okr(await msg("listAccounts"), "list").accounts.length;
    const NEXT = "Synthetic-Chromium-Kill-2026";
    await opt.ev(`browser.runtime.sendMessage({ cmd: "changePassword", current: ${JSON.stringify(PW)}, next: ${JSON.stringify(NEXT)}, confirm: ${JSON.stringify(NEXT)}, discardPrevious: true }); true`);
    await sleep(350);
    await killAndRelaunch();
    const tryPw = async (pw) => { const r = await msg("unlock", { password: pw }); const ok = r.ok && r.result?.unlocked !== false; if (ok) { const n = okr(await msg("listAccounts"), "list").accounts.length; okr(await msg("lock"), "lock"); return n; } return null; };
    const nOld = await tryPw(PW), nNew = await tryPw(NEXT);
    const works = [nOld, nNew].filter((n) => n !== null).length;
    record("C2-8-350", "kill 350 ms into a password change: exactly one password opens the intact vault", works === 1 && (nOld ?? nNew) === n0,
      { oldPassword: nOld !== null, newPassword: nNew !== null, accounts: [n0, nOld ?? nNew] });
    if (nNew !== null) { okr(await msg("unlock", { password: NEXT }), "unlock"); okr(await msg("changePassword", { current: NEXT, next: PW, confirm: PW, discardPrevious: true }), "change back"); }
    okr(await msg("unlock", { password: PW }), "unlock");
  }

  // SR: repeated scans and the open settings tab (#84)
  {
    const settingsTabs = async () => (await br.targets()).filter((t) => t.type === "page" && t.url.includes("/options/options.html")).map((t) => t.targetId);
    for (const t of await settingsTabs()) if (t !== opt.targetId) await br.cdp("Target.closeTarget", { targetId: t });
    await opt.ev("setTimeout(() => location.reload(), 50), true");
    await sleep(500);
    await waitFor(opt, `document.body.dataset.state === "unlocked"`);
    // The performance and kill checks leave about 1,000 accounts. A backup with more than 1,000 cannot be
    // checked (import-too-many), so make room for SR-7.
    { let { revision, accounts } = okr(await msg("listAccounts"), "list");
      for (const a of accounts.slice(-20)) revision = okr(await msg("deleteAccount", { id: a.id, revision }), "delete").revision; }
    const sessions = new Map([[opt.targetId, opt.sessionId]]);
    const ev = async (t, src) => { if (!sessions.has(t)) sessions.set(t, await br.attach(t)); return JSON.parse(await br.evaluate(sessions.get(t), `(${src})().then((v) => JSON.stringify(v ?? null))`)); };
    await scanReuseChecks({ opt: opt.targetId, record, secrets: SCAN_REUSE_SECRETS, password: PW, b: { ev, tabs: settingsTabs,
      close: (t) => br.cdp("Target.closeTarget", { targetId: t }), popup: async () => (await br.openTab("popup/popup.html")).targetId } });
    // PF: messages at the field and Show/Hide in the password forms (#175)
    await br.cdp("Target.activateTarget", { targetId: opt.targetId });
    await passwordFormChecks({ ev: pfEv, record, forms: ["changeForm", "exportForm"], password: PW, press: (k) => key(opt, k), tap: (s) => click(opt, s) });
    await changeWrongPasswordCheck({ ev: pfEv, record }); // leaves the vault locked
    const pfPop = await br.openTab("popup/popup.html");
    await br.cdp("Target.activateTarget", { targetId: pfPop.targetId });
    await popupPasswordCheck({ ev: async (src) => JSON.parse(await pfPop.ev(`(${src})().then((v) => JSON.stringify(v ?? null))`)), record, password: PW, press: (k) => key(pfPop, k), tap: (s) => click(pfPop, s) });
    await br.cdp("Target.closeTarget", { targetId: pfPop.targetId });
    okr(await msg("unlock", { password: PW }), "unlock");
  }

  // C6-3: final sweep
  {
    const session = await opt.ev(`browser.storage.session.get(null).then((o) => JSON.stringify(o))`);
    const local = await opt.ev(`browser.storage.local.get(null).then((o) => JSON.stringify(o))`);
    const found = [...leaks(session), ...leaks(local), ...[PW, WRONG, EXP].filter((p) => session.includes(p) || local.includes(p))];
    record("C6-3", "after all flows: no synthetic secret or password in storage.local or storage.session", found.length === 0, { found: found.length });
  }
} catch (e) {
  results.checks.push({ id: "ERR", name: "harness error", verdict: "ERROR", details: { message: e.message, phase: e.phase ?? null, failedAfterMs: Date.now() - Date.parse(results.startedAt), lastCheck: results.checks.at(-1)?.id ?? null } });
  console.log("ERROR", e.message);
} finally {
  results.finishedAt = new Date().toISOString();
  results.gate = gate(results, CRITICAL);
  if (!results.gate.pass) results.diagnostics = await diagnostics(br, OUT, `chromium-suite-${Date.now()}`, { startedAt: results.startedAt, downloadDir: DL });
  mkdirSync(OUT, { recursive: true });
  const name = (results.browser ?? "unknown").replace(/[^A-Za-z0-9.]+/g, "-").toLowerCase();
  writeFileSync(join(OUT, `chromium-suite-${name}.json`), JSON.stringify(results, null, 2) + "\n");
  await br?.close();
  rmSync(DL, { recursive: true, force: true });
  const count = (v) => results.checks.filter((c) => c.verdict === v).length;
  console.log(`\n${count("PASS")} PASS, ${count("RECOVERED")} RECOVERED (popup target lost, reopened), ${count("FAIL") + count("ERROR")} FAIL/ERROR, ${count("NOT_TESTED")} NOT_TESTED, ${count("PLATFORM_DIFFERENCE")} PLATFORM_DIFFERENCE; gate ${results.gate.pass ? "PASS" : "FAIL"} (critical not tested: ${results.gate.criticalNotTested.join(", ") || "none"}, missing: ${results.gate.criticalMissing.join(", ") || "none"}); environment: ${results.environment.label}`);
  process.exitCode = results.gate.pass ? 0 : 1;
}
