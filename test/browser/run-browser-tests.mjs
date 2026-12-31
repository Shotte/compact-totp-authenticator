// Phase B browser tests against the real extension (src/) in Firefox.
// Usage: node test/browser/run-browser-tests.mjs [path-to-firefox.exe]
// Writes docs/evidence/phase-b/browser-results.json and popup screenshots.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { isDeepStrictEqual as same } from "node:util";
import { createServer } from "node:http";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { createMsg, guardSources } from "./delivery.mjs";
import { clickProbe, clickDiagnostic, isOutOfBounds } from "./click-diag.mjs";
import { colorProbe, b7Colors } from "./color-diag.mjs";
import { startOsInput } from "./os-input.mjs";
import { readBindings, conflicts, pressNative, LAYOUTS, opensPopupOnly } from "./shortcuts.mjs";
import { syntheticAccounts, syntheticSecret, exportRoundTripAccounts, SCAN_REUSE_SECRETS } from "../helpers/fixtures.mjs";
import { scanReuseChecks } from "../helpers/scan-reuse-checks.mjs";
import { passwordFormChecks, changeWrongPasswordCheck, popupPasswordCheck } from "../helpers/password-form-checks.mjs";
import { parseExport, openExport, sealExport, accountsFromPortable } from "../../src/lib/export.js";
import { deriveKey, newKdf } from "../../src/lib/kdf.js";
import { contrast, rowHeightPx, themeTokens } from "../../src/lib/appearance.js";
import { DEFAULT_SETTINGS } from "../../src/lib/settings.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "docs/evidence/phase-b");
const DEFAULT_FIREFOX = { win32: "C:/Program Files/Mozilla Firefox/firefox.exe",
  darwin: "/Applications/Firefox.app/Contents/MacOS/firefox", linux: "firefox" }[process.platform];
const FIREFOX = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? process.env.FIREFOX_BIN ?? DEFAULT_FIREFOX;
// MOZ_HEADLESS=1 (CI): no graphical desktop. Tests that need real browser UI are reported
// as NOT_TESTED, never skipped silently and never counted as passed.
const HEADLESS = process.env.MOZ_HEADLESS === "1";
// --os-input: real Windows mouse input for the toolbar popup (moves the cursor briefly).
const OS_INPUT = process.argv.includes("--os-input") && process.platform === "win32";
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const SHORTCUT = JSON.parse(readFileSync(join(root, "src/manifest.json"), "utf8")).commands._execute_action.suggested_key.default;
const UUID = "6f1c2a7e-0b5d-4c3e-9a8f-1d2e3f4a5b6c"; // fixed test-profile UUID
const BASE = `moz-extension://${UUID}/`;
const IDLE_MS = 3000;
const LEGACY_PATH = join(root, "test/fixtures/legacy-synthetic.json");
const LEGACY_TEXT = readFileSync(LEGACY_PATH, "utf8");
// Synthetic test passwords (C2). Never real credentials.
const PW = "correct horse battery staple 2026", PW2 = "zweites Passwort für den Wechsel ✓", PW3 = "dritte Passphrase für Absturztests";
const SECRETS = [...SCAN_REUSE_SECRETS, ...syntheticAccounts(100).map((a) => a.secret), ...exportRoundTripAccounts().map((a) => a.secret),
  ...JSON.parse(LEGACY_TEXT).otp_list.map((e) => e?.key).filter((k) => typeof k === "string" && k.length >= 16)];
const leaks = (text) => [...SECRETS, PW, PW2, PW3].filter((s) => text.includes(s) || text.includes(s.toLowerCase()));

// Chrome-scope access to Services: a global in current Firefox, a module import in ESR 140.
const SVC = "(typeof Services !== \"undefined\" ? Services : ChromeUtils.importESModule(\"resource://gre/modules/Services.sys.mjs\").Services)";
const results = [];
function notTested(id, name, reason) {
  results.push({ id, name, verdict: "NOT_TESTED", details: { reason } });
  console.log(`NOT_TESTED  ${id}  ${name} (${reason})`);
}
function manualReview(id, name, reason) {
  results.push({ id, name, verdict: "MANUAL", details: { reason } });
  console.log(`MANUAL  ${id}  ${name} (${reason})`);
}
function record(id, name, pass, details) {
  results.push({ id, name, verdict: pass ? "PASS" : "FAIL", details });
  console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${name}`);
}

// C4: downloads land in a temporary directory without a dialog (Firefox's direct mode).
const DL = join(tmpdir(), `cta-downloads-${process.pid}`);
mkdirSync(DL, { recursive: true });
const PREFS = {
  "browser.download.dir": DL,
  "browser.download.folderList": 2,
  "browser.download.useDownloadDir": true,
  "browser.download.always_ask_before_handling_new_types": false,
  "browser.download.alwaysOpenPanel": false,
  "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }),
  "extensions.background.idle.timeout": IDLE_MS,
  "intl.locale.requested": "de",
  "browser.shell.checkDefaultBrowser": false,
  "datareporting.policy.dataSubmissionEnabled": false,
  "toolkit.telemetry.reportingpolicy.firstRun": false,
  "browser.startup.homepage_override.mstone": "ignore",
  // Restart tests: keep extension storage and UUID when the temporary add-on is reinstalled.
  "extensions.webextensions.keepStorageOnUninstall": true,
  "extensions.webextensions.keepUuidOnUninstall": true,
  // Repeated hard kills must not trigger the startup safe-mode prompt or session restore
  // (that prompt blocks a restarted browser after about three crashes).
  "toolkit.startup.max_resumed_crashes": -1,
  "browser.sessionstore.resume_from_crash": false,
};
let ff = await launchFirefox({ firefox: FIREFOX, prefs: PREFS });
const call = (method, params) => ff.call(method, params);

async function evalJson(ctx, fnSource) {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true,
    expression: `(${fnSource})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
}
// Messages to the background (#31): see delivery.mjs. While a message is in flight, an event
// page suspension is cancelled; this needs the privileged chrome scope. Without it (Firefox
// ESR 140), delivery stays unguarded, as before. Writes are never repeated after a delivery
// error. Every delivery error is recorded in evidence.delivery.
let guardTop = null; // chrome-scope context; set after start and after every restart
const GUARD = guardSources(EXT_ID);
const deliveryLog = [];
const guardRuns = []; // guard statistics per browser instance (collected before every restart and at the end)
async function collectGuard() {
  if (!guardTop) return;
  try { guardRuns.push(await evalJson(guardTop, GUARD.stats)); } catch { /* browser already gone */ }
  guardTop = null; // re-armed after the restart
}
const msg = createMsg({
  send: (ctx, m) => evalJson(ctx, `async () => browser.runtime.sendMessage(${JSON.stringify(m)})`),
  guard: { enter: () => guardTop ? evalJson(guardTop, GUARD.enter) : "unguarded",
    exit: () => guardTop ? evalJson(guardTop, GUARD.exit) : true,
    state: () => guardTop ? evalJson(guardTop, GUARD.state) : "unguarded" },
  sleep, log: deliveryLog });
async function waitFor(ctx, cond, timeout = 5000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await evalJson(ctx, `async () => (${cond})`)) return true; } catch { /* navigating */ }
    await sleep(50);
  }
  return false;
}
async function open(ctx, path) {
  await call("browsingContext.navigate", { context: ctx, url: BASE + path, wait: "complete" });
}
async function node(ctx, selector) {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: false,
    expression: `document.querySelector(${JSON.stringify(selector)})`, resultOwnership: "root" });
  return { sharedId: r.result.sharedId };
}
async function showTabOf(ctx, selector) { // options tabs (#21): select the tab that holds the element
  await evalJson(ctx, `async () => { const p = document.querySelector(${JSON.stringify(selector)})?.closest("[role=tabpanel]");
    if (p?.hidden) document.getElementById(p.getAttribute("aria-labelledby")).click(); }`);
}
const probe = (ctx, selector, phase) => evalJson(ctx, `async () => (${clickProbe})(${JSON.stringify(selector)}, ${JSON.stringify(phase)})`)
  .catch((e) => ({ phase, error: String(e.message).slice(0, 200) }));
async function clickAt(ctx, selector) { // trusted input → transient user activation
  // Options tabs (#21): like a user, first select the tab that holds the target.
  await evalJson(ctx, `async () => { const SEL = ${JSON.stringify(selector)}; const el = document.querySelector(SEL); const panel = el?.closest("[role=tabpanel]"); if (panel?.hidden) document.getElementById(panel.getAttribute("aria-labelledby")).click(); }`);
  // Diagnostics for a click outside the viewport (run 49422869034): state before and after the
  // scroll, kept only if the click fails; the failure itself is unchanged (no retry, no delay).
  const before = await probe(ctx, selector, "before");
  await evalJson(ctx, `async () => { document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: "center" }); }`);
  const afterScroll = await probe(ctx, selector, "after-scroll");
  const el = await node(ctx, selector);
  try {
    await call("input.performActions", { context: ctx, actions: [{ type: "pointer", id: "mouse",
      parameters: { pointerType: "mouse" }, actions: [
        { type: "pointerMove", x: 0, y: 0, origin: { type: "element", element: el } },
        { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] });
  } catch (e) {
    if (isOutOfBounds(e)) {
      const d = clickDiagnostic(selector, e, [before, afterScroll, await probe(ctx, selector, "at-failure")]);
      (evidence.clickDiagnostics ??= []).push(d);
      console.log(`DIAG       clickAt ${selector} out of view: ${JSON.stringify(d)}`);
    }
    throw e;
  }
}

const evidence = { startedAt: new Date().toISOString() };
try {
  const s = await call("session.new", { capabilities: {} });
  evidence.browser = { version: s.capabilities.browserVersion, platform: s.capabilities.platformName };
  evidence.install = await call("webExtension.install", { extensionData: { type: "path", path: join(root, "src") } });
  let opt = (await call("browsingContext.create", { type: "tab" })).context;
  let pop = (await call("browsingContext.create", { type: "tab" })).context;
  // U2: the popup is 270–360 px wide (the body sets it); the tab emulating it allows the maximum.
  await call("browsingContext.setViewport", { context: pop, viewport: { width: 360, height: 600 } });
  // Harness capability: privileged chrome-scope evaluation (used to flip Firefox prefs at
  // runtime). Not available in Firefox ESR 140; dependent checks are then NOT_TESTED.
  let chromeTop = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0]?.context;
  const CHROME_OK = chromeTop ? await evalJson(chromeTop, `async () => typeof Services !== "undefined" || typeof ChromeUtils !== "undefined"`).catch(() => false) : false;
  const NO_CHROME = "harness: privileged chrome scope unavailable in this Firefox version";
  evidence.chromeScopePrivileged = CHROME_OK;
  guardTop = CHROME_OK ? chromeTop : null;
  await open(opt, "options/options.html");

  // Harness helpers (C2): real master-password vaults instead of the removed demo unlock.
  const wipeVault = () => evalJson(opt, `async () => { await browser.storage.local.remove(["vault", "vault_backup", "vault_next", "vault_previous"]);
    await browser.storage.session.clear(); }`);
  async function resetVault(n, password = PW) {
    await wipeVault();
    const r = await msg(opt, "setup", { password, confirm: password });
    if (!r.ok) throw new Error("setup failed: " + JSON.stringify(r));
    let revision = 1, retries = 0;
    for (const a of syntheticAccounts(n)) {
      const res = await msg(opt, "addAccount", { revision, account: { name: a.name, secret: a.secret, url: a.url,
        algorithm: a.algorithm, digits: a.digits, period: a.period } });
      if (!res.ok) {
        // Setup helper (#31). A delivery error does not tell whether the write happened, and an
        // unchanged storage read alone does not prove that a delayed delivery cannot still land.
        // What makes a resend safe is the revision precondition of addAccount (compare-and-set):
        // of the original and the resend, at most one can be stored at revision + 1. So: let a
        // delayed delivery settle, read storage, resend only with the same revision, and let
        // storage decide every outcome; anything unexpected stops with the diagnostics.
        let lastRead = null; // kept for the diagnostics (#31: a failed read was reported as "stored: null")
        const stored = async () => { lastRead = await msg(opt, "listAccounts"); return lastRead.result; };
        const isThis = (now) => now && now.revision === revision + 1 && now.accounts.at(-1)?.name === a.name;
        await sleep(2000);
        let now = await stored();
        if (!isThis(now) && res.error === "delivery" && now?.revision === revision && retries++ < 3) {
          const again = await msg(opt, "addAccount", { revision, account: { name: a.name, secret: a.secret, url: a.url,
            algorithm: a.algorithm, digits: a.digits, period: a.period } });
          console.log(`seeding (#31): delivery error at revision ${revision}; resent with the same revision → ${again.ok ? "stored" : again.error}`);
          if (again.ok) { revision = again.result.revision; continue; }
          await sleep(2000);
          now = await stored(); // a conflict here means the delayed original landed first
        }
        if (!isThis(now)) throw new Error("addAccount failed: " + JSON.stringify({ res, expectedRevision: revision, stored: now ? { revision: now.revision, count: now.accounts.length, last: now.accounts.at(-1)?.name } : null, read: lastRead?.ok ? undefined : lastRead }));
        revision = now.revision;
        continue;
      }
      revision = res.result.revision;
    }
    return revision;
  }
  // Hard kill (simulated crash) or graceful quit (C3), relaunch with the same profile,
  // reinstall the extension.
  async function restart({ graceful = false, pid: knownPid } = {}) {
    const pid = knownPid ?? (CHROME_OK ? await evalJson(chromeTop, `async () => ${SVC}.appinfo.processID`).catch(() => ff.pid) : ff.pid);
    await collectGuard();
    const profile = ff.profile;
    if (graceful) await ff.close({ keepProfile: true }); else await ff.kill(pid);
    ff = await launchFirefox({ firefox: FIREFOX, prefs: PREFS, profile });
    await call("session.new", { capabilities: {} });
    await call("webExtension.install", { extensionData: { type: "path", path: join(root, "src") } });
    opt = (await call("browsingContext.create", { type: "tab" })).context;
    pop = (await call("browsingContext.create", { type: "tab" })).context;
    await call("browsingContext.setViewport", { context: pop, viewport: { width: 360, height: 600 } });
    chromeTop = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0]?.context;
    guardTop = CHROME_OK ? chromeTop : null;
    await open(opt, "options/options.html");
  }

  // H-1 (#31): the harness delivery guard. While a message is in flight, an event page
  // suspension is cancelled. Without one in flight, the suspension goes ahead, and the next
  // message wakes the page (startup path).
  if (!guardTop) notTested("H-1", "harness delivery guard: suspension cancelled while a message is in flight, normal suspension and wake-up otherwise", NO_CHROME);
  else {
    const terminate = `async () => { const e = WebExtensionPolicy.getByID(${JSON.stringify(EXT_ID)}).extension;
      await e.terminateBackground({ disableResetIdleForTest: true }); return e.backgroundState; }`;
    const a = (await msg(opt, "status")).result?.startedAt;
    await evalJson(guardTop, GUARD.enter); // a message is in flight
    const held = await evalJson(guardTop, terminate);
    const during = await evalJson(opt, `async () => browser.runtime.sendMessage({ cmd: "status" })`);
    if (!(await evalJson(guardTop, GUARD.exit))) throw new Error("H-1: unbalanced guard");
    const released = await evalJson(guardTop, terminate);
    const b = await msg(opt, "status");
    const stats = await evalJson(guardTop, GUARD.stats);
    record("H-1", "harness delivery guard: suspension cancelled while a message is in flight, normal suspension and wake-up otherwise",
      held === "running" && during?.result?.startedAt === a && released === "stopped" && b.ok && b.result.startedAt !== a && stats.inflight === 0,
      { stateWhileHeld: held, sameInstanceWhileHeld: during?.result?.startedAt === a, stateAfterRelease: released, wokeNewInstance: b.result?.startedAt !== a, cancels: stats.cancels.length });
  }

  // B6: locked by default, every sensitive command fails closed
  {
    const st = await msg(opt, "status");
    const r = await Promise.all(["getCodes", "listAccounts", "activity"].map((c) => msg(opt, c)));
    const page = await waitFor(opt, "document.body.dataset.state === 'locked' && document.body.dataset.locked === 'setup'");
    record("B6-1", "fresh install: not initialized, setup shown, sensitive commands rejected", st.result.unlocked === false &&
      st.result.initialized === false &&
      r.every((x) => x.ok === false && x.error === "locked") && page, { status: st, responses: r });
  }

  // B3: layout for 1/25/50/100 accounts
  const layouts = {};
  for (const n of [1, 25, 50, 100]) {
    await resetVault(n);
    const t0 = Date.now();
    await open(pop, "popup/popup.html");
    const rendered = await waitFor(pop, `document.body.dataset.rendered === "${n}"`, 10000);
    const ms = Date.now() - t0;
    const m = await evalJson(pop, `async () => {
      const rows = [...document.querySelectorAll("#list .row")];
      const list = document.getElementById("list"), footer = document.querySelector("footer");
      const cs = getComputedStyle(rows[0]);
      const out = { rows: rows.length, rowHeights: [...new Set(rows.map((r) => r.getBoundingClientRect().height))],
        bodyWidth: document.body.getBoundingClientRect().width, bodyHeight: document.body.getBoundingClientRect().height,
        bodyScrollWidth: document.body.scrollWidth, listClientHeight: list.clientHeight,
        listScrollHeight: list.scrollHeight, fontFamily: cs.fontFamily, fontSize: cs.fontSize,
        codesOk: [...document.querySelectorAll("#list .code")].every((c) => /^\\d{6,8}$/.test(c.textContent)),
        ticker: document.getElementById("ticker").textContent };
      list.scrollTop = list.scrollHeight;
      await new Promise((r) => requestAnimationFrame(r));
      const lr = list.getBoundingClientRect(), last = rows.at(-1).getBoundingClientRect(), fr = footer.getBoundingClientRect();
      out.lastRowReachable = last.top >= lr.top - 0.5 && last.bottom <= lr.bottom + 0.5;
      out.footerVisible = fr.top >= lr.bottom - 1 && fr.bottom <= innerHeight + 0.5;
      list.scrollTop = 0;
      return out; }`);
    m.renderMs = ms;
    layouts[n] = m;
    // Default appearance must keep the Phase B dimensions exactly (no unintended growth), plus the
    // approved #140 changes on desktop: the 10 px height grip below the footer, and a long list
    // using the full 600 px popup (559 px list + 6 padding + 25 footer + 10 grip) instead of 591.
    const expectedBody = n === 1 ? 66 : 600;
    m.expectedBodyHeight = expectedBody;
    const pass = rendered && m.rows === n && m.rowHeights.length === 1 && m.rowHeights[0] === 25 &&
      // 1.2 U2: the width follows the longest name, 270-360 px (popup-width.mjs checks the rule in detail).
      m.bodyHeight === expectedBody && m.bodyWidth >= 270 && m.bodyWidth <= 360 && m.bodyScrollWidth <= m.bodyWidth && m.bodyHeight <= 600 && m.lastRowReachable &&
      m.footerVisible && /monospace/.test(m.fontFamily) && m.codesOk && ms < 3000;
    record(`B3-${n}`, `popup layout with ${n} account(s)`, pass, m);
    if (n === 25) {
      for (const theme of ["dark", "light"]) {
        await evalJson(opt, `async () => browser.storage.local.set({ settings: { theme: "${theme}" } })`);
        await open(pop, "popup/popup.html");
        await waitFor(pop, `document.body.dataset.rendered === "25"`);
        const h = Math.ceil(m.bodyHeight);
        const shot = await call("browsingContext.captureScreenshot", { context: pop,
          clip: { type: "box", x: 0, y: 0, width: Math.ceil(m.bodyWidth), height: h } });
        mkdirSync(OUT, { recursive: true });
        writeFileSync(join(OUT, `popup-25-accounts-${theme}-de.png`), Buffer.from(shot.data, "base64"));
      }
      await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
    }
  }

  // B7: appearance extremes with 100 accounts — no clipping/overlap, uniform rows, contrast
  {
    // Every supported layout configuration: font 12–20 px × row height auto/22/25/30, with
    // the color modes rotating (dark, light, auto, custom) so each appears at every size band.
    const combos = [];
    const colorModes = [{ theme: "dark" }, { theme: "light" }, { theme: "auto" },
      { theme: "auto", customColors: true, fg: "#1a1a1a", bg: "#f0efe6" }];
    for (let fontSize = 12; fontSize <= 20; fontSize++) for (const rowHeight of ["auto", 22, 25, 30]) {
      combos.push({ fontSize, rowHeight, ...colorModes[combos.length % colorModes.length] });
    }
    combos.push({ fontSize: 20, rowHeight: 22, theme: "dark", customColors: true, fg: "#777777", bg: "#808080" });
    for (const c of combos) {
      await evalJson(opt, `async () => browser.storage.local.set({ settings: ${JSON.stringify(c)} })`);
      await open(pop, "popup/popup.html");
      await waitFor(pop, `document.body.dataset.rendered === "100"`, 10000);
      // #126: in one case the codes expire while the measurement waits for its frame. The clock of the
      // popup page passes their end, its own tick() rebuilds the list, and only then the frame comes.
      const rollover = c.fontSize === 16 && c.rowHeight === 22;
      if (rollover) await evalJson(pop, `async () => { const raf = window.requestAnimationFrame, now = Date.now;
        window.requestAnimationFrame = (cb) => { window.requestAnimationFrame = raf;
          new MutationObserver((_, o) => { o.disconnect(); Date.now = now; raf(cb); }).observe(document.getElementById("list"), { childList: true });
          Date.now = () => now() + 30000; }; }`);
      const m = await evalJson(pop, `async () => { for (let renders = 1; ; renders++) {
        const rows = [...document.querySelectorAll("#list .row")], list = document.getElementById("list");
        const px = (el) => getComputedStyle(el).fontSize;
        const issues = [];
        const check = (row, i) => {
          const r = row.getBoundingClientRect(), [n, c, ic] = [".name", ".code", ".icon"].map((s) => row.querySelector(s));
          const [nr, cr, ir] = [n, c, ic].map((e) => e.getBoundingClientRect());
          if (nr.right > cr.left + 0.5) issues.push(i + ": name overlaps code");
          if (cr.right > ir.left + 0.5) issues.push(i + ": code overlaps icon");
          if (ir.right > r.right - 11) issues.push(i + ": icon outside padding");
          if (c.scrollWidth > c.clientWidth + 0.5) issues.push(i + ": code truncated");
          for (const [e, er] of [[n, nr], [c, cr]]) {
            if (er.top < r.top - 0.5 || er.bottom > r.bottom + 0.5) issues.push(i + ": text box exceeds row");
            if (e.scrollHeight > e.clientHeight + 0.5) issues.push(i + ": text clipped vertically");
          }
        };
        rows.slice(0, 12).forEach(check);
        list.scrollTop = list.scrollHeight;
        await new Promise((r) => requestAnimationFrame(r));
        // #126: the popup rebuilds its rows when codes expire (every 30 s). Then measure the new rows from
        // the start; from here on nothing waits. Rows that never stay are measured as they are and FAIL.
        if (!rows[0]?.isConnected && renders < 3) { list.scrollTop = 0; continue; }
        const last = rows.at(-1), lr = list.getBoundingClientRect(), la = last.getBoundingClientRect();
        check(last, rows.length - 1);
        const f = document.querySelector("footer").getBoundingClientRect();
        const name = rows[0].querySelector(".name");
        return { renders, rows: rows.length, rowHeights: [...new Set(rows.map((r) => r.getBoundingClientRect().height))],
          nameFont: px(name), codeFont: px(rows[0].querySelector(".code")),
          bodyWidth: document.body.getBoundingClientRect().width, bodyHeight: document.body.getBoundingClientRect().height,
          bodyScrollWidth: document.body.scrollWidth, issues,
          lastRowVisible: la.top >= lr.top - 0.5 && la.bottom <= lr.bottom + 0.5,
          footerVisible: f.top >= lr.bottom - 1 && f.bottom <= innerHeight + 0.5,
          // #126: both contrast colors with the element state, read the same way (color-diag.mjs).
          fgProbe: (${colorProbe})("#list .row .name", "color"), bgProbe: (${colorProbe})("body", "background-color"),
          mode: document.documentElement.dataset.theme }; } }`);
      // #126: an unusable computed color is a FAIL with its raw value and element state, never a
      // crash and never a substituted color.
      const colors = b7Colors(m.fgProbe, m.bgProbe);
      if (colors.failure) { m.colorFailure = colors.failure; console.log(`DIAG       B7 color (#126): ${JSON.stringify(colors.failure)}`); }
      else Object.assign(m, { fg: colors.fg, bg: colors.bg, contrast: Math.round(contrast(colors.fg, colors.bg) * 100) / 100 });
      m.expectedRowHeight = rowHeightPx(c.fontSize, c.rowHeight);
      const label = `${c.fontSize}px/${c.rowHeight}/${c.customColors ? (c.fg === "#777777" ? "custom-low-contrast" : "custom") : c.theme}`;
      record(`B7-${label}`, `appearance ${label} with 100 accounts`, m.rows === 100 && m.rowHeights.length === 1 &&
        m.rowHeights[0] === m.expectedRowHeight && m.nameFont === `${c.fontSize}px` && m.codeFont === `${c.fontSize}px` &&
        m.bodyWidth >= 270 && m.bodyWidth <= 360 && m.bodyScrollWidth <= m.bodyWidth && m.bodyHeight <= 600 && m.issues.length === 0 &&
        m.lastRowVisible && m.footerVisible && !m.colorFailure && m.contrast >= 4.5 && (!rollover || m.renders >= 2), { settings: c, ...m });
      if ([["12", "auto"], ["20", "30"]].some(([f, r]) => String(c.fontSize) === f && String(c.rowHeight) === r) ||
        c.fg === "#777777") {
        await evalJson(pop, `async () => { document.getElementById("list").scrollTop = 0; }`);
        const h = Math.ceil(m.bodyHeight);
        const shot = await call("browsingContext.captureScreenshot", { context: pop, clip: { type: "box", x: 0, y: 0, width: Math.ceil(m.bodyWidth), height: h } });
        writeFileSync(join(OUT, `popup-appearance-${label.replace(/\//g, "-")}.png`), Buffer.from(shot.data, "base64"));
      }
    }

    // Auto follows a live change of the Firefox color scheme (no reload)
    const chrome = chromeTop;
    const setScheme = (v) => evalJson(chrome, `async () => ${SVC}.prefs.setIntPref("layout.css.prefers-color-scheme.content-override", ${v})`);
    if (!CHROME_OK) notTested("B7-auto", "theme auto follows live prefers-color-scheme changes", NO_CHROME);
    else {
    await evalJson(opt, `async () => browser.storage.local.set({ settings: { theme: "auto" } })`);
    await open(pop, "popup/popup.html");
    await waitFor(pop, `document.body.dataset.rendered === "100"`);
    const seen = [];
    for (const v of [0, 1, 0]) { // 0 = dark, 1 = light
      await setScheme(v);
      const want = v === 0 ? "dark" : "light";
      seen.push({ want, ok: await waitFor(pop, `document.documentElement.dataset.theme === "${want}"`, 3000),
        bg: await evalJson(pop, `async () => getComputedStyle(document.body).backgroundColor`) });
    }
    await evalJson(chrome, `async () => ${SVC}.prefs.clearUserPref("layout.css.prefers-color-scheme.content-override")`);
    record("B7-auto", "theme auto follows live prefers-color-scheme changes", seen.every((s) => s.ok) &&
      seen[0].bg !== seen[1].bg, { transitions: seen });
    }

    // Options page: live preview, persistence, contrast hint, reset to defaults
    await evalJson(opt, `async () => browser.storage.local.set({ settings: { sort: "alpha", autoLockMinutes: 7 } })`);
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    const ui = await evalJson(opt, `async () => {
      const f = document.getElementById("settingsForm"), el = f.elements, pv = document.querySelector("#appearancePreview .name");
      el.fontSize.value = "20"; f.dispatchEvent(new Event("input", { bubbles: true }));
      const livePreview = getComputedStyle(pv).fontSize;
      el.rowHeight.value = "22"; el.customColors.checked = true; el.fg.value = "#777777"; el.bg.value = "#808080";
      f.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 200));
      const stored = (await browser.storage.local.get("settings")).settings;
      const hints = { contrast: !document.getElementById("contrastNote").hidden, row: !document.getElementById("rowNote").hidden,
        rowText: document.getElementById("rowNote").textContent, out: document.getElementById("fontSizeOut").textContent };
      document.getElementById("resetAppearance").click();
      await new Promise((r) => setTimeout(r, 200));
      const reset = (await browser.storage.local.get("settings")).settings;
      return { livePreview, stored, hints, reset, previewAfterReset: getComputedStyle(pv).fontSize }; }`);
    const r = ui.reset;
    record("B7-options", "options: live preview, saved separately, hints, reset keeps behaviour settings",
      ui.livePreview === "20px" && ui.stored.fontSize === 20 && ui.stored.rowHeight === 22 && ui.stored.customColors &&
      ui.hints.contrast && ui.hints.row && ui.hints.out === "20 px" && r.theme === "auto" && r.fontSize === 16 &&
      r.rowHeight === "auto" && r.customColors === false && r.sort === "alpha" && r.autoLockMinutes === 7 &&
      ui.previewAfterReset === "16px", ui);
    await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
    for (const [scheme, v] of CHROME_OK ? [["dark", 0], ["light", 1]] : []) {
      await setScheme(v);
      await sleep(300);
      await showTabOf(opt, "#appearance");
      const box = await evalJson(opt, `async () => { const s = document.getElementById("appearance");
        s.scrollIntoView(); const r = s.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }`);
      const shot = await call("browsingContext.captureScreenshot", { context: opt,
        clip: { type: "box", x: box.x, y: box.y, width: box.w, height: box.h } });
      writeFileSync(join(OUT, `options-appearance-auto-${scheme}-de.png`), Buffer.from(shot.data, "base64"));
    }
    // F1-1 (feedback 01, finding 2): custom colors recolor only the popup list and the
    // appearance preview; the options page keeps the theme's own colors (auto, light, dark).
    if (!CHROME_OK) notTested("F1-1", "custom colors affect only the popup list and the preview, never the options page (auto, light, dark)", NO_CHROME);
    else {
      const CUSTOM = { customColors: true, fg: "#ffff00", bg: "#7a0000" };
      const rgb = (hex) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
      const cases = [];
      for (const [theme, scheme, pageBg] of [["light", 0, "#ffffff"], ["dark", 1, "#1c1b22"], ["auto", 0, "#1c1b22"], ["auto", 1, "#ffffff"]]) {
        await setScheme(scheme);
        await evalJson(opt, `async () => browser.storage.local.set({ settings: ${JSON.stringify({ theme, ...CUSTOM })} })`);
        await open(opt, "options/options.html");
        await waitFor(opt, "document.body.dataset.state === 'unlocked'");
        await sleep(200);
        const page = await evalJson(opt, `async () => { const cs = (sel) => getComputedStyle(document.querySelector(sel));
          return { body: cs("body").backgroundColor, text: cs("h2").color, label: cs("#settingsForm label").color,
            button: cs("#resetAppearance").backgroundColor, input: cs("#accountForm input[name=name]").backgroundColor,
            preview: cs("#appearance .preview").backgroundColor, previewText: cs("#appearancePreview .name").color }; }`);
        await open(pop, "popup/popup.html");
        await waitFor(pop, `document.body.dataset.rendered !== undefined`);
        const popupBg = await evalJson(pop, `async () => getComputedStyle(document.body).backgroundColor`);
        const pageOwn = page.body === rgb(pageBg) && ![page.text, page.label].includes(rgb(CUSTOM.fg)) &&
          ![page.button, page.input].includes(rgb(CUSTOM.bg));
        cases.push({ theme, scheme: scheme ? "light" : "dark", ok: pageOwn && page.preview === rgb(CUSTOM.bg) && page.previewText === rgb(CUSTOM.fg) && popupBg === rgb(CUSTOM.bg), page, popupBg });
        if (theme !== "auto" || scheme === 0) {
          await showTabOf(opt, "#appearance");
          const box = await evalJson(opt, `async () => { const s = document.getElementById("appearance");
            s.scrollIntoView(); const r = s.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }`);
          const shot = await call("browsingContext.captureScreenshot", { context: opt, clip: { type: "box", x: box.x, y: box.y, width: box.w, height: box.h } });
          writeFileSync(join(OUT, `feedback01-custom-colors-${theme}${theme === "auto" ? "-dark" : ""}-de.png`), Buffer.from(shot.data, "base64"));
        }
      }
      record("F1-1", "custom colors affect only the popup list and the preview, never the options page (auto, light, dark)", cases.every((c) => c.ok), { cases });
    }
    {
      // F1-2 (finding 5, no chrome scope needed): every row-height choice shows its effective
      // height; at 20 px font 22 and 25 px give the same effective height, at 12 px they differ.
      const eff = async (fontSize) => {
        await evalJson(opt, `async () => browser.storage.local.set({ settings: { fontSize: ${fontSize}, rowHeight: 22 } })`);
        await open(opt, "options/options.html");
        await waitFor(opt, "document.body.dataset.state === 'unlocked'");
        await showTabOf(opt, "#appearance");
        return evalJson(opt, `async () => ({ choices: Object.fromEntries([...document.querySelectorAll("input[name=rowHeight]")].map((i) =>
          [i.value, i.parentElement.querySelector(".eff").textContent.trim()])), note: document.getElementById("rowNote").textContent,
          noteShown: !document.getElementById("rowNote").hidden, previewRow: getComputedStyle(document.querySelector("#appearancePreview .row")).height })`);
      };
      const big = await eff(20), small = await eff(12);
      record("F1-2", "row height: effective height shown for every choice and in a note; equal results at a large font are visible; no clipping (preview row = effective height)",
        big.choices["22"] === big.choices["25"] && small.choices["22"] !== small.choices["25"] && big.noteShown && small.noteShown &&
        /\d+ px/.test(big.note) && big.previewRow === big.choices["22"].replace(/[()\s]/g, ""), { big, small });
      await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
    }
    {
      // F2-1 (feedback 02, finding 1): repeated appearance changes through the form, with real
      // pointer and key input where BiDi can drive it (checkbox, slider, radio); the color
      // inputs get the input and change events the native picker fires. The last valid text
      // color must win in storage, preview and popup; a too faint one is kept in the settings,
      // replaced visibly in preview and popup, and explained.
      await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      const show = (sel) => evalJson(opt, `async () => { document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: "center" }); return true; }`);
      const pick = (name, value) => evalJson(opt, `async () => { const el = document.querySelector("#settingsForm input[name=${name}]");
        el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true })); await new Promise((r) => setTimeout(r, 150)); return true; }`);
      const keys = async (...vals) => call("input.performActions", { context: opt, actions: [{ type: "key", id: "kb2",
        actions: vals.flatMap((v) => [{ type: "keyDown", value: v }, { type: "keyUp", value: v }]) }] });
      const state = () => evalJson(opt, `async () => ({ stored: (await browser.storage.local.get("settings")).settings,
        previewText: getComputedStyle(document.querySelector("#appearancePreview .name")).color,
        previewBg: getComputedStyle(document.querySelector("#appearance .preview")).backgroundColor,
        input: document.querySelector("#settingsForm input[name=fg]").value,
        note: document.getElementById("contrastNote").hidden ? "" : document.getElementById("contrastNote").textContent })`);
      const popupText = async () => { await open(pop, "popup/popup.html");
        await waitFor(pop, `document.body.dataset.state === "unlocked" || document.body.dataset.state === "locked"`);
        return evalJson(pop, `async () => getComputedStyle(document.querySelector("#list .row .name") ?? document.body).color`); };
      await show("#settingsForm input[name=customColors]");
      await clickAt(opt, "#settingsForm input[name=customColors]");
      await pick("fg", "#ffff00");
      await pick("bg", "#1e1e1e");
      await show("#fontSize");
      await clickAt(opt, "#fontSize");
      await keys("\uE014", "\uE014", "\uE014"); // ArrowRight: larger font through the real slider
      await sleep(200);
      await show("#settingsForm input[name=rowHeight][value='30']");
      await clickAt(opt, "#settingsForm input[name=rowHeight][value='30']");
      await sleep(200);
      await pick("bg", "#202020");
      await pick("fg", "#66ccff"); // a valid, contrasting color after font and row changes
      const valid = await state();
      const validPopup = await popupText();
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      await pick("fg", "#3366ff"); // too faint on #202020: corrected visibly, choice kept
      const faint = await state();
      const faintPopup = await popupText();
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      await pick("fg", "#ffcc00"); // and a valid one wins again
      const again = await state();
      record("F2-1", "repeated appearance changes (text color, background, font size, row height, text color again) through the form: the last valid text color wins in storage, preview and popup; a too faint color is kept, replaced visibly with an explanation naming both colors",
        valid.stored.fg === "#66ccff" && valid.stored.bg === "#202020" && valid.stored.fontSize > 16 && valid.stored.rowHeight === 30 &&
        valid.previewText === "rgb(102, 204, 255)" && valid.previewBg === "rgb(32, 32, 32)" && valid.note === "" && validPopup === "rgb(102, 204, 255)" &&
        faint.stored.fg === "#3366ff" && faint.input === "#3366ff" && faint.previewText === "rgb(255, 255, 255)" && faintPopup === "rgb(255, 255, 255)" &&
        faint.note.includes("#3366ff") && faint.note.includes("#ffffff") &&
        again.stored.fg === "#ffcc00" && again.previewText === "rgb(255, 204, 0)" && again.note === "" && again.stored.fontSize === valid.stored.fontSize,
        { valid, validPopup, faint, faintPopup, again });
      await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
    }
    if (CHROME_OK) await evalJson(chrome, `async () => ${SVC}.prefs.clearUserPref("layout.css.prefers-color-scheme.content-override")`);
  }

  // B8: subtle row hover (trusted BiDi pointer input in the popup document)
  {
    const chrome = chromeTop;
    const pref = async (name, v) => CHROME_OK && evalJson(chrome, v === null
      ? `async () => ${SVC}.prefs.clearUserPref("${name}")` : `async () => ${SVC}.prefs.setIntPref("${name}", ${v})`);
    const rgbHex = (rgb) => "#" + rgb.match(/\d+/g).slice(0, 3).map((v) => Number(v).toString(16).padStart(2, "0")).join("");
    // Hosted CI runners (Windows, macOS) report prefers-reduced-motion: reduce system-wide;
    // pin "no preference" for the transition check (B8-3 covers the reduced case).
    await pref("ui.prefersReducedMotion", 0);
    const move = (x, y) => call("input.performActions", { context: pop, actions: [{ type: "pointer", id: "mouse",
      parameters: { pointerType: "mouse" }, actions: [{ type: "pointerMove", x: Math.round(x), y: Math.round(y), duration: 0 }] }] });
    const state = (i) => evalJson(pop, `async () => { const row = [...document.querySelectorAll("#list .row")].at(${i});
      const r = row.getBoundingClientRect(), cs = getComputedStyle(row);
      return { hover: row.matches(":hover"), bg: cs.backgroundColor, fg: cs.color, rect: [r.x, r.y, r.width, r.height],
        transition: cs.transitionDuration }; }`);
    const parts = (i) => evalJson(pop, `async () => { const row = [...document.querySelectorAll("#list .row")].at(${i});
      const r = row.getBoundingClientRect(), c = (s) => { const e = row.querySelector(s).getBoundingClientRect(); return [e.x + e.width / 2, r.y + r.height / 2]; };
      return { name: c(".name"), code: c(".code"), free: [r.x + 4, r.y + r.height / 2], icon: c(".icon") }; }`);
    // The auto cases need a runtime color-scheme override (privileged chrome scope).
    const cases = CHROME_OK ? [["dark", null], ["light", null], ["auto", 0], ["auto", 1]] : [["dark", null], ["light", null]];
    if (!CHROME_OK) notTested("B8-1-auto", "hover in theme auto (dark/light system scheme)", NO_CHROME);
    const out = [];
    for (const [theme, override] of cases) {
      if (override !== null) await pref("layout.css.prefers-color-scheme.content-override", override);
      await evalJson(opt, `async () => browser.storage.local.set({ settings: { theme: "${theme}" } })`);
      await open(pop, "popup/popup.html");
      await waitFor(pop, `document.body.dataset.rendered === "100"`);
      const tok = themeTokens({ ...DEFAULT_SETTINGS, theme }, override === 0);
      await move(135, 595); // park the pointer on the footer
      await sleep(150);
      const idle = await state(1);
      const p = await parts(1);
      const hovered = {};
      for (const [which, [x, y]] of Object.entries(p)) {
        await move(x, y);
        await sleep(150); // > 80 ms transition
        const s = await state(1);
        hovered[which] = { hover: s.hover, bg: rgbHex(s.bg), sameRect: JSON.stringify(s.rect) === JSON.stringify(idle.rect) };
      }
      await evalJson(pop, `async () => { const l = document.getElementById("list"); l.scrollTop = l.scrollHeight; }`);
      await sleep(100);
      const lp = await parts(-1);
      await move(...lp.name);
      await sleep(150);
      const last = await state(-1);
      const fg = rgbHex(idle.fg);
      out.push({ theme, system: override === null ? "-" : override === 0 ? "dark" : "light", expectedHover: tok.hover,
        idleBg: rgbHex(idle.bg), hovered, scrolledLastRow: { hover: last.hover, bg: rgbHex(last.bg) },
        contrastOnHover: Math.round(contrast(fg, tok.hover) * 100) / 100, transition: idle.transition,
        ok: Object.values(hovered).every((h) => h.hover && h.bg === tok.hover && h.sameRect) && last.hover &&
          rgbHex(last.bg) === tok.hover && rgbHex(idle.bg) !== tok.hover && contrast(fg, tok.hover) >= 4.5 &&
          idle.transition === "0.08s" });
      if (override !== null) await pref("layout.css.prefers-color-scheme.content-override", null);
    }
    record("B8-1", "hover highlights the whole row (name/code/free space/icon, scrolled rows) in light/dark/auto, no layout shift, contrast >= 4.5",
      out.every((o) => o.ok), { cases: out });

    // Keyboard focus ring (Tab) without changing the row size
    await open(pop, "popup/popup.html");
    await waitFor(pop, `document.body.dataset.rendered === "100"`);
    const before = await state(0);
    await call("input.performActions", { context: pop, actions: [{ type: "key", id: "kb", actions: [
      { type: "keyDown", value: "" }, { type: "keyUp", value: "" }] }] });
    await sleep(150);
    const focus = await evalJson(pop, `async () => { const a = document.activeElement, cs = getComputedStyle(a), r = a.getBoundingClientRect();
      return { isRow: a.classList.contains("row"), focusVisible: a.matches(":focus-visible"), outline: cs.outlineStyle + " " + cs.outlineWidth,
        offset: cs.outlineOffset, rect: [r.x, r.y, r.width, r.height] }; }`);
    record("B8-2", "keyboard focus shows a visible inset outline without layout shift", focus.isRow && focus.focusVisible &&
      focus.outline === "solid 2px" && focus.offset === "-2px" && JSON.stringify(focus.rect) === JSON.stringify(before.rect), focus);

    // B8-4 (issue #3): keyboard-only operation with trusted key input. The list is not a tab
    // stop, Tab walks the rows, Enter and Space copy the focused row, the footer is reachable.
    {
      const keys = (...vals) => call("input.performActions", { context: pop, actions: [{ type: "key", id: "kb",
        actions: vals.flatMap((v) => [{ type: "keyDown", value: v }, { type: "keyUp", value: v }]) }] });
      const TAB = "", ENTER = "", SPACE = " ";
      const where = () => evalJson(pop, `async () => { const a = document.activeElement, rows = [...document.querySelectorAll("#list .row")];
        return { row: rows.indexOf(a), id: a.id, focusVisible: a.matches(":focus-visible") }; }`);
      await evalJson(pop, `async () => { // test harness: record the popup's clipboard writes
        window.__writes = []; const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
        navigator.clipboard.writeText = (s) => { window.__writes.push(s); return orig(s); }; return true; }`);
      const copiedRow = async (i) => (await waitFor(pop, `document.querySelectorAll("#list .row")[${i}].dataset.copied === "ok"`, 2000)) &&
        (await evalJson(pop, `async () => window.__writes.at(-1) === document.querySelectorAll("#list .row")[${i}].querySelector(".code").textContent`));
      const start = await where(); // after B8-2's single Tab
      await keys(TAB); const second = await where();
      await keys(ENTER); const enterCopies = await copiedRow(1);
      // wait for the 1 s copy confirmation to end (a fixed sleep was too short on a loaded CI runner)
      await waitFor(pop, `!document.querySelectorAll("#list .row")[1].dataset.busy`, 5000);
      await keys(TAB); const third = await where();
      await keys(SPACE); const spaceCopies = await copiedRow(2);
      await keys(...Array(97).fill(TAB)); const lastRow = await where();
      await keys(TAB); const searchBtn = await where(); // 1.2 U1: the search button comes first in the footer
      await keys(TAB); const scanBtn = await where();
      await keys(TAB); const lockBtn = await where();
      await keys(TAB); const settingsBtn = await where();
      const writes = await evalJson(pop, `async () => window.__writes.length`);
      record("B8-4", "keyboard only (issue #3, supporting evidence): first Tab lands on a row (list not a tab stop), Tab walks the rows, Enter and Space copy the focused row once each, Tab reaches search, scan, lock and settings",
        start.row === 0 && second.row === 1 && enterCopies && third.row === 2 && spaceCopies && lastRow.row === 99 && searchBtn.id === "searchBtn" && scanBtn.id === "scan" && scanBtn.focusVisible && lockBtn.id === "lock" &&
        settingsBtn.id === "settings" && lockBtn.focusVisible && settingsBtn.focusVisible && writes === 2,
        { start, second, enterCopies, third, spaceCopies, lastRow, searchBtn, scanBtn, lockBtn, settingsBtn, writes });
    }

    // B8-6 (#46, R3.3): Up/Down move between rows, Home/End jump, no wrap-around, the focused row
    // stays visible in the scrolled list, Enter still copies it, Tab still walks every row.
    {
      await open(pop, "popup/popup.html");
      await waitFor(pop, `document.body.dataset.rendered === "100"`);
      const keys = (...vals) => call("input.performActions", { context: pop, actions: [{ type: "key", id: "kb6",
        actions: vals.flatMap((v) => [{ type: "keyDown", value: v }, { type: "keyUp", value: v }]) }] });
      const TAB = "\uE004", ENTER = "\uE007", UP = "\uE013", DOWN = "\uE015", HOME = "\uE011", END = "\uE010";
      const where = () => evalJson(pop, `async () => { const a = document.activeElement, rows = [...document.querySelectorAll("#list .row")];
        const l = document.getElementById("list").getBoundingClientRect(), r = a.getBoundingClientRect();
        return { row: rows.indexOf(a), visible: a.matches(":focus-visible"), inView: r.top >= l.top - 1 && r.bottom <= l.bottom + 1 }; }`);
      await keys(TAB); const first = await where();
      await keys(DOWN, DOWN); const down2 = await where();
      await keys(UP); const up1 = await where();
      await keys(END); const end = await where();
      await keys(DOWN); const noWrapEnd = await where();
      await keys(HOME); const home = await where();
      await keys(UP); const noWrapHome = await where();
      await keys(TAB); const tabNext = await where();
      await evalJson(pop, `async () => { window.__writes = []; const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
        navigator.clipboard.writeText = (s) => { window.__writes.push(s); return orig(s); }; return true; }`);
      await keys(DOWN, ENTER);
      const copied = (await waitFor(pop, `document.querySelectorAll("#list .row")[2].dataset.copied === "ok"`, 2000)) &&
        (await evalJson(pop, `async () => window.__writes.length === 1 && window.__writes[0] === document.querySelectorAll("#list .row")[2].querySelector(".code").textContent`));
      const label = await evalJson(pop, `async () => document.getElementById("list").getAttribute("aria-label")`);
      record("B8-6", "arrow keys (#46): Down/Up move one row, End/Home jump, no wrap-around, focused row visible and focus-visible, Tab still walks rows, Enter copies the arrow-focused row, list has an accessible name",
        first.row === 0 && down2.row === 2 && up1.row === 1 && end.row === 99 && end.inView && noWrapEnd.row === 99 && home.row === 0 && home.inView &&
        noWrapHome.row === 0 && tabNext.row === 1 && [down2, end, home].every((w) => w.visible) && copied && !!label,
        { first, down2, up1, end, noWrapEnd, home, noWrapHome, tabNext, copied, label });
    }

    // B8-7 (1.2 U1, A-U1): popup search. Hidden by default (compact UI unchanged), filters as the user
    // types, says when nothing matches, Escape clears it, type-to-search from a row, Down/Up between
    // field and list, the query never reaches storage.
    {
      await open(pop, "popup/popup.html");
      await waitFor(pop, `document.body.dataset.rendered === "100"`);
      const keys = (...vals) => call("input.performActions", { context: pop, actions: [{ type: "key", id: "kb7",
        actions: vals.flatMap((v) => [{ type: "keyDown", value: v }, { type: "keyUp", value: v }]) }] });
      const typeText = (text) => keys(...[...text]);
      const TAB = "\uE004", ESC = "\uE00C", UP = "\uE013", DOWN = "\uE015";
      const view = () => evalJson(pop, `async () => { const f = document.getElementById("search"), a = document.activeElement;
        return { fieldShown: !f.hidden, value: f.value, focusField: a === f, row: [...document.querySelectorAll("#list .row")].indexOf(a),
          rows: document.querySelectorAll("#list .row").length, empty: document.querySelector("#list .empty")?.textContent ?? null,
          names: [...document.querySelectorAll("#list .row .name")].map((n) => n.textContent),
          announce: document.getElementById("announce").textContent, expanded: document.getElementById("searchBtn").getAttribute("aria-expanded"),
          height: document.documentElement.scrollHeight }; }`);
      const initial = await view();
      const names = initial.names;
      const q = (() => { for (const name of names) { const c = name.slice(-4).trim(); const k = names.filter((x) => x.toLowerCase().includes(c.toLowerCase())).length; if (c.length >= 2 && !/\s/.test(c[0]) && k > 0 && k < 100) return c; } return names[0]; })(); // the tail of a name that matches a real subset of the list
      const expected = initial.names.filter((n) => n.toLowerCase().includes(q.toLowerCase())).length;
      await clickAt(pop, "#searchBtn"); const opened = await view();
      await typeText(q.toUpperCase()); const filtered = await view();
      await typeText("~~~"); const none = await view();
      await keys(ESC); const cleared = await view();
      await keys(TAB); await typeText(q.slice(0, 1)); const typeAhead = await view();
      await keys(DOWN); const toList = await view();
      await keys(UP); const toField = await view();
      const stored = await evalJson(opt, `async () => JSON.stringify(await browser.storage.local.get(null)) + JSON.stringify(await browser.storage.session.get(null).catch(() => ({})))`);
      record("B8-7", "popup search (A-U1): hidden by default, filters case-insensitively while typing with a count announcement, empty result says so, Escape clears and returns to the list, type-to-search from a row, Down/Up between field and list, popup stays under 600 px, query not stored",
        !initial.fieldShown && initial.rows === 100 && opened.fieldShown && opened.focusField && opened.expanded === "true" &&
        filtered.rows === expected && expected > 0 && expected < 100 && filtered.announce.includes(String(expected)) && filtered.height <= 600 &&
        none.rows === 0 && !!none.empty && cleared.fieldShown === false && cleared.rows === 100 && cleared.row === 0 && cleared.expanded === "false" &&
        typeAhead.fieldShown && typeAhead.focusField && typeAhead.value === q.slice(0, 1) && toList.row === 0 && toField.focusField &&
        !stored.includes(q.toUpperCase() + "~~~") && !stored.includes(JSON.stringify(q.toUpperCase())),
        { q, expected, initial: { ...initial, names: undefined }, opened: { ...opened, names: undefined }, filtered: { ...filtered, names: undefined },
          none: { ...none, names: undefined }, cleared: { ...cleared, names: undefined }, typeAhead: { ...typeAhead, names: undefined },
          toList: { ...toList, names: undefined }, toField: { ...toField, names: undefined } });
    }

    // B8-5 (issue #3): the rows are rebuilt when the codes expire (every 30 s); the keyboard
    // focus must stay on the same entry, otherwise keyboard users lose their place.
    {
      await open(pop, "popup/popup.html");
      await waitFor(pop, `document.body.dataset.rendered === "100"`);
      await call("input.performActions", { context: pop, actions: [{ type: "key", id: "kb5", actions: ["", "", ""]
        .flatMap((v) => [{ type: "keyDown", value: v }, { type: "keyUp", value: v }]) }] });
      const focused = () => evalJson(pop, `async () => { const a = document.activeElement;
        return { id: a.dataset.id ?? null, row: [...document.querySelectorAll("#list .row")].indexOf(a), visible: a.matches(":focus-visible"),
          code: a.querySelector(".code")?.textContent ?? null }; }`);
      const before = await focused();
      await sleep(30_000 - (Date.now() % 30_000) + 1500); // past the next period boundary
      // The popup checks once a second and then fetches the codes; on a loaded runner the rebuild
      // can come later than 1.5 s (CI run 46533985119, Windows). Wait for the new code (at most
      // 6 s more), then check the focus. Still a FAIL if the code never changes.
      let after = await focused();
      for (let i = 0; i < 30 && after.code === before.code; i++) { await sleep(200); after = await focused(); }
      record("B8-5", "keyboard focus stays on the same entry when the codes refresh at a period boundary",
        before.row === 2 && !!before.id && after.id === before.id && after.row === 2 && after.visible && after.code !== before.code,
        { before, after });
    }

    // prefers-reduced-motion: no transition
    if (!CHROME_OK) notTested("B8-3", "prefers-reduced-motion disables the hover transition", NO_CHROME);
    else {
    await pref("ui.prefersReducedMotion", 1);
    await open(pop, "popup/popup.html");
    await waitFor(pop, `document.body.dataset.rendered === "100"`);
    const reduced = (await state(0)).transition;
    await pref("ui.prefersReducedMotion", null);
    record("B8-3", "prefers-reduced-motion disables the hover transition", reduced === "0s", { transitionDuration: reduced });
    }
    await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
  }

  // B3: click-to-copy with real (trusted) pointer input and confirmation indicator
  {
    await open(pop, "popup/popup.html");
    await waitFor(pop, `document.body.dataset.rendered === "100"`);
    await clickAt(pop, "#list li:first-child .row");
    const ok = await waitFor(pop, `document.querySelector("#list .row").dataset.copied === "ok"`, 2000);
    const announce = await evalJson(pop, `async () => document.getElementById("announce").textContent`);
    const cleared = await waitFor(pop, `!document.querySelector("#list .row").dataset.copied`, 2500);
    record("B3-copy", "click copies (writeText resolved), indicator shown and reset", ok && cleared && !!announce,
      { copied: ok, announce, indicatorReset: cleared });
  }

  // B6: security boundary — responses, DOM and storage contain no secrets
  {
    const resp = { status: await msg(opt, "status"), codes: await msg(opt, "getCodes"),
      list: await msg(opt, "listAccounts"), preview: await msg(opt, "importPreview", { text: LEGACY_TEXT }) };
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    const dom = { popup: await evalJson(pop, `async () => document.documentElement.outerHTML`),
      options: await evalJson(opt, `async () => document.documentElement.outerHTML`) };
    const store = await evalJson(opt, `async () => {
      const local = await browser.storage.local.get();
      const sess = await browser.storage.session.get(); // test harness only
      let exportable = "unknown";
      try { await crypto.subtle.exportKey("raw", sess.session.key); exportable = "EXPORTED"; }
      catch (e) { exportable = e.name; }
      return { local: JSON.stringify(local), session: JSON.stringify(sess),
        keyType: Object.prototype.toString.call(sess.session?.key), extractable: sess.session?.key?.extractable,
        exportable, sessionKeys: Object.keys(sess) }; }`);
    const found = {
      responses: leaks(JSON.stringify(resp)), popupDom: leaks(dom.popup), optionsDom: leaks(dom.options),
      storageLocal: leaks(store.local), storageSession: leaks(store.session) };
    const pass = Object.values(found).every((a) => a.length === 0) && resp.codes.ok && resp.list.ok &&
      resp.preview.ok && store.keyType === "[object CryptoKey]" && store.extractable === false &&
      store.exportable === "InvalidAccessError" && !resp.list.result.accounts.some((a) => "secret" in a);
    record("B6-2", "no secrets in responses, DOM or storage; key non-extractable", pass,
      { leaksFound: found, keyType: store.keyType, extractable: store.extractable, exportKey: store.exportable,
        sessionKeys: store.sessionKeys, previewCounts: resp.preview.result?.counts });
  }

  // B4-2: feedback of account editing where the user acts, without scrolling
  {
    await resetVault(40);
    await open(opt, "options/options.html");
    await waitFor(opt, "document.querySelectorAll('#accounts tbody tr').length === 40");
    // note(): the rendered height, because ESR 140 and 153 report content as "attr(data-note)".
    const lib = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (id) => document.getElementById(id), form = $("accountForm"), f = form.elements;
      const rows = () => [...document.querySelectorAll("#accounts tbody tr")], act = (r, i) => r.querySelectorAll("button")[i];
      const seen = (el) => { const b = el.getBoundingClientRect(); return b.height > 0 && b.top >= 0 && b.bottom <= innerHeight + 1; };
      const until = async (c) => { for (let i = 0; i < 100; i++) { if (c()) return true; await sleep(50); } return false; };
      const note = (id) => { const td = rows().find((r) => r.dataset.id === id)?.querySelector("td.name"); return td?.dataset.note && parseFloat(getComputedStyle(td, "::after").height) > 0 ? td.dataset.note : ""; };`;
    const field = await evalJson(opt, `async () => { ${lib}
      act(rows()[1], 3).click(); f.name.value = "   "; form.requestSubmit();
      const name = await until(() => $("accountForm-name-error")) && [document.activeElement === f.name, seen($("accountForm-name-error")), f.name.getAttribute("aria-describedby")];
      f.name.value = "Kept"; f.period.value = "5"; form.querySelector("details").open = false; form.requestSubmit();
      const period = await until(() => $("accountForm-period-error")) && [document.activeElement === f.period, seen($("accountForm-period-error")), f.name.value, $("accountForm-name-error") === null];
      return { name, period, below: $("accountStatus").textContent }; }`);
    record("B4-2", "a refused name or interval is reported at its field, focused and in view (also in the closed group); the other input stays",
      JSON.stringify(field) === JSON.stringify({ name: [true, true, "accountForm-name-error"], period: [true, true, "Kept", true], below: "" }), field);
    const saved = await evalJson(opt, `async () => { ${lib}
      const id = rows()[1].dataset.id; f.name.value = "Renamed here"; f.period.value = "30"; form.requestSubmit();
      const done = await until(() => note(id));
      const row = rows()[1];
      return { done, focus: document.activeElement === act(row, 3), row: seen(row), live: $("listStatus").textContent === note(id), hidden: $("listStatus").className, closed: !$("formTitle").dataset.mode }; }`);
    record("B4-3", "after saving an edit: the result stands in the entry's row in view, the focus is on its Edit button, the status region announces it",
      saved.done && saved.focus && saved.row && saved.live && saved.hidden.includes("sr-only") && saved.closed, saved);
    const moved = await evalJson(opt, `async () => { ${lib}
      const out = {}, id = rows()[20].dataset.id, row = () => rows().find((r) => r.dataset.id === id);
      row().scrollIntoView({ block: "center" }); await sleep(100);
      const y = scrollY; act(row(), 2).focus({ preventScroll: true }); act(row(), 2).click();
      out.moved = await until(() => rows()[21].dataset.id === id && note(id)); out.focus = document.activeElement === act(row(), 2); out.jump = scrollY - y;
      act(row(), 0).focus({ preventScroll: true }); act(row(), 0).click(); // to the top as a favorite: followed
      out.star = await until(() => rows()[0].dataset.id === id && note(id) && document.activeElement === act(row(), 0)) && seen(row());
      const gone = rows()[20].dataset.id; rows()[20].scrollIntoView({ block: "center" }); await sleep(100);
      const y2 = scrollY; window.confirm = () => true; act(rows()[20], 4).focus({ preventScroll: true }); act(rows()[20], 4).click();
      out.deleted = await until(() => !rows().some((r) => r.dataset.id === gone) && $("listStatus").textContent);
      out.status = seen($("listStatus")) && !$("listStatus").classList.contains("sr-only"); out.next = document.activeElement === act(rows()[20], 4); out.jump2 = scrollY - y2;
      return out; }`);
    record("B4-4", "move, favorite and delete in a long list: the result is in view, the focus stays at the entry (or its neighbour), nothing jumps",
      moved.moved && moved.focus && moved.jump === 0 && moved.star && moved.deleted && moved.status && moved.next && moved.jump2 === 0, moved);
    const other = await evalJson(opt, `async () => { ${lib}
      $("tab-appearance").click(); scrollTo(0, 0); const r = [...$("settingsForm").elements.theme].find((x) => !x.checked); r.click();
      const ok = await until(() => $("appearanceStatus").textContent), out = { ok, seen: seen($("appearanceStatus")), y: scrollY };
      $("settingsForm").elements.theme[0].click(); await sleep(200); return out; }`);
    record("B4-5", "settings: the confirmation is in view without scrolling", other.ok && other.seen && other.y === 0, other);
  }

  // B4: account management through the options UI
  {
    await resetVault(3);
    await open(opt, "options/options.html");
    await waitFor(opt, "document.querySelectorAll('#accounts tbody tr').length === 3");
    const names = () => evalJson(opt, `async () => [...document.querySelectorAll("#accounts td.name")].map((t) => t.textContent)`);
    const before = await names();
    // A refused key: message at the field, entry kept and masked; the eye shows it for correcting.
    const badKey = await evalJson(opt, `async () => { const form = document.getElementById("accountForm"), f = form.elements, eye = f.secret.nextElementSibling;
      const label = eye.getAttribute("aria-label");
      form.requestSubmit();
      const empty = [...form.querySelectorAll(".field-error")].map((p) => p.id);
      f.name.value = "UI Added"; f.secret.value = "NOT-BASE32-0189"; eye.click();
      const shown = f.secret.type, hide = eye.getAttribute("aria-label");
      form.requestSubmit(); await new Promise((r) => setTimeout(r, 300));
      return { empty, shown, labels: label !== hide && !!label && !!hide, type: f.secret.type, value: f.secret.value, name: f.name.value, focus: document.activeElement === f.secret,
        error: form.querySelector(".field-error")?.id, text: form.querySelector(".field-error")?.textContent, rows: document.querySelectorAll("#accounts tbody tr").length }; }`);
    record("B4-0", "manual entry: empty and invalid key reported at the field; the refused key stays, masked, with a working eye button",
      badKey.empty.join() === "accountForm-name-error,accountForm-secret-error" && badKey.shown === "text" && badKey.labels && badKey.type === "password" && badKey.value === "NOT-BASE32-0189" &&
      badKey.name === "UI Added" && badKey.focus && badKey.error === "accountForm-secret-error" && badKey.text.length > 10 && badKey.rows === 3, badKey);
    await evalJson(opt, `async () => { const f = document.getElementById("accountForm").elements;
      f.name.value = "UI Added"; f.secret.value = "${syntheticAccounts(99)[98].secret.toLowerCase()}"; f.url.value = "ui.example";
      document.getElementById("accountForm").requestSubmit(); }`);
    const added = await waitFor(opt, "document.querySelectorAll('#accounts tbody tr').length === 4");
    // refresh() renders the rows and then awaits showPrevious(); the form is cleared after that,
    // so wait for it (CI run 46531039436 read the field in that gap). Still a FAIL if it stays set.
    const secretCleared = await waitFor(opt, `document.getElementById("accountForm").elements.secret.value === ""`);
    await evalJson(opt, `async () => { document.querySelectorAll("#accounts td.actions")[0].children[3].click(); // 1.2 U1: star, ↑, ↓, edit, delete
      const f = document.getElementById("accountForm").elements; f.name.value = "UI Renamed";
      document.getElementById("accountForm").requestSubmit(); }`);
    const renamed = await waitFor(opt, `document.querySelector("#accounts td.name").textContent === "UI Renamed"`);
    await evalJson(opt, `async () => document.querySelectorAll("#accounts td.actions")[0].children[2].click()`);
    const moved = await waitFor(opt, `document.querySelectorAll("#accounts td.name")[1].textContent === "UI Renamed"`);
    await evalJson(opt, `async () => { window.confirm = () => true; // test harness: auto-confirm
      document.querySelectorAll("#accounts td.actions")[3].children[4].click(); }`);
    const deleted = await waitFor(opt, "document.querySelectorAll('#accounts tbody tr').length === 3");
    const after = await names();
    const stale = await msg(opt, "deleteAccount", { id: "fixture-1", revision: 1 });
    record("B4-1", "create, edit, reorder, delete via options UI; stale revision rejected",
      added && secretCleared && renamed && moved && deleted && stale.error === "conflict",
      { before, after, added, secretFieldClearedAfterSave: secretCleared, renamed, moved, deleted, staleWrite: stale });
  }

  // B5: legacy import preview via a real file upload; nothing persisted
  {
    const revBefore = (await msg(opt, "listAccounts")).result.revision;
    const localBefore = await evalJson(opt, `async () => JSON.stringify(await browser.storage.local.get())`);
    // BiDi input.setFiles is refused for privileged (moz-extension) contexts in Firefox 160,
    // so the fixture is attached as a File via DataTransfer; the page code path is the same.
    await evalJson(opt, `async () => { const input = document.getElementById("importFile");
      const dt = new DataTransfer(); dt.items.add(new File([${JSON.stringify(LEGACY_TEXT)}], "totp.json",
        { type: "application/json" }));
      input.files = dt.files; input.dispatchEvent(new Event("change")); }`);
    const shown = await waitFor(opt, "!document.getElementById('preview').hidden");
    const p = await evalJson(opt, `async () => ({
      statuses: [...document.querySelectorAll("#preview tbody tr")].map((r) => r.dataset.status),
      summary: document.getElementById("importSummary").textContent,
      applyDisabled: document.getElementById("importApply").disabled,
      html: document.getElementById("preview").outerHTML })`);
    const revAfter = (await msg(opt, "listAccounts")).result.revision;
    const localAfter = await evalJson(opt, `async () => JSON.stringify(await browser.storage.local.get())`);
    const expected = ["new", "new", "new", "duplicate", "name-conflict", "new", "invalid", "invalid", "invalid", "invalid", "needs-name"];
    const malformed = await msg(opt, "importPreview", { text: "{not json" });
    record("B5-1", "legacy preview via file upload; the preview persists nothing; apply offered (C5); malformed rejected",
      shown && JSON.stringify(p.statuses) === JSON.stringify(expected) && !p.applyDisabled &&
      revAfter === revBefore && localAfter === localBefore && leaks(p.html).length === 0 && malformed.error === "malformed",
      { statuses: p.statuses, summary: p.summary, applyDisabled: p.applyDisabled, revisionUnchanged: revAfter === revBefore,
        storageLocalUnchanged: localAfter === localBefore, malformed });
  }

  if (HEADLESS) {
    for (const [id, name] of [["B3-real-1", "real toolbar popup size and rows"], ["B3-real-2", "active-site highlight via toolbar click"],
      ["B3-real-3", "real popup scrolling"], ["B3-real-4", "real popup click-to-copy"], ["B8-real", "real popup hover"]]) {
      notTested(id, name, "headless run: no toolbar popup panel");
    }
  } else
  // B3: the REAL toolbar popup, opened by a native click on the toolbar button (grants
  // activeTab like a user click). The popup DOM is read via extension.getViews() from the
  // options page; panel geometry and the clipboard are read in the browser chrome.
  {
    const srv = createServer((q, s) => { s.setHeader("content-type", "text/html"); s.end("<title>local</title>local test page"); });
    await new Promise((r) => srv.listen(0, "127.0.0.1", r));
    try {
      await resetVault(24);
      const { result: { revision } } = await msg(opt, "listAccounts");
      await msg(opt, "addAccount", { revision, account: { name: "Local Test Site", secret: syntheticSecret(500), url: "localhost" } });
      const site = (await call("browsingContext.create", { type: "tab" })).context;
      await call("browsingContext.navigate", { context: site, url: `http://localhost:${srv.address().port}/`, wait: "complete" });
      await call("browsingContext.activate", { context: site });
      const chrome = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
      // --os-input: real Windows mouse input via os-input.ps1 at CSS coordinates of the
      // browser chrome viewport; refused unless the target window belongs to this Firefox.
      const ffPid = await evalJson(chrome, `async () => ${SVC}.appinfo.processID`);
      const scr = await evalJson(chrome, `async () => ({ sx: window.mozInnerScreenX, sy: window.mozInnerScreenY, dpr: window.devicePixelRatio })`);
      const osInput = OS_INPUT ? await startOsInput(join(root, "test/browser/os-input.ps1"), ffPid) : null;
      const osAt = async (action, x = 0, y = 0, delta = 0) => {
        const out = await osInput.send([action, Math.round((scr.sx + x) * scr.dpr), Math.round((scr.sy + y) * scr.dpr), delta].join(" "));
        if (out !== "OK") console.log(`os-input ${action}: ${out}`);
        return out;
      };
      const btn = await evalJson(chrome, `async () => { const r = document.getElementById(
        "_f587432b-b553-483e-b08d-4feac6378113_-BAP").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }`);
      let toolbarInput = "bidi";
      if (OS_INPUT) {
        // Real user flow: foreground the test Firefox, then a real click on the toolbar button.
        toolbarInput = [await osAt("focus"), await osAt("toolbar", btn.x + btn.w / 2, btn.y + btn.h / 2)].join(",");
      } else {
        // Native BiDi pointer input in the browser chrome on our toolbar button.
        await call("input.performActions", { context: chrome, actions: [{ type: "pointer", id: "m",
          parameters: { pointerType: "mouse" }, actions: [
            { type: "pointerMove", x: Math.round(btn.x + btn.w / 2), y: Math.round(btn.y + btn.h / 2) },
            { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] });
      }
      const opened = await waitFor(opt, `browser.extension.getViews({ type: "popup" })[0]?.document.body.dataset.rendered === "25"`, 5000) &&
        await waitFor(chrome, `[...document.querySelectorAll("browser")].find((x) => x.currentURI?.spec?.endsWith("/popup/popup.html"))
          ?.closest("panel")?.state === "open"`, 5000); // wait for the open animation to finish
      const panel = await evalJson(chrome, `async () => { const b = [...document.querySelectorAll("browser")]
        .find((x) => x.currentURI?.spec?.endsWith("/popup/popup.html")); const r = b.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, panelState: b.closest("panel")?.state }; }`);
      const pv = (body) => evalJson(opt, `async () => { const w = browser.extension.getViews({ type: "popup" })[0];
        const d = w.document; ${body} }`);
      const geo = await pv(`const list = d.getElementById("list"), rows = [...d.querySelectorAll("#list .row")];
        return { inner: [w.innerWidth, w.innerHeight], rows: rows.length,
          rowHeights: [...new Set(rows.map((r) => r.getBoundingClientRect().height))],
          current: [...d.querySelectorAll("#list li.current .name")].map((n) => n.textContent),
          scrollable: list.scrollHeight > list.clientHeight };`);
      record("B3-real-1", "real toolbar popup: 25 accounts, 25 px rows, within Firefox max 800×600",
        opened && geo.rows === 25 && geo.rowHeights.length === 1 && geo.rowHeights[0] === 25 &&
        geo.inner[0] >= 270 && geo.inner[0] <= 360 && geo.inner[1] <= 600 && panel.panelState === "open" && // 1.2 U2 width range
        panel.w === geo.inner[0] && panel.h === geo.inner[1] && geo.scrollable, { geo, panel, toolbarInput });
      record("B3-real-2", "active-site highlight after a real toolbar click (activeTab)",
        JSON.stringify(geo.current) === JSON.stringify(["Local Test Site"]), { highlighted: geo.current });


      // Scroll to the end inside the real popup geometry. BiDi pointer/wheel input does not
      // reach the popup panel (separate native widget), so the list is scrolled via scrollTop;
      // real wheel/touchpad scrolling is a manual check.
      await pv(`const list = d.getElementById("list"); list.scrollTop = list.scrollHeight;
        await new Promise((r) => w.requestAnimationFrame(r)); return true;`);
      const sc = await pv(`const list = d.getElementById("list"), rows = [...d.querySelectorAll("#list .row")];
        const lr = list.getBoundingClientRect(), last = rows.at(-1).getBoundingClientRect(), f = d.querySelector("footer").getBoundingClientRect();
        return { scrollTop: list.scrollTop, maxScroll: list.scrollHeight - list.clientHeight,
          lastRowVisible: last.top >= lr.top - 0.5 && last.bottom <= lr.bottom + 0.5,
          footerVisible: f.top >= lr.bottom - 1 && f.bottom <= w.innerHeight + 0.5,
          lastName: rows.at(-1).querySelector(".name").textContent };`);
      record("B3-real-3", "real popup: list scrolls to the last account; footer stays visible",
        sc.scrollTop > 0 && Math.abs(sc.scrollTop - sc.maxScroll) <= 1 && sc.lastRowVisible && sc.footerVisible, sc);

      const readClipboard = () => evalJson(chrome, `async () => {
        const t = Cc["@mozilla.org/widget/transferable;1"].createInstance(Ci.nsITransferable);
        t.init(null); t.addDataFlavor("text/plain");
        ${SVC}.clipboard.getData(t, ${SVC}.clipboard.kGlobalClipboard, null);
        const o = {}; t.getTransferData("text/plain", o); return o.value.QueryInterface(Ci.nsISupportsString).data; }`);
      const setClipboard = (text) => evalJson(chrome, `async () => Cc["@mozilla.org/widget/clipboardhelper;1"]
        .getService(Ci.nsIClipboardHelper).copyString(${JSON.stringify(text)})`);

      // A script-generated click has no user activation: Firefox must refuse the copy and
      // the row must show the error indicator instead of the check mark.
      await setClipboard("cta-sentinel");
      await pv(`[...d.querySelectorAll("#list .row")].at(-1).click(); return true;`);
      await sleep(300);
      const synth = await pv(`return [...d.querySelectorAll("#list .row")].at(-1).dataset.copied ?? null;`);
      record("B3-real-4a", "real popup: script click without user activation is refused (error indicator)",
        synth === "error" && (await readClipboard()) === "cta-sentinel", { indicator: synth });
      await sleep(1100); // busy/feedback window

      if (OS_INPUT) {
        // Real Windows mouse input at popup coordinates (os-input.ps1 only acts on this
        // Firefox's popup panel window).
        const os = (action, x, y, delta = 0) => osAt(action, panel.x + x, panel.y + y, delta); // async
        // Test harness: count clipboard writes made by the popup.
        await pv(`d.getElementById("list").scrollTop = 0;
          w.__copies = 0; const orig = w.navigator.clipboard.writeText.bind(w.navigator.clipboard);
          w.navigator.clipboard.writeText = (s) => { w.__copies++; return orig(s); }; return true;`);
        const part = (rowIndex, which) => pv(`const row = [...d.querySelectorAll("#list .row")].at(${rowIndex});
          const r = row.getBoundingClientRect(), el = ${JSON.stringify(which)} === "free" ? null : row.querySelector("." + ${JSON.stringify(which)});
          const e = el ? el.getBoundingClientRect() : { x: r.x + 2, width: 6 };
          return { x: e.x + e.width / 2, y: r.y + r.height / 2, code: row.querySelector(".code").textContent };`);
        const clickParts = async (rowIndex) => {
          const out = [];
          for (const which of ["name", "code", "free", "icon"]) {
            while (Date.now() % 30_000 > 26_000) await sleep(250); // avoid a code change mid-check
            await setClipboard("cta-sentinel");
            const before = await pv(`return w.__copies;`);
            const tgt = await part(rowIndex, which);
            const input = await os("click", tgt.x, tgt.y);
            await sleep(400);
            const st = await pv(`const row = [...d.querySelectorAll("#list .row")].at(${rowIndex});
              return { copied: row.dataset.copied ?? null, check: !!row.querySelector(".icon path[d^='M2.5 8.5']"), copies: w.__copies };`);
            const clip = await readClipboard();
            out.push({ which, input, indicator: st.copied, checkIcon: st.check, writes: st.copies - before,
              clipboardMatchesRow: clip === tgt.code });
            await sleep(1100);
          }
          return out;
        };
        // B8 in the real popup: real pointer hover over a normal row and (after scrolling)
        // over the current-site row; background must be the hover / current-hover token.
        const hoverRow = async (rowIndex) => {
          const tgt = await part(rowIndex, "name");
          // Two real moves (like a user approaching the row): Firefox updates :hover on mouse-move events.
          await os("hover", tgt.x - 4, tgt.y);
          const input = await os("hover", tgt.x, tgt.y);
          await sleep(200);
          return { input, ...(await pv(`const row = [...d.querySelectorAll("#list .row")].at(${rowIndex}), root = d.documentElement.style;
            const hex = (rgb) => "#" + rgb.match(/\\d+/g).slice(0, 3).map((v) => Number(v).toString(16).padStart(2, "0")).join("");
            return { hover: row.matches(":hover"), current: !!row.closest("li.current"), bg: hex(w.getComputedStyle(row).backgroundColor),
              hoverToken: root.getPropertyValue("--hover"), currentHoverToken: root.getPropertyValue("--current-hover") };`)) };
        };
        const h0 = await hoverRow(0);
        await pv(`const l = d.getElementById("list"); l.scrollTop = l.scrollHeight; return true;`);
        await sleep(150);
        const hLast = await hoverRow(-1);
        await pv(`d.getElementById("list").scrollTop = 0; return true;`);
        record("B8-real", "real popup: real pointer hover highlights rows, incl. the scrolled-in current-site row",
          h0.input === "OK" && h0.hover && !h0.current && h0.bg === h0.hoverToken &&
          hLast.input === "OK" && hLast.hover && hLast.current && hLast.bg === hLast.currentHoverToken,
          { normalRow: h0, currentSiteRow: hLast });

        const firstRow = await clickParts(0);

        // Real mouse wheel over the list down to the end
        const wheelInput = await os("wheel", panel.w / 2, 200, -120 * 15);
        await sleep(800);
        const wheel = await pv(`const list = d.getElementById("list"), rows = [...d.querySelectorAll("#list .row")];
          const lr = list.getBoundingClientRect(), last = rows.at(-1).getBoundingClientRect(), f = d.querySelector("footer").getBoundingClientRect();
          return { scrollTop: list.scrollTop, maxScroll: list.scrollHeight - list.clientHeight,
            lastRowVisible: last.top >= lr.top - 0.5 && last.bottom <= lr.bottom + 0.5, footerVisible: f.top >= lr.bottom - 1 && f.bottom <= w.innerHeight + 0.5 };`);
        record("B3-real-6", "real popup: real mouse wheel scrolls to the last account; footer visible",
          wheelInput === "OK" && wheel.scrollTop > 0 && Math.abs(wheel.scrollTop - wheel.maxScroll) <= 1 &&
          wheel.lastRowVisible && wheel.footerVisible, { input: wheelInput, ...wheel });
        const lastRow = await clickParts(-1);
        const good = (r) => r.input === "OK" && r.indicator === "ok" && r.checkIcon && r.writes === 1 && r.clipboardMatchesRow;
        record("B3-real-4", "real popup: real mouse click copies the code (first and scrolled-in row)",
          good(firstRow[1]) && good(lastRow[1]), { firstRow: firstRow[1], lastRow: lastRow[1] });
        record("B3-real-5", "real popup: click on name, code, free space and icon copies the same code once, with check mark",
          [...firstRow, ...lastRow].every(good), { firstRow, lastRow });

        // Double-click on the copy icon: exactly one write
        while (Date.now() % 30_000 > 26_000) await sleep(250);
        const before = await pv(`return w.__copies;`);
        const icon = await part(-1, "icon");
        const dbl = [await os("click", icon.x, icon.y), await os("click", icon.x, icon.y)];
        await sleep(400);
        const writes = (await pv(`return w.__copies;`)) - before;
        record("B3-real-7", "real popup: double-click on the copy icon writes the clipboard once", dbl.every((x) => x === "OK") && writes === 1,
          { inputs: dbl, writes });
      } else {
        results.push({ id: "B3-real-4", name: "real popup click-to-copy with a real mouse click", verdict: "MANUAL",
          details: { note: "run with --os-input on Windows to automate with real mouse input" } });
        console.log("MANUAL  B3-real-4  real popup click-to-copy (run with --os-input)");
      }
      await call("browsingContext.close", { context: site });
      osInput?.close();
    } finally {
      srv.close();
    }
  }

  // B6: lock wipes session; popup falls back to the locked view
  {
    await resetVault(25);
    await msg(opt, "lock");
    const codes = await msg(opt, "getCodes");
    const sess = await evalJson(opt, `async () => Object.keys(await browser.storage.session.get())`);
    await open(pop, "popup/popup.html");
    const lockedView = await waitFor(pop, "document.body.dataset.state === 'locked'");
    record("B6-3", "lock wipes key and vault; popup shows locked view", codes.error === "locked" &&
      !sess.includes("session") && !sess.includes("vault") && lockedView, { getCodes: codes, sessionKeys: sess, lockedView });
  }

  // B6: event page suspension/restart keeps the session usable
  {
    await resetVault(25);
    const a = await msg(opt, "status");
    const c1 = await msg(opt, "getCodes");
    await call("browsingContext.navigate", { context: pop, url: "about:blank", wait: "complete" });
    await sleep(IDLE_MS * 3);
    const b = await msg(opt, "status");
    const c2 = await msg(opt, "getCodes");
    const restarted = a.result.startedAt !== b.result.startedAt;
    record("B6-4", "works after event page suspension and restart", restarted && c2.ok &&
      c2.result.revision === c1.result.revision && c2.result.codes.length === 25,
      { startedAtBefore: a.result.startedAt, startedAtAfter: b.result.startedAt, restarted, revision: c2.result?.revision });
  }

  // B6: auto-lock via alarm while idle (1 minute setting)
  {
    await evalJson(opt, `async () => browser.storage.local.set({ settings: { autoLockMinutes: 1 } })`);
    await resetVault(3);
    const before = await msg(opt, "status");
    const t0 = Date.now();
    await sleep(61_000);
    // Fail-closed right after the deadline, independent of the alarm (status does not wipe).
    const atDeadline = await msg(opt, "status");
    // Alarm cleanup: polled without touching the extension. Firefox may wake an idle event
    // page late (seen on ESR 153), so the delay is measured, bounded at 120 s.
    let wipedAfterMs = null;
    while (Date.now() - t0 < 120_000) {
      const keys = await evalJson(opt, `async () => Object.keys(await browser.storage.session.get())`);
      if (!keys.includes("session")) { wipedAfterMs = Date.now() - t0; break; }
      await sleep(5_000);
    }
    await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
    record("B6-5", "auto-lock after 1 min: locked at the deadline; alarm wipes the idle session", before.result.unlocked &&
      !atDeadline.result.unlocked && wipedAfterMs !== null,
    { before: before.result, atDeadline: atDeadline.result, alarmWipedAfterSeconds: wipedAfterMs && Math.round(wipedAfterMs / 1000) });
  }
  // ===== C2: master-password workflows on real storage.local / storage.session =====
  const localSnap = () => evalJson(opt, `async () => JSON.stringify(await browser.storage.local.get())`);
  const fill = (ctx, formId, values) => evalJson(ctx, `async () => { const f = document.getElementById(${JSON.stringify(formId)});
    for (const [k, v] of Object.entries(${JSON.stringify(values)})) { const el = f.elements[k]; if (el.type === "checkbox") el.checked = v; else el.value = v; }
    f.requestSubmit(); return true; }`);
  const accountCount = async () => (await msg(opt, "listAccounts")).result?.accounts.length;
  const sessionKeys = () => evalJson(opt, `async () => Object.keys(await browser.storage.session.get())`);
  const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  let current = PW;

  // E-UX-01 (#86): the background cannot be reached during the page's first refresh() (runtime.
  // sendMessage rejects as with an unreachable background). The page must never stay empty:
  // - transient (3 failures: the first listAccounts and both retries of call()): it shows a hint,
  //   retries on its own and recovers (setup form, hint cleared);
  // - persistent: after a bounded number of attempts it shows a load error with "Try again"; that
  //   button recovers once the background answers again.
  // The failure is injected by replacing runtime.sendMessage right after the navigation starts
  // (init() reaches refresh() only after several awaits). Without the injection landing in time
  // the check is NOT_TESTED, never a pass.
  {
    const injectInto = async (limit, hash = "", dropFlag = false) => {
      // From options.html, options.html#scan=… would only change the fragment and keep the old page.
      if (hash) await call("browsingContext.navigate", { context: opt, url: "about:blank", wait: "complete" });
      await call("browsingContext.navigate", { context: opt, url: BASE + "options/options.html" + hash, wait: "none" });
      let injected = null;
      for (let i = 0; i < 400 && !injected; i++) {
        const r = await call("script.evaluate", { target: { context: opt }, awaitPromise: false, expression: `(() => {
          const m = document.getElementById("message");
          if (!location.href.startsWith("moz-extension:") || !window.browser?.runtime || !m) return null;
          if (window.__inj) return "already";
          const orig = browser.runtime.sendMessage.bind(browser.runtime);
          window.__inj = { failed: 0, limit: ${limit}, messages: [], early: !document.body.dataset.state, served: 0, scanTake: 0 };
          if (${dropFlag}) sessionStorage.setItem("cta-replace-dropped-by-language", "1"); // as a #155 language-change reload leaves it
          new MutationObserver(() => window.__inj.messages.push(m.textContent)).observe(m, { childList: true, characterData: true, subtree: true });
          browser.runtime.sendMessage = (msg) => {
            if (msg?.cmd === "scanTake") window.__inj.scanTake++;
            if (msg?.cmd !== "listAccounts") return orig(msg);
            if (window.__inj.failed < window.__inj.limit) { window.__inj.failed++; return Promise.reject(new Error("Could not establish connection. Receiving end does not exist.")); }
            window.__inj.served++;
            return orig(msg);
          };
          return document.readyState; })()` }).catch(() => null);
        injected = r?.result?.value ?? null;
      }
    };
    const pageState = () => evalJson(opt, `async () => ({ failed: window.__inj?.failed, early: window.__inj?.early, messages: window.__inj?.messages ?? [],
      served: window.__inj?.served, scanTake: window.__inj?.scanTake, dropFlag: sessionStorage.getItem("cta-replace-dropped-by-language"),
      state: document.body.dataset.state ?? null, locked: document.body.dataset.locked ?? null, setupShown: !document.getElementById("setupForm").hidden,
      message: document.getElementById("message").textContent, retryShown: !document.getElementById("loadRetry").hidden })`).catch(() => null);
    const [hint, failedText, dropNotice] = await evalJson(opt, `async () => ["loadRetrying", "loadFailed", "replaceDroppedLanguage"].map((k) => browser.i18n.getMessage(k))`);
    await wipeVault();
    // transient
    await injectInto(3);
    const recovered = await waitFor(opt, "document.body.dataset.locked === 'setup'", 15000);
    const t1 = await pageState();
    if (!(t1?.early && t1.failed === 3)) notTested("E-UX-01-init", "first refresh() fails briefly (background unreachable): hint, automatic retry, recovery", `injection did not land in time (${JSON.stringify(t1)})`);
    else record("E-UX-01-init", "first refresh() fails briefly (background unreachable): the page shows a hint, retries on its own and recovers (setup form shown, hint cleared, no retry button)",
      recovered && t1.setupShown && !!hint && t1.messages.includes(hint) && t1.message === "" && !t1.retryShown, { ...t1, recovered, hint });
    // persistent
    await injectInto(1000);
    const gaveUp = await waitFor(opt, `!document.getElementById("loadRetry").hidden`, 30000);
    const p1 = await pageState();
    await sleep(3000);
    const p2 = await pageState(); // no further automatic attempts after giving up
    await evalJson(opt, `async () => { window.__inj.limit = 0; document.getElementById("loadRetry").click(); return true; }`).catch(() => null);
    const manual = await waitFor(opt, "document.body.dataset.locked === 'setup'", 15000);
    const p3 = await pageState();
    if (!(p1?.early)) notTested("E-UX-01-load-error", "first refresh() keeps failing: bounded retries, load error, manual retry", `injection did not land in time (${JSON.stringify(p1)})`);
    else record("E-UX-01-load-error", "first refresh() keeps failing: automatic retries stop after a bounded number of attempts; a load error with \"Try again\" is shown (no setup form, no account table); \"Try again\" recovers once the background answers",
      gaveUp && p1.message === failedText && p1.retryShown && !p1.setupShown && p1.state === null && p1.failed === 12 && p2.failed === p1.failed &&
      manual && p3.setupShown && !p3.retryShown && p3.message === "",
      { attemptsBeforeError: p1.failed, afterWait: p2.failed, error: p1.message, retryShown: p1.retryShown, manual, after: { setupShown: p3.setupShown, retryShown: p3.retryShown, message: p3.message } });
    // Startup retries, "Try again" and a return to the page (visibilitychange) share one load: a
    // return during the automatic retries adds no attempts; after the load error, two returns and two
    // clicks at once start one listAccounts; the pending QR scan (#scan=held) resumes exactly once and
    // the #155 language-change notice survives the recovery.
    await injectInto(1000, "#scan=held", true);
    const retrying = await waitFor(opt, `document.getElementById("message").textContent === ${JSON.stringify(hint)}`, 10000);
    await evalJson(opt, `async () => { document.dispatchEvent(new Event("visibilitychange")); return true; }`).catch(() => null);
    const gaveUp2 = await waitFor(opt, `!document.getElementById("loadRetry").hidden`, 30000);
    const r1 = await pageState();
    await evalJson(opt, `async () => { window.__inj.limit = 0;
      document.dispatchEvent(new Event("visibilitychange")); document.dispatchEvent(new Event("visibilitychange"));
      document.getElementById("loadRetry").click(); document.getElementById("loadRetry").click(); return true; }`).catch(() => null);
    const resumed = await waitFor(opt, "document.body.dataset.locked === 'setup'", 15000);
    await sleep(2000);
    const r2 = await pageState();
    if (!(r1?.early && retrying)) notTested("E-UX-01-resume", "startup retries, manual retry and page return do not race; pending scan resumes once; language notice kept", `injection did not land in time (${JSON.stringify(r1)})`);
    else record("E-UX-01-resume", "startup retries, \"Try again\" and a return to the page share one load: no extra attempts during the automatic retries, one listAccounts for two returns and two clicks, the pending QR scan resumes exactly once and the #155 language-change notice is shown after recovery",
      gaveUp2 && r1.failed === 12 && r1.scanTake === 0 && r1.dropFlag === "1" && resumed && r2.served === 1 && r2.scanTake === 1 &&
      !!dropNotice && r2.messages.includes(dropNotice) && r2.dropFlag === null && !r2.retryShown,
      { attemptsBeforeError: r1.failed, scanTakeBefore: r1.scanTake, listAccountsAfterRelease: r2.served, scanTake: r2.scanTake, noticeShown: r2.messages.includes(dropNotice), flagCleared: r2.dropFlag === null });
    await open(opt, "options/options.html");
  }

  // C2-1: initial setup through the options UI
  {
    await wipeVault();
    await open(opt, "options/options.html");
    const setupShown = await waitFor(opt, "document.body.dataset.locked === 'setup'");
    // CTA checks the form itself and shows the message at the field (#175); the service enforces the rules regardless.
    // Messages are compared with the extension's own strings (CI browsers run in English).
    const i18n = (key) => evalJson(opt, `async () => browser.i18n.getMessage(${JSON.stringify(key)})`);
    const msgShort = await i18n("reason_password_short"), msgMismatch = await i18n("reason_password_mismatch");
    await fill(opt, "setupForm", { password: "eleven chrs", confirm: "eleven chrs" });
    const fieldError = (name) => evalJson(opt, `async () => document.getElementById("setupForm-${name}-error")?.textContent ?? ""`);
    const shortBlocked = (await fieldError("password")).includes(msgShort);
    await fill(opt, "setupForm", { password: PW, confirm: PW + "!" });
    const mismatch = await fieldError("confirm");
    await passwordFormChecks({ ev: (src) => evalJson(opt, src), record, forms: ["setupForm"], password: PW });
    const noVault = !(await localSnap()).includes("cta-vault");
    // #152: Show/Hide toggles on the setup fields (script clicks; real keyboard and touch are manual checks).
    // The password field is left revealed so the submit below shows that it is masked and cleared again.
    const reveal = await evalJson(opt, `async () => {
      const f = document.getElementById("setupForm"), p = f.elements.password, c = f.elements.confirm;
      const [b1, b2] = f.querySelectorAll("button.reveal");
      let submits = 0; const count = (e) => { submits++; e.preventDefault(); e.stopImmediatePropagation(); };
      window.addEventListener("submit", count, true);
      const icon = (b) => [...b.querySelectorAll("svg")].filter((x) => getComputedStyle(x).display !== "none").map((x) => x.classList[0]).join();
      const snap = () => ({ p: p.type, c: c.type, b1: b1.getAttribute("aria-label"), b2: b2.getAttribute("aria-label"), i1: icon(b1), i2: icon(b2) });
      p.value = "synthetic pw 152"; c.value = "synthetic confirm 152"; p.setSelectionRange(3, 3);
      const start = snap(); b1.click(); const one = { ...snap(), caret: p.selectionStart };
      b2.click(); b1.click(); const two = snap(); b2.click(); const three = snap(); b1.click();
      window.removeEventListener("submit", count, true);
      return { show: browser.i18n.getMessage("showPassword"), hide: browser.i18n.getMessage("hidePassword"),
        native: [b1, b2].every((b) => b.localName === "button" && b.type === "button" && !b.hasAttribute("aria-pressed") && b.textContent.trim() === ""),
        clear: [p, c].every((i) => { const ir = i.getBoundingClientRect(), br = i.nextElementSibling.getBoundingClientRect();
          return br.left >= ir.right - parseFloat(getComputedStyle(i).paddingRight) - 0.5 && br.width >= 24 && br.height >= 24; }),
        labelled: [p, c].every((i) => document.getElementById(i.getAttribute("aria-labelledby"))?.closest("label") === i.closest("label")),
        start, one, two, three, submits, kept: p.value === "synthetic pw 152" && c.value === "synthetic confirm 152" };
    }`);
    const { show, hide } = reveal;
    const revealOk = reveal.native && reveal.clear && reveal.labelled && reveal.submits === 0 && reveal.kept && reveal.one.caret === 3 &&
      JSON.stringify(reveal.start) === JSON.stringify({ p: "password", c: "password", b1: show, b2: show, i1: "eye", i2: "eye" }) &&
      JSON.stringify({ ...reveal.one, caret: undefined }) === JSON.stringify({ p: "text", c: "password", b1: hide, b2: show, i1: "eye-off", i2: "eye", caret: undefined }) &&
      JSON.stringify(reveal.two) === JSON.stringify({ p: "password", c: "text", b1: show, b2: hide, i1: "eye", i2: "eye-off" }) &&
      JSON.stringify(reveal.three) === JSON.stringify({ p: "password", c: "password", b1: show, b2: show, i1: "eye", i2: "eye" });
    // Both fields revealed, the background answer to "setup" held back 1.5 s: the fields must be
    // masked while the request is still pending, not only after it returns.
    await evalJson(opt, `async () => {
      const f = document.getElementById("setupForm"), [b1, b2] = f.querySelectorAll("button.reveal");
      if (f.elements.password.type !== "text") b1.click();
      if (f.elements.confirm.type !== "text") b2.click();
      f.elements.password.value = ${JSON.stringify(PW)}; f.elements.confirm.value = ${JSON.stringify(PW)};
      const orig = browser.runtime.sendMessage.bind(browser.runtime);
      window.__delay = { revealedBefore: f.elements.password.type === "text" && f.elements.confirm.type === "text", sent: false, answered: false, restore: () => { browser.runtime.sendMessage = orig; } };
      browser.runtime.sendMessage = (m) => m?.cmd !== "setup" ? orig(m)
        : (window.__delay.sent = true, new Promise((r) => setTimeout(r, 1500)).then(() => orig(m)).finally(() => { window.__delay.answered = true; }));
      f.requestSubmit(); return true; }`);
    await sleep(400);
    const pendingMask = await evalJson(opt, `async () => { const f = document.getElementById("setupForm");
      return { revealedBefore: window.__delay.revealedBefore, sent: window.__delay.sent, answered: window.__delay.answered,
        types: [f.elements.password.type, f.elements.confirm.type],
        labels: [...f.querySelectorAll("button.reveal")].map((b) => b.getAttribute("aria-label")) }; }`);
    const maskedWhilePending = pendingMask.revealedBefore && pendingMask.sent && !pendingMask.answered &&
      pendingMask.types.every((x) => x === "password") && pendingMask.labels.every((x) => x === show);
    const unlocked = await waitFor(opt, "document.body.dataset.state === 'unlocked'", 15000);
    const cleared = await evalJson(opt, `async () => [...document.querySelectorAll("input[type=password]")].every((i) => i.value === "")`);
    const masked = await evalJson(opt, `async () => [...document.querySelectorAll(".reveal-field input")].every((i) => i.type === "password" && i.value === "") &&
      [...document.querySelectorAll("button.reveal:not(#accountForm *)")].every((b) => b.getAttribute("aria-label") === ${JSON.stringify(show)})`);
    record("C2-reveal", "#152: independent icon-only Show/Hide toggles on the setup fields: masked by default, native type=button without aria-pressed or visible text, open/crossed-out eye, name switches Show/Hide, icon outside the text area, text and caret kept, no submit; masked as soon as the form is submitted (background answer delayed) and cleared after setup",
      revealOk && maskedWhilePending && masked, { ...reveal, maskedWhilePending: pendingMask, maskedAfterSubmit: masked });
    await evalJson(opt, `async () => { window.__delay?.restore(); return true; }`).catch(() => null);
    const st = (await msg(opt, "status")).result;
    record("C2-1", "setup via UI: 12+ characters, confirmation required, vault created and unlocked, inputs cleared",
      setupShown && shortBlocked && mismatch.includes(msgMismatch) && noVault && unlocked && cleared && st.initialized && st.unlocked,
      { setupShown, shortBlocked, mismatch, noVaultAfterRejected: noVault, unlocked, inputsCleared: cleared });
  }

  // C2-2: popup unlock; wrong passwords never modify persistent storage
  {
    await resetVault(5);
    await msg(opt, "lock");
    await open(pop, "popup/popup.html");
    const unlockMode = await waitFor(pop, "document.body.dataset.locked === 'unlock'");
    const before = await localSnap();
    await evalJson(pop, `async () => { document.getElementById("password").value = "definitely the wrong password";
      document.getElementById("unlockForm").requestSubmit(); return true; }`);
    const msgFailed = await evalJson(pop, `async () => browser.i18n.getMessage("unlockFailed")`);
    const failShown = await waitFor(pop, `document.getElementById("lockedMsg").textContent === ${JSON.stringify(msgFailed)}`, 15000);
    const wrong = [], wrongMs = [];
    for (const p of [PW + " ", PW.toUpperCase(), "x".repeat(1025), ""]) {
      const t0 = Date.now(); wrong.push((await msg(opt, "unlock", { password: p })).ok); wrongMs.push(Date.now() - t0);
    }
    evidence.wrongPasswordMs = wrongMs; // full PBKDF2 per new guess (first two entries)
    const after = await localSnap();
    const sessAfterWrong = await sessionKeys();
    await evalJson(pop, `async () => { document.getElementById("password").value = ${JSON.stringify(PW)};
      document.getElementById("unlockForm").requestSubmit(); return true; }`);
    const rendered = await waitFor(pop, `document.body.dataset.rendered === "5"`, 15000);
    record("C2-2", "popup unlock: wrong passwords rejected, storage.local byte-identical, correct password shows codes",
      unlockMode && failShown && wrong.every((x) => x === false) && before === after && !sessAfterWrong.includes("session") && rendered,
      { unlockMode, failShown, wrongAttemptsRejected: wrong.every((x) => x === false), storageUnchanged: before === after, rendered });
  }

  // C2-3: unlock latency (600,000 iterations) and attacker-modified KDF headers
  {
    const times = [];
    for (let i = 0; i < 5; i++) {
      await msg(opt, "lock");
      const t0 = Date.now();
      const r = await msg(opt, "unlock", { password: PW });
      times.push(r.ok ? Date.now() - t0 : -1);
    }
    await msg(opt, "lock");
    const saved = await evalJson(opt, `async () => browser.storage.local.get()`);
    const forge = (iterations) => evalJson(opt, `async () => { const { vault } = await browser.storage.local.get("vault");
      vault.kdf.iterations = ${iterations}; await browser.storage.local.set({ vault }); await browser.storage.local.remove("vault_backup"); }`);
    await forge(10_000_000); // structurally valid, maximum permitted
    const forgedSnap = await localSnap();
    const tF = Date.now();
    const pending = msg(opt, "unlock", { password: PW });
    const pings = [];
    for (let i = 0; i < 6; i++) { const a = Date.now(); await evalJson(pop, `async () => document.title.length`); pings.push(Date.now() - a); await sleep(150); }
    const forged = await pending;
    const forgedMs = Date.now() - tF;
    const forgedUnchanged = (await localSnap()) === forgedSnap;
    await forge(1e12); // out of bounds: must be rejected before PBKDF2
    const tO = Date.now();
    const oversized = await msg(opt, "unlock", { password: PW });
    const oversizedMs = Date.now() - tO;
    await evalJson(opt, `async () => { await browser.storage.local.clear(); await browser.storage.local.set(${JSON.stringify(saved)}); }`);
    const restored = (await msg(opt, "unlock", { password: PW })).ok;
    evidence.unlockLatency = { iterations600kMs: times, medianMs: median(times), forged10MMs: forgedMs, oversizedRejectMs: oversizedMs, uiPingMaxMs: Math.max(...pings) };
    record("C2-3", "unlock latency measured; 10M-iteration header fails without freezing the UI; oversized rejected before PBKDF2",
      times.every((x) => x > 0) && forged.ok === false && forgedUnchanged && Math.max(...pings) < 500 && oversized.ok === false && oversizedMs < 300 && restored,
      { ...evidence.unlockLatency, forgedResult: forged.reason, oversizedResult: oversized.reason, storageUnchangedByForgedAttempt: forgedUnchanged });
  }

  // C2-4: password change via UI; immediate session invalidation; no rollback to the old generation
  {
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.state === 'unlocked'", 10000);
    await evalJson(opt, `async () => { window.__oldKey = (await browser.storage.session.get("session")).session.key; return true; }`);
    const n = await accountCount();
    await fill(opt, "changeForm", { current: PW, next: PW2, confirm: PW2 });
    const lockedAfter = await waitFor(opt, "document.body.dataset.locked === 'unlock'", 20000);
    const codes = await msg(opt, "getCodes");
    const oldKeyDead = await evalJson(opt, `async () => { const { openVault } = await import("../lib/vault.js");
      const { vault } = await browser.storage.local.get("vault"); try { await openVault(window.__oldKey, vault); return false; } catch { return true; } }`);
    const snap = await localSnap();
    const oldPw = await msg(opt, "unlock", { password: PW });
    const oldRestore = await msg(opt, "restore", { password: PW, confirmed: true });
    const untouched = (await localSnap()) === snap;
    const nfd = await msg(opt, "unlock", { password: PW2.normalize("NFD") });
    const gen = await evalJson(opt, `async () => { const s = (await browser.storage.session.get("session")).session;
      const { vault } = await browser.storage.local.get("vault"); return s.generation === vault.kdf.salt; }`);
    const nAfter = await accountCount();
    current = PW2;
    record("C2-4", "password change via UI locks at once; old key and old password dead; no rollback; new password (NFD) unlocks",
      lockedAfter && codes.ok === false && oldKeyDead && oldPw.ok === false && oldRestore.ok === false && untouched && nfd.ok && gen && nAfter === n,
      { lockedAfter, getCodesAfterChange: codes.error, oldKeyCannotDecrypt: oldKeyDead, oldPassword: oldPw.reason,
        oldPasswordRestore: oldRestore.reason, storageUnchanged: untouched, sessionGenerationMatchesVault: gen, accounts: [n, nAfter] });
  }

  // C2-5: explicit recovery from a valid same-generation backup through the UI
  {
    const n = await accountCount();
    const { result: { revision } } = await msg(opt, "listAccounts");
    await msg(opt, "addAccount", { revision, account: { name: "Newest", secret: syntheticSecret(600) } });
    await msg(opt, "lock");
    await evalJson(opt, `async () => { const { vault } = await browser.storage.local.get("vault");
      vault.ciphertext = (vault.ciphertext[0] === "A" ? "B" : "A") + vault.ciphertext.slice(1); await browser.storage.local.set({ vault }); }`);
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.locked === 'unlock'");
    const snap = await localSnap();
    await fill(opt, "unlockForm", { password: PW2 });
    const recoverShown = await waitFor(opt, "document.body.dataset.locked === 'recover'", 15000);
    const noConfirm = await msg(opt, "restore", { password: PW2 });
    const wrongPw = await msg(opt, "restore", { password: PW, confirmed: true });
    const untouched = (await localSnap()) === snap;
    await fill(opt, "recoveryForm", { password: PW2, confirmed: true });
    const unlocked = await waitFor(opt, "document.body.dataset.state === 'unlocked'", 15000);
    const nAfter = await accountCount();
    record("C2-5", "damaged vault: recovery offered without writing; confirmation and correct password required; previous revision restored",
      recoverShown && noConfirm.reason === "confirmation" && wrongPw.ok === false && untouched && unlocked && nAfter === n,
      { recoverShown, withoutConfirmation: noConfirm.reason, wrongPassword: wrongPw.reason, storageUnchangedBeforeConfirm: untouched, accounts: [n, nAfter] });
  }

  // C2-5b (issue #8): structurally destroyed vault header. Options page and popup show the
  // honest "damaged" message for the right and a wrong password, offer no restore, and
  // write nothing. The intact storage is put back afterwards.
  {
    await msg(opt, "lock");
    const saved = await localSnap();
    await evalJson(opt, `async () => { await browser.storage.local.set({ vault: { garbage: true } }); return true; }`);
    const snap = await localSnap();
    const damagedText = await evalJson(opt, `async () => browser.i18n.getMessage("vaultDamaged")`);
    const shortText = await evalJson(opt, `async () => browser.i18n.getMessage("vaultDamagedShort")`);
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.locked === 'unlock'");
    await fill(opt, "unlockForm", { password: PW2 });
    const optRight = await waitFor(opt, `document.getElementById("message").textContent === ${JSON.stringify(damagedText)}`, 15000);
    await evalJson(opt, `async () => { document.getElementById("message").textContent = ""; return true; }`);
    await fill(opt, "unlockForm", { password: PW });
    const optWrong = await waitFor(opt, `document.getElementById("message").textContent === ${JSON.stringify(damagedText)}`, 15000);
    const noRecoverForm = await evalJson(opt, `async () => document.body.dataset.locked === "unlock"`);
    await open(pop, "popup/popup.html");
    await waitFor(pop, "document.body.dataset.locked === 'unlock'");
    await evalJson(pop, `async () => { document.getElementById("password").value = ${JSON.stringify(PW2)};
      document.getElementById("unlockForm").requestSubmit(); return true; }`);
    const popShown = await waitFor(pop, `document.getElementById("lockedMsg").textContent === ${JSON.stringify(shortText)}`, 15000);
    const restoreRefused = (await msg(opt, "restore", { password: PW2, confirmed: true })).reason;
    const untouched = (await localSnap()) === snap;
    const sess = await sessionKeys();
    await evalJson(opt, `async () => { await browser.storage.local.clear(); await browser.storage.local.set(${saved}); return true; }`);
    const back = (await msg(opt, "unlock", { password: PW2 })).ok;
    record("C2-5b", "destroyed vault header (issue #8): options page and popup show the damaged message for the right and a wrong password; no restore offered or possible; nothing written",
      optRight && optWrong && noRecoverForm && popShown && restoreRefused === "restore" && untouched && !sess.includes("session") && back,
      { optionsRightPassword: optRight, optionsWrongPassword: optWrong, noRecoverForm, popup: popShown, restoreRefused, storageUnchanged: untouched, restoredAndUnlocked: back });
  }

  // C2-6: browser restart (hard kill): session gone, encrypted vault persists
  {
    const n = await accountCount();
    await restart();
    const st = (await msg(opt, "status")).result;
    const sess = await sessionKeys();
    await open(pop, "popup/popup.html");
    const unlockMode = await waitFor(pop, "document.body.dataset.locked === 'unlock'", 10000);
    const tCold = Date.now();
    const r = await msg(opt, "unlock", { password: current });
    evidence.coldUnlockMsAfterRestart = Date.now() - tCold; // fresh process: no PBKDF2 result cache
    const nAfter = await accountCount();
    record("C2-6", "after a hard kill and restart: locked, session storage empty, vault persists and unlocks",
      st.initialized && !st.unlocked && !sess.includes("session") && unlockMode && r.ok && nAfter === n,
      { status: st, sessionKeys: sess, unlockMode, accounts: [n, nAfter], coldUnlockMs: evidence.coldUnlockMsAfterRestart });
  }

  // C2-7: termination during a burst of vault writes
  for (const delay of [400, 1200]) {
    const n0 = await accountCount();
    await call("script.evaluate", { target: { context: opt }, awaitPromise: false, expression: `(async () => {
      let { result: { revision } } = await browser.runtime.sendMessage({ cmd: "listAccounts" });
      for (let i = 0; i < 300; i++) {
        const r = await browser.runtime.sendMessage({ cmd: "addAccount", revision,
          account: { name: "Crash " + i, secret: ${JSON.stringify(syntheticSecret(700))} } });
        if (!r.ok) break; revision = r.result.revision;
      } })()` });
    await sleep(delay);
    await restart();
    let r = (await msg(opt, "unlock", { password: current })).result;
    let restoredFromBackup = false;
    if (r?.recoverable) { r = (await msg(opt, "restore", { password: current, confirmed: true })).result; restoredFromBackup = true; }
    const nAfter = await accountCount();
    record(`C2-7-${delay}`, `kill ${delay} ms into a write burst: vault opens (directly or via confirmed restore), data consistent`,
      !!r?.unlocked && Number.isInteger(nAfter) && nAfter >= n0 && nAfter <= n0 + 300,
      { delayMs: delay, accountsBefore: n0, accountsAfter: nAfter, restoredFromBackup });
  }

  // C2-8: termination during password rotation: exactly one password works, never none, never both
  for (const delay of [100, 350, 800]) {
    const next = current === PW2 ? PW3 : PW2;
    const n0 = await accountCount();
    await call("script.evaluate", { target: { context: opt }, awaitPromise: false,
      expression: `browser.runtime.sendMessage(${JSON.stringify({ cmd: "changePassword", current, next, confirm: next })})` });
    await sleep(delay);
    await restart();
    const tryPw = async (p) => {
      const r = await msg(opt, "unlock", { password: p });
      if (r.ok && r.result.recoverable) {
        const rr = await msg(opt, "restore", { password: p, confirmed: true });
        if (rr.ok) { await msg(opt, "lock"); return "recovered"; }
      }
      if (r.ok && r.result.unlocked) { await msg(opt, "lock"); return "ok"; }
      return "no";
    };
    const oldResult = await tryPw(current), newResult = await tryPw(next);
    const works = [oldResult, newResult].filter((x) => x !== "no").length;
    const winner = newResult !== "no" ? next : current;
    await msg(opt, "unlock", { password: winner });
    const nAfter = await accountCount();
    record(`C2-8-${delay}`, `kill ${delay} ms into a password change: exactly one password opens the intact vault`,
      works === 1 && nAfter === n0, { delayMs: delay, oldPassword: oldResult, newPassword: newResult, accounts: [n0, nAfter] });
    current = winner;
  }
  // C2-9: authentication scenarios on real storage (review CTA-001 C2): every attempt is
  // validated against the current vault; failures never write; timings recorded.
  {
    let guesses = 0; // each wrong guess is a new input, so its timing shows a real PBKDF2 run
    const WRONG = () => "definitely not the right password " + ++guesses;
    const attempt = async (password) => {
      const before = await localSnap();
      const t0 = Date.now();
      const r = await msg(opt, "unlock", { password });
      const ms = Date.now() - t0;
      const unlocked = r.ok && r.result.unlocked === true;
      const unchanged = unlocked || (await localSnap()) === before;
      return { unlocked, ms, unchanged };
    };
    const rows = [];
    const scenario = async (id, fn) => { const r = await fn(); rows.push({ id, ...r }); return r; };
    const pair = async () => ({ wrong: await attempt(WRONG()), right: await attempt(current) });
    const okPair = (p) => !p.wrong.unlocked && p.wrong.unchanged && p.right.unlocked;

    await msg(opt, "lock");
    await scenario("2 wrong right after a successful unlock", async () => {
      const right = await attempt(current), wrong = await attempt(WRONG());
      return { ok: right.unlocked && !wrong.unlocked && wrong.unchanged, right, wrong };
    });
    await scenario("3/4 explicit lock, then wrong and correct", async () => { await msg(opt, "lock"); const p = await pair(); return { ok: okPair(p), ...p }; });
    await scenario("5 automatic expiration, then wrong and correct", async () => {
      await evalJson(opt, `async () => browser.storage.local.set({ settings: { autoLockMinutes: 1 } })`);
      await msg(opt, "lock"); await attempt(current);
      await sleep(61_000);
      const expired = (await msg(opt, "getCodes")).error === "locked";
      const p = await pair();
      await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
      return { ok: expired && okPair(p), expired, ...p };
    });
    await scenario("6 event page restart, then wrong and correct", async () => {
      await msg(opt, "lock");
      const a = (await msg(opt, "status")).result.startedAt;
      await call("browsingContext.navigate", { context: pop, url: "about:blank", wait: "complete" });
      await sleep(IDLE_MS * 3);
      const b = (await msg(opt, "status")).result.startedAt;
      const p = await pair();
      return { ok: a !== b && okPair(p), eventPageRestarted: a !== b, ...p };
    });
    await scenario("7 browser restart, then wrong and correct", async () => { await restart(); const p = await pair(); return { ok: okPair(p), ...p }; });
    await scenario("8 rotation, then old and new password", async () => {
      const next = current === PW2 ? PW3 : PW2;
      const ch = await msg(opt, "changePassword", { current, next, confirm: next });
      const old = await attempt(current), neu = await attempt(next);
      if (ch.ok && neu.unlocked) current = next;
      return { ok: ch.ok && !old.unlocked && old.unchanged && neu.unlocked, old, new: neu };
    });
    await scenario("9 distinct string instances, identical content", async () => {
      const results = [];
      for (let i = 0; i < 3; i++) { await msg(opt, "lock"); results.push(await attempt([...current].join(""))); }
      return { ok: results.every((r) => r.unlocked), attempts: results };
    });
    await scenario("10 NFC and NFD input", async () => {
      const results = [];
      for (const f of ["NFD", "NFC", "NFD"]) { await msg(opt, "lock"); results.push({ form: f, ...(await attempt(current.normalize(f))) }); }
      return { ok: current.normalize("NFD") !== current && results.every((r) => r.unlocked), attempts: results };
    });
    await scenario("identical wrong guess repeated (NSS-cached derivation) still fails", async () => {
      await msg(opt, "lock");
      const guess = WRONG(), results = [await attempt(guess), await attempt(guess), await attempt(guess)];
      return { ok: results.every((r) => !r.unlocked && r.unchanged), attempts: results };
    });
    record("C2-9", "authentication scenarios 2-10: wrong passwords fail without writing, correct ones open, after lock/expiry/restarts/rotation",
      rows.every((r) => r.ok), { scenarios: rows });
  }

  // C2-10: controlled experiment on the speed of repeated derivations (same page realm,
  // our deriveKey and raw Web Crypto, with a deriveKey call counter; no service involved).
  {
    const exp = await evalJson(opt, `async () => {
      const { deriveKey } = await import("../lib/kdf.js");
      const subtle = crypto.subtle, real = subtle.deriveKey.bind(subtle);
      let calls = 0; subtle.deriveKey = (a, ...x) => { if (a?.name === "PBKDF2") calls++; return real(a, ...x); };
      const salt = (b) => btoa(String.fromCharCode(...new Uint8Array(16).fill(b)));
      const kdf = (s, it = 600000) => ({ name: "PBKDF2", hash: "SHA-256", iterations: it, salt: s });
      const pw = "Grüße – experiment passphrase " + Math.random(); // fresh input for this run
      const time = async (label, fn) => { const c0 = calls, t0 = performance.now(); await fn(); return { label, ms: Math.round(performance.now() - t0), pbkdf2Calls: calls - c0 }; };
      const out = [];
      out.push(await time("first derivation", () => deriveKey(pw, kdf(salt(7)))));
      out.push(await time("identical input again", () => deriveKey(pw, kdf(salt(7)))));
      out.push(await time("same content, new string instance", () => deriveKey([...pw].join(""), kdf(salt(7)))));
      out.push(await time("NFD form (same normalized bytes)", () => deriveKey(pw.normalize("NFD"), kdf(salt(7)))));
      out.push(await time("different password", () => deriveKey(pw + "x", kdf(salt(7)))));
      out.push(await time("different salt", () => deriveKey(pw, kdf(salt(8)))));
      out.push(await time("iterations + 1", () => deriveKey(pw, kdf(salt(7), 600001))));
      subtle.deriveKey = real;
      const rawIn = new TextEncoder().encode("raw " + Math.random());
      const raw = async () => { const k = await subtle.importKey("raw", rawIn, "PBKDF2", false, ["deriveBits"]);
        return subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: new Uint8Array(16).fill(9) }, k, 256); };
      out.push(await time("raw Web Crypto deriveBits (no app code), first", raw));
      out.push(await time("raw Web Crypto deriveBits, identical input again", raw));
      return out; }`);
    const by = Object.fromEntries(exp.map((r) => [r.label, r]));
    const slow = (l) => by[l].ms >= 40, fast = (l) => by[l].ms < 40;
    const everyCallDerives = exp.filter((r) => !r.label.startsWith("raw")).every((r) => r.pbkdf2Calls === 1);
    record("C2-10", "repeated-derivation speedup is inside Firefox Web Crypto for byte-identical input; the app derives every time",
      everyCallDerives && slow("first derivation") && slow("different password") && slow("different salt") && slow("iterations + 1") &&
      slow("raw Web Crypto deriveBits (no app code), first"),
      { measurements: exp, identicalInputFast: fast("identical input again") && fast("raw Web Crypto deriveBits, identical input again") });
  }

  {
  // C3 session security on the real browser. Session fields are read by the harness only
  // (pages of the product never read storage.session).
  const sessionRec = () => evalJson(opt, `async () => { const { session: s } = await browser.storage.session.get("session");
    return s ? { id: s.id, timeoutMs: s.timeoutMs, lastActivity: s.lastActivity, deadline: s.deadline } : null; }`);
  const sessionKeys = () => evalJson(opt, `async () => Object.keys(await browser.storage.session.get())`);
  const vaultJson = () => evalJson(opt, `async () => JSON.stringify(await browser.storage.local.get(["vault", "vault_backup", "vault_next"]))`);
  const setField = (name, value) => evalJson(opt, `async () => { const f = document.getElementById("settingsForm").elements[${JSON.stringify(name)}];
    f.value = ${JSON.stringify(value)}; f.dispatchEvent(new Event("change", { bubbles: true })); }`);
  const until = async (fn, ms) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await fn(); if (v) return v; await sleep(250); } return v; };

  // C3-1: graceful browser quit and restart (the hard-kill variant is C2-6/C2-7/C2-8).
  {
    await resetVault(3); current = PW;
    const before = await vaultJson();
    const unlockedBefore = (await msg(opt, "status")).result.unlocked;
    await restart({ graceful: true });
    const st = await msg(opt, "status");
    const keys = await sessionKeys();
    const sensitive = await Promise.all(["getCodes", "listAccounts", "activity", "importPreview"].map((c) => msg(opt, c, c === "importPreview" ? { text: "{}" } : {})));
    const after = await vaultJson();
    await open(pop, "popup/popup.html");
    const popupLocked = await waitFor(pop, "document.body.dataset.state === 'locked' && document.body.dataset.locked === 'unlock'");
    const wrong = await msg(opt, "unlock", { password: "definitely not the right password C3" });
    const right = await msg(opt, "unlock", { password: PW });
    const list = await msg(opt, "listAccounts");
    const responses = JSON.stringify([st, sensitive, wrong, right, list]);
    record("C3-1", "graceful browser restart: locked, no session state, every sensitive command rejected, popup asks for the password, vault intact",
      unlockedBefore && st.result.unlocked === false && keys.length === 0 && sensitive.every((r) => r.error === "locked") &&
      after === before && popupLocked && !wrong.ok && right.ok && list.result?.accounts.length === 3 && leaks(responses).length === 0,
      { sessionKeysAfterRestart: keys, sensitive: sensitive.map((r) => r.error), vaultUnchanged: after === before, popupLocked, leaks: leaks(responses) });
  }

  // C3-2: auto-lock setting changed in the options UI applies to the running session:
  // shorter at once (from the last activity), longer never without new activity.
  {
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    const s0 = await sessionRec();
    await setField("autoLockMinutes", "1");
    const s1 = await until(async () => { const s = await sessionRec(); return s?.timeoutMs === 60_000 && s; }, 5000);
    await setField("autoLockMinutes", "30");
    await sleep(1500);
    const s2 = await sessionRec();
    await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
    await open(opt, "options/options.html");
    record("C3-2", "auto-lock setting from the options page: shorter applies at once, longer does not extend without activity",
      s0?.timeoutMs === 15 * 60_000 && s1 && s1.id === s0.id && s1.lastActivity === s0.lastActivity && s1.deadline === s0.lastActivity + 60_000 &&
      s2?.timeoutMs === 60_000 && s2.deadline === s1.deadline, { before: s0, shorter: s1, longerWithoutActivity: s2 });
  }

  // C3-3: the popup's TOTP refresh across a period boundary is not user activity.
  {
    await msg(opt, "lock");
    await msg(opt, "unlock", { password: PW });
    await open(pop, "popup/popup.html");
    await waitFor(pop, "document.body.dataset.state === 'unlocked' && document.body.dataset.rendered === '3'");
    await sleep(800); // opening the popup counted as activity; let it settle
    const s0 = await sessionRec();
    const codes = () => evalJson(pop, `async () => [...document.querySelectorAll(".row .code")].map((e) => e.textContent)`);
    const c0 = await codes();
    await sleep(30_000 - (Date.now() % 30_000) + 2500);
    const c1 = await codes();
    const s1 = await sessionRec();
    record("C3-3", "popup code refresh across a period boundary does not extend the session",
      c0.length === 3 && c1.some((c, i) => c !== c0[i]) && s1?.id === s0?.id && s1.deadline === s0.deadline && s1.lastActivity === s0.lastActivity,
      { codesChanged: c1.filter((c, i) => c !== c0[i]).length, deadlineBefore: s0?.deadline, deadlineAfter: s1?.deadline });
  }

  // C3-4: optional system-idle lock. Real permission flow (trusted click on the checkbox,
  // "idle" is granted without a prompt) and real idle detection (60 s, no input). If the
  // platform never reports idle, the check is NOT_TESTED, never PASS.
  {
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    const hadPermission = await evalJson(opt, `async () => browser.permissions.contains({ permissions: ["idle"] })`);
    await evalJson(opt, `async () => document.querySelector("[name=idleLock]").scrollIntoView({ block: "center" })`);
    await clickAt(opt, "[name=idleLock]");
    const granted = await waitFor(opt, `browser.permissions.contains({ permissions: ["idle"] })`, 10_000);
    await setField("idleLockMinutes", "1");
    const saved = await until(() => evalJson(opt, `async () => { const s = (await browser.storage.local.get("settings")).settings;
      return s?.idleLock === true && s.idleLockMinutes === 1 ? s : null; }`), 5000);
    await msg(opt, "lock");
    await msg(opt, "unlock", { password: PW });
    const t0 = Date.now();
    let wipedAfterMs = null, everIdle = false, idleSeenAt = null;
    while (Date.now() - t0 < 150_000) {
      const state = await evalJson(opt, `async () => browser.idle ? browser.idle.queryState(60) : "no-api"`);
      if (state === "idle" && !everIdle) { everIdle = true; idleSeenAt = Date.now() - t0; }
      if ((await sessionKeys()).length === 0) { wipedAfterMs = Date.now() - t0; break; }
      if (everIdle && Date.now() - t0 - idleSeenAt > 30_000) break; // idle reported, no lock: FAIL
      await sleep(2000);
    }
    const codes = await msg(opt, "getCodes");
    // Cleanup: switch it off again (removes the permission) and restore default settings.
    await open(opt, "options/options.html");
    await msg(opt, "unlock", { password: PW });
    await open(opt, "options/options.html");
    // Wait until the page shows the saved setting; a click before that would switch it on.
    const checkedBeforeUncheck = await waitFor(opt, "document.body.dataset.state === 'unlocked' && document.querySelector('[name=idleLock]').checked", 10_000);
    await evalJson(opt, `async () => document.querySelector("[name=idleLock]").scrollIntoView({ block: "center" })`);
    await clickAt(opt, "[name=idleLock]");
    const removed = await waitFor(opt, `browser.permissions.contains({ permissions: ["idle"] }).then((v) => !v)`, 10_000);
    await evalJson(opt, `async () => browser.storage.local.remove("settings")`);
    const details = { hadPermission, granted, saved: !!saved, wipedAfterSeconds: wipedAfterMs && Math.round(wipedAfterMs / 1000),
      idleReportedAfterSeconds: idleSeenAt && Math.round(idleSeenAt / 1000), lockedAfter: codes.error, checkedBeforeUncheck, permissionRemovedOnUncheck: removed };
    if (!granted || !saved) record("C3-4", "optional idle lock: permission request from the options checkbox", false, details);
    else if (wipedAfterMs !== null) record("C3-4", "optional idle lock: permission granted from the checkbox, system idle locks the session, unchecking removes the permission",
      codes.error === "locked" && wipedAfterMs < 14 * 60_000 && removed, details);
    else if (!everIdle) notTested("C3-4", "optional idle lock", `system idle never reported within 150 s (${JSON.stringify(details)})`);
    else record("C3-4", "optional idle lock: idle reported but the session stayed unlocked", false, details);
  }
  // C4 export/import in the real browser. Downloads go to a temporary directory (Firefox's
  // direct-download mode); the files are then read and decrypted in Node with the project's
  // format code only: no Firefox profile involved (independently decryptable).
  {
    const EXP = "Export-Passphrase für Tests ✓", WRONG_PW = "definitely not the right password C4";
    const expected = exportRoundTripAccounts();
    const dlFiles = () => readdirSync(DL).filter((f) => !f.endsWith(".part"));
    const clearDownloads = () => { for (const f of readdirSync(DL)) rmSync(join(DL, f), { force: true }); };
    async function awaitDownload(ms = 20_000) {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        const f = dlFiles()[0];
        if (f) { const a = statSync(join(DL, f)).size; await sleep(300); if (a > 0 && statSync(join(DL, f)).size === a) return f; }
        await sleep(200);
      }
      return null;
    }
    async function vaultWith(accounts, password = PW) {
      await resetVault(0, password);
      let revision = 1;
      for (const a of accounts) {
        const r = await msg(opt, "addAccount", { revision, account: a });
        if (!r.ok) throw new Error("addAccount: " + JSON.stringify(r));
        revision = r.result.revision;
      }
      current = password;
    }
    const pagePlain = async (password) => {
      const r = await msg(opt, "exportVault", { kind: "plain", password, confirmed: true });
      return r.ok ? JSON.parse(r.result.text).accounts : r;
    };
    const openFile = async (file, password) => {
      const f = parseExport(readFileSync(join(DL, file), "utf8"));
      return (await openExport(await deriveKey(password, f.kdf), f)).accounts;
    };
    const fillExport = (kind, { password = PW, exportPassword = EXP, confirm = exportPassword, confirmed = false } = {}) =>
      evalJson(opt, `async () => { const f = document.getElementById("exportForm").elements;
        f.kind.value = ${JSON.stringify(kind)}; f.kind[0].dispatchEvent(new Event("change", { bubbles: true }));
        f.password.value = ${JSON.stringify(password)};
        if (!f.exportPassword.disabled) { f.exportPassword.value = ${JSON.stringify(exportPassword)}; f.confirm.value = ${JSON.stringify(confirm)}; }
        f.confirmed.checked = ${confirmed};
        document.getElementById("exportButton").scrollIntoView({ block: "center" });
        return !document.getElementById("exportButton").disabled; }`);
    // Messages appear in the status area of the section the user works in (feedback 01).
    const pageMessage = () => evalJson(opt, `async () => { const s = [...document.querySelectorAll(".status, .field-error")].find((e) => e.textContent); return { text: s?.textContent ?? "", kind: s?.className === "field-error" ? "error" : s?.dataset.kind, area: s?.id ?? null }; }`);
    const settle = async () => { await waitFor(opt, `![...document.querySelectorAll(".status")].some((e) => e.dataset.kind === "progress")`, 15_000); return pageMessage(); };
    const domLeaks = async () => leaks(await evalJson(opt, `async () => document.documentElement.outerHTML`)).length +
      (await evalJson(opt, `async () => document.querySelectorAll("a[download], a[href^='blob:']").length`));

    // C4-1: encrypted export through the options UI (fresh master password, separate
    // export password), downloaded file decrypts in Node to exactly the vault content.
    await vaultWith(expected);
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    clearDownloads();
    await fillExport("encrypted");
    await clickAt(opt, "#exportButton");
    const m1 = await settle();
    const file1 = await awaitDownload();
    const accounts1 = file1 ? await openFile(file1, EXP) : null;
    const leak1 = await domLeaks();
    const cleared1 = await evalJson(opt, `async () => [...document.querySelectorAll("#exportForm input[type=password]")].every((i) => !i.value)`);
    record("C4-1", "encrypted export via the options UI: file downloaded, decrypts outside Firefox to identical accounts (all algorithms, digits, periods, Unicode, order); no secrets left in the page",
      m1.kind === "ok" && !!file1 && /^cta-export-\d{4}-\d{2}-\d{2}\.json$/.test(file1) && same(accounts1, expected) &&
      leak1 === 0 && cleared1, { file: file1, message: m1, accounts: accounts1?.length, domLeaksOrBlobLinks: leak1, passwordFieldsCleared: cleared1 });
    const exportText = file1 ? readFileSync(join(DL, file1), "utf8") : "";

    // C4-2: wrong master password and invalid export passwords: generic error, no file.
    clearDownloads();
    const tries = [];
    for (const [label, opts] of [["wrong master password", { password: WRONG_PW }], ["export password = master", { exportPassword: PW }],
      ["confirmation mismatch", { confirm: EXP + "x" }]]) {
      await fillExport("encrypted", opts);
      await clickAt(opt, "#exportButton");
      const m = await settle();
      tries.push({ label, kind: m.kind });
    }
    await sleep(1500);
    record("C4-2", "export with a wrong master password or an invalid export password fails with an error and creates no file",
      tries.every((x) => x.kind === "error") && dlFiles().length === 0, { tries, files: dlFiles() });

    // C4-3: lock during the export (while PBKDF2 runs): no result, no file. The delay is
    // timed in Node: extension pages in background tabs have timers clamped to 1 s and
    // BiDi cannot activate them. An attempt counts only if the lock was sent clearly
    // after the export started and before it answered.
    clearDownloads();
    const races = [];
    const exportMsg = JSON.stringify({ cmd: "exportVault", kind: "encrypted", password: PW, exportPassword: EXP, confirm: EXP });
    for (const delay of [20, 40, 80]) {
      await msg(opt, "unlock", { password: PW });
      await evalJson(opt, `async () => { const race = window.__race = { t0: performance.now() };
        race.p = browser.runtime.sendMessage(${exportMsg}).then((r) => { race.r = r; race.at = performance.now() - race.t0; }); }`);
      await sleep(delay);
      const sent = await evalJson(opt, `async () => { const at = performance.now() - window.__race.t0;
        return { at, ok: (await browser.runtime.sendMessage({ cmd: "lock" })).ok }; }`);
      const r = await evalJson(opt, `async () => { const race = window.__race; await race.p;
        return { ok: race.r.ok, error: race.r.error, hasResult: race.r.result !== undefined, at: race.at }; }`);
      races.push({ delay, lockSentMs: Math.round(sent.at), lockOk: sent.ok, exportAnsweredMs: Math.round(r.at), ok: r.ok, error: r.error, hasResult: r.hasResult });
    }
    await sleep(1000);
    const midExport = races.filter((r) => r.lockSentMs >= 15 && r.lockSentMs + 15 < r.exportAnsweredMs); // clearly inside PBKDF2
    record("C4-3", "lock during an export (session ends while PBKDF2 runs): nothing returned, no file",
      midExport.length > 0 && midExport.every((r) => r.ok === false && r.error === "locked" && !r.hasResult) &&
      races.every((r) => r.lockOk) && dlFiles().length === 0, { races, attemptsInsidePbkdf2: midExport.length });
    await msg(opt, "unlock", { password: PW });

    // C4-4: browser restart, then restore the file into a clean vault (other master
    // password) through the UI, file chosen by a Unicode file name.
    await restart();
    await vaultWith([], PW2);
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    // WebDriver BiDi input.setFiles is not supported for privileged (extension) pages, so
    // the file is handed to the real file input through DataTransfer, with a Unicode name.
    const uniName = "Sicherung – Ünïcödé ✓ 日本.json";
    // #25 V2: one check (file, export password, master password) → preview → "Replace vault
    // now" → one confirmation dialog for a populated vault → result.
    // BR3: the one file field (#importFile) belongs to the check form; choosing a backup shows the form.
    const setBackup = (name, password, masterPassword, block = "center") => evalJson(opt, `async () => { const dt = new DataTransfer();
        dt.items.add(new File([${JSON.stringify(exportText)}], ${JSON.stringify(name)}, { type: "application/json" }));
        const form = document.getElementById("restoreExportForm"), f = form.elements; f.file.files = dt.files;
        f.file.dispatchEvent(new Event("change", { bubbles: true }));
        for (let i = 0; i < 100 && form.hidden; i++) await new Promise((r) => setTimeout(r, 20));
        f.password.value = ${JSON.stringify(password)}; f.masterPassword.value = ${JSON.stringify(masterPassword)};
        document.querySelector("#restoreExportForm button[type=submit]").scrollIntoView({ block: ${JSON.stringify(block)} }); }`);
    const checkBackup = async (name, password, masterPassword = PW2, block = "center") => {
      await setBackup(name, password, masterPassword, block);
      await clickAt(opt, "#restoreExportForm button[type=submit]");
      return settle();
    };
    const pendingState = () => evalJson(opt, `async () => { const s = await browser.storage.session.get(["session", "pendingReplace"]);
      return { pending: !!s.pendingReplace, key: !!s.session?.replaceKey }; }`);
    // #25 V2 §7: master password once in the box, then the dialog; returns the page message.
    const previousVia = async (action, masterPassword, { confirm = true } = {}) => {
      await evalJson(opt, `async () => { document.getElementById("previousForm").elements.masterPassword.value = ${JSON.stringify(masterPassword)}; }`);
      await clickAt(opt, action === "discard" ? "#previousDiscardButton" : "#previousRestoreButton");
      await waitFor(opt, `document.getElementById("previousDialog").open`, 3000);
      if (!confirm) return null;
      await clickAt(opt, "#previousDialogConfirm");
      return settle();
    };
    // BR3: after the check a populated vault offers the replacement through the secondary link.
    const toReplace = async () => {
      if (await evalJson(opt, `async () => document.getElementById("replaceSwitchBox").hidden`)) return false;
      await evalJson(opt, `async () => document.getElementById("replaceSwitch").scrollIntoView({ block: "center" })`);
      await clickAt(opt, "#replaceSwitch");
      return true;
    };
    // A full restore: an empty vault adds every entry of the backup (BR1), a populated one replaces.
    const restoreVia = async (name, password, masterPassword = PW2) => {
      const step1 = await checkBackup(name, password, masterPassword);
      if (!await toReplace()) {
        if (await evalJson(opt, `async () => document.getElementById("importApply").hidden`)) return step1;
        await evalJson(opt, `async () => document.getElementById("importApply").scrollIntoView({ block: "center" })`);
        await clickAt(opt, "#importApply");
        return settle();
      }
      await evalJson(opt, `async () => document.getElementById("replaceButton").scrollIntoView({ block: "center" })`);
      await clickAt(opt, "#replaceButton");
      if (await evalJson(opt, `async () => document.getElementById("replaceDialog").open`)) await clickAt(opt, "#replaceDialogConfirm");
      return settle();
    };
    const before4 = await vaultJson();
    const wrong4 = await restoreVia(uniName, WRONG_PW);
    const wrongMaster4 = await restoreVia(uniName, EXP, WRONG_PW);
    const exportAsMaster4 = await restoreVia(uniName, EXP, EXP);
    const unchanged4 = (await vaultJson()) === before4;
    const right4 = await restoreVia(uniName, EXP);
    const restored = await pagePlain(PW2);
    const rows4 = await evalJson(opt, `async () => document.querySelectorAll("#accounts tbody tr").length`);
    record("C4-4", "after a browser restart, the file restores into a clean vault via the UI (Unicode file name) with export password + fresh destination master password; a wrong export or master password changes nothing",
      wrong4.kind === "error" && wrongMaster4.kind === "error" && exportAsMaster4.kind === "error" && unchanged4 &&
      right4.kind === "ok" && same(restored, expected) && rows4 === expected.length,
      { wrongExportPassword: wrong4, wrongMasterPassword: wrongMaster4, exportPasswordAsMaster: exportAsMaster4, vaultUnchangedAfterWrong: unchanged4, restore: right4, restoredAccounts: Array.isArray(restored) ? restored.length : restored, rows: rows4 });

    // F2-2 (feedback 02, finding 2) and #25 V2 (acceptance 0.9.4, findings 1 and 2): every
    // failure of the check has its own sentence directly under the check button and is brought
    // into view, even with the form at the very bottom of the window; the field at fault is
    // focused, both passwords (#175) and the chosen file stay. A lock meanwhile shows
    // the locked view with a clear message.
    {
      const text = (k) => evalJson(opt, `async () => browser.i18n.getMessage(${JSON.stringify(k)})`);
      await vaultWith([], PW2);
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      const fieldState = async () => { await waitFor(opt, `(() => { const r = document.getElementById("restoreStatus").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`, 2000).catch(() => {});
        return fieldStateNow(); };
      const fieldStateNow = () => evalJson(opt, `async () => { const f = document.getElementById("restoreExportForm").elements,
        r = document.getElementById("restoreStatus").getBoundingClientRect();
        return { focus: document.activeElement?.name ?? null, file: f.file.files.length, exportPw: f.password.value.length > 0,
          masterPw: f.masterPassword.value.length > 0, invalid: [...document.querySelectorAll("[aria-invalid=true]")].map((e) => e.name),
          statusInView: r.top >= 0 && r.bottom <= innerHeight }; }`);
      const wrongMaster = await checkBackup(uniName, EXP, WRONG_PW, "end");
      const afterMaster = await fieldState();
      const wrongExport = await checkBackup(uniName, WRONG_PW, PW2, "end");
      const afterExport = await fieldState();
      await msg(opt, "lock"); // like the automatic lock while the form is being filled
      const lockedNow = await checkBackup(uniName, EXP, PW2);
      const lockedView = await evalJson(opt, `async () => document.body.dataset.state`);
      const sortNote = await evalJson(opt, `async () => !!document.querySelector("[data-i18n=sortNote]")?.textContent`);
      await msg(opt, "unlock", { password: PW2 });
      await msg(opt, "importExport", { text: exportText, password: EXP, masterPassword: PW2 }); // back to the state C4-5 expects
      const want = { wrongMaster: await text("restoreWrongMaster"),
        wrongExport: await text("restoreDecryptFailed"), locked: await text("lockedDuringAction") };
      record("F2-2", "restore check errors: wrong master password and wrong export password each have their own message under the check button, in view with the form at the bottom of the window; the field at fault is focused; both entries and the file stay; a lock meanwhile shows the locked view with a clear message; sorting note present",
        wrongMaster.area === "restoreStatus" && wrongMaster.text === want.wrongMaster &&
        afterMaster.focus === "masterPassword" && afterMaster.masterPw && afterMaster.exportPw && afterMaster.file === 1 && same(afterMaster.invalid, ["masterPassword"]) && afterMaster.statusInView &&
        wrongExport.area === "restoreStatus" && wrongExport.text === want.wrongExport &&
        afterExport.focus === "password" && afterExport.exportPw && afterExport.masterPw && afterExport.file === 1 && same(afterExport.invalid, ["password"]) && afterExport.statusInView &&
        lockedNow.area === "message" && lockedNow.text === want.locked && lockedView === "locked" && sortNote,
        { wrongMaster, afterMaster, wrongExport, afterExport, lockedNow, lockedView, sortNote });
    }

    // R-1 (#25 V2): replacing a populated vault through the UI: one check with both passwords,
    // preview with counts, the entries only in the vault and only in the backup, and the
    // kept-copy note; "Replace vault now" opens one confirmation dialog (no checkbox, no
    // password); Escape changes nothing; Replace replaces; the previous vault is kept and can be
    // brought back; the destination master password stays. A forged token is refused.
    {
      const local = [{ name: "Lokal Alpha", secret: syntheticSecret(910) }, { name: "Lokal Beta", secret: syntheticSecret(911) }];
      await vaultWith(local, PW2);
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      const check = await checkBackup(uniName, EXP);
      await toReplace();
      await waitFor(opt, `(() => { const r = document.getElementById("replacePreviewTitle").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`, 3000);
      // F3-3 V2: the preview is the answer: in view, focused, no other message, no password kept
      const shown = await evalJson(opt, `async () => { const h = document.getElementById("replacePreviewTitle"), r = h.getBoundingClientRect(), f = document.getElementById("restoreExportForm").elements;
        return { focus: document.activeElement?.id ?? null, inView: r.top >= 0 && r.bottom <= innerHeight,
          filled: [...document.querySelectorAll(".status")].filter((e) => e.textContent).map((e) => e.id),
          verified: (() => { const st = document.getElementById("restoreStatus"), q = st.getBoundingClientRect();
            return { text: st.textContent, kind: st.dataset.kind ?? null, inView: q.top >= 0 && q.bottom <= innerHeight, above: q.bottom <= r.top + 1,
              want: browser.i18n.getMessage("replaceVerified") }; })(),
          alerts: document.querySelectorAll("[role=alert]").length, passwordsEmpty: f.password.value === "" && f.masterPassword.value === "", file: f.file.files.length,
          summary: document.getElementById("replaceSummary").textContent,
          lose: [...document.querySelectorAll("#replaceLoseList li")].map((li) => li.textContent),
          gain: [...document.querySelectorAll("#replaceGainList li")].length,
          keep: !document.getElementById("replaceKeepNote").hidden && document.getElementById("replaceKeepNote").textContent.length > 0,
          button: document.getElementById("replaceButton").textContent, checkboxes: document.querySelectorAll("#replacePreview input").length }; }`);
      { // evidence screenshot: the preview (synthetic names only)
        await showTabOf(opt, "#restoreStatus");
        const box = await evalJson(opt, `async () => { const s = document.getElementById("importTitle").closest("section"); s.scrollIntoView();
          const r = s.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }`);
        const shot = await call("browsingContext.captureScreenshot", { context: opt, clip: { type: "box", x: box.x, y: box.y, width: box.w, height: box.h } });
        writeFileSync(join(OUT, "replace-preview-de.png"), Buffer.from(shot.data, "base64"));
      }
      await evalJson(opt, `async () => document.getElementById("replaceButton").scrollIntoView({ block: "center" })`);
      await clickAt(opt, "#replaceButton");
      await waitFor(opt, `document.getElementById("replaceDialog").open`, 3000);
      const dialog = await evalJson(opt, `async () => { const d = document.getElementById("replaceDialog");
        return { open: d.open, modal: d.matches(":modal"), role: d.getAttribute("role"), focus: document.activeElement?.id ?? null,
          labelled: document.getElementById(d.getAttribute("aria-labelledby"))?.textContent ?? "",
          described: document.getElementById(d.getAttribute("aria-describedby"))?.textContent ?? "", checkboxes: d.querySelectorAll("input").length }; }`);
      {
        const shot = await call("browsingContext.captureScreenshot", { context: opt });
        writeFileSync(join(OUT, "replace-dialog-de.png"), Buffer.from(shot.data, "base64"));
      }
      await call("input.performActions", { context: opt, actions: [{ type: "key", id: "kb-esc", actions: [{ type: "keyDown", value: "\uE00C" }, { type: "keyUp", value: "\uE00C" }] }] });
      await waitFor(opt, `!document.getElementById("replaceDialog").open`, 3000);
      const escaped = await evalJson(opt, `async () => ({ focus: document.activeElement?.id ?? null, previewShown: !document.getElementById("replacePreview").hidden })`);
      const unchangedAfterEsc = same((await pagePlain(PW2)).map((a) => a.name), ["Lokal Alpha", "Lokal Beta"]);
      const forged = await msg(opt, "replaceApply", { token: "0".repeat(32) });
      const stillLocal = same((await pagePlain(PW2)).map((a) => a.name), ["Lokal Alpha", "Lokal Beta"]);
      const replaced = await restoreVia(uniName, EXP);
      await waitFor(opt, `(() => { const r = document.getElementById("restoreStatus").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`, 3000);
      const done = await evalJson(opt, `async () => { const s = document.getElementById("restoreStatus"), r = s.getBoundingClientRect(), c = document.getElementById("changePrevious");
        return { focus: document.activeElement?.id ?? null, inView: r.top >= 0 && r.bottom <= innerHeight, text: s.textContent,
          filled: [...document.querySelectorAll(".status")].filter((e) => e.textContent).map((e) => e.id),
          previewHidden: document.getElementById("replacePreview").hidden, passwordHint: { shown: !c.hidden, className: c.className } }; }`);
      const afterNames = (await pagePlain(PW2)).map((a) => a.name);
      const pendingAfter = await pendingState();
      const prevShown = await evalJson(opt, `async () => !document.getElementById("previousBox").hidden && document.getElementById("previousText").textContent`);
      const changeWarn = await evalJson(opt, `async () => !document.getElementById("changePrevious").hidden && document.getElementById("changeForm").elements.discardPrevious.required`);
      const back = await previousVia("restore", PW2);
      const backNames = (await pagePlain(PW2)).map((a) => a.name);
      await msg(opt, "lock");
      const samePw = (await msg(opt, "unlock", { password: PW2 })).ok;
      record("R-1", "replace a populated vault via the UI (#25 V2): one check with both passwords; preview with counts, local-only and backup-only entries, kept-copy note; one confirmation dialog without checkbox or password; Escape changes nothing; a forged token is refused; replaced; previous vault kept and brought back; destination master password unchanged",
        check.kind !== "error" && /2/.test(shown.summary) && same(shown.lose, ["Lokal Alpha", "Lokal Beta"]) && shown.gain === expected.length && shown.keep &&
        shown.checkboxes === 0 && dialog.checkboxes === 0 && unchangedAfterEsc && forged.ok === false && forged.error === "conflict" && stillLocal &&
        replaced.kind === "ok" && replaced.area === "restoreStatus" && same(afterNames, expected.map((a) => a.name)) && !pendingAfter.pending && !pendingAfter.key &&
        changeWarn && /2/.test(prevShown || "") && back.kind === "ok" && same(backNames, ["Lokal Alpha", "Lokal Beta"]) && samePw,
        { check, shown, dialog, escaped, forged, replaced, afterNames: afterNames.length, pendingAfter, previous: prevShown, passwordChangeWarning: changeWarn, back, backNames, destinationPasswordUnchanged: samePw });
      record("F3-3", "replacement flow (#25 V2): after the check the preview is in view with the focus on its heading; exactly one message, the green \"backup verified, vault not changed\" in view right above the preview (UX-1); no role=alert, both password fields empty, file kept; the dialog is modal (role alertdialog, labelled and described) with the focus on Cancel; Escape returns the focus to \"Replace vault now\"; success: exactly one message below the check, in view, both counts, preview closed, focus on the section heading; the password-change hint is a neutral notice; restoring the previous state reports next to its buttons",
        shown.focus === "replacePreviewTitle" && shown.inView && same(shown.filled, ["restoreStatus"]) && shown.verified.text === shown.verified.want &&
        shown.verified.kind === "ok" && shown.verified.inView && shown.verified.above && shown.alerts === 0 && shown.passwordsEmpty && shown.file === 1 &&
        dialog.open && dialog.modal && dialog.role === "alertdialog" && dialog.focus === "replaceDialogCancel" && dialog.labelled.length > 0 && /2/.test(dialog.described) &&
        escaped.focus === "replaceButton" && escaped.previewShown &&
        done.focus === "importTitle" && done.inView && same(done.filled, ["restoreStatus"]) && done.previewHidden &&
        done.text.includes(String(expected.length)) && done.text.includes("2") && done.passwordHint.shown && done.passwordHint.className === "notice" &&
        back.area === "previousStatus", { shown, dialog, escaped, done, back });

      // R-3 (#25 V2) in real Firefox: the pending replacement survives an event page suspension
      // but not a lock; cancel, another file, leaving the page and the expiry remove it; a
      // change in another tab after the check is never overwritten.
      {
        const local3 = [{ name: "Lokal Zeta", secret: syntheticSecret(930) }];
        const checkMsg = async () => (await msg(opt, "replacePreview", { text: exportText, password: EXP, masterPassword: PW2 })).result;
        const out = {};
        await vaultWith(local3, PW2);
        // event page suspension between check and replace
        let p = await checkMsg();
        const a = await msg(opt, "status");
        await call("browsingContext.navigate", { context: pop, url: "about:blank", wait: "complete" });
        await sleep(IDLE_MS * 3);
        const b = await msg(opt, "status");
        out.suspension = { restarted: a.result.startedAt !== b.result.startedAt, apply: (await msg(opt, "replaceApply", { token: p.token })).ok };
        // lock between check and replace
        await vaultWith(local3, PW2);
        p = await checkMsg();
        await msg(opt, "lock");
        out.lock = { after: await pendingState() };
        await msg(opt, "unlock", { password: PW2 });
        out.lock.apply = (await msg(opt, "replaceApply", { token: p.token })).error;
        // UI: cancel, another file, leaving the page, expiry, change in another tab
        const uiCheck = async () => { await open(opt, "options/options.html"); await waitFor(opt, "document.body.dataset.state === 'unlocked'");
          await checkBackup(uniName, EXP); return pendingState(); };
        await vaultWith(local3, PW2);
        out.cancel = { before: await uiCheck() };
        await evalJson(opt, `async () => document.getElementById("importCancel").scrollIntoView({ block: "center" })`);
        await clickAt(opt, "#importCancel");
        await sleep(300);
        out.cancel.after = await pendingState();
        out.file = { before: await uiCheck() };
        await evalJson(opt, `async () => { const dt = new DataTransfer(); dt.items.add(new File(["{}"], "andere.json", { type: "application/json" }));
          const i = document.getElementById("importFile"); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); }`);
        await sleep(300);
        out.file.after = await pendingState();
        out.file.previewHidden = await evalJson(opt, `async () => document.getElementById("replacePreview").hidden`);
        out.leave = { before: await uiCheck() };
        await call("browsingContext.navigate", { context: opt, url: "about:blank", wait: "complete" });
        await sleep(500);
        await open(opt, "options/options.html");
        await waitFor(opt, "document.body.dataset.state === 'unlocked'");
        out.leave.after = await pendingState();
        out.expiry = { before: await uiCheck() };
        await evalJson(opt, `async () => { const real = Date.now; Date.now = () => real() + 181_000; document.getElementById("replaceButton").click(); Date.now = real; }`);
        await sleep(300);
        out.expiry.after = await pendingState();
        out.expiry.message = await pageMessage();
        out.expiry.want = await evalJson(opt, `async () => browser.i18n.getMessage("replaceExpired")`);
        await vaultWith(local3, PW2);
        out.concurrent = { before: await uiCheck() };
        const rev2 = (await msg(opt, "listAccounts")).result.revision;
        await msg(opt, "addAccount", { revision: rev2, account: { name: "Anderer Tab", secret: syntheticSecret(931) } });
        await toReplace();
        await evalJson(opt, `async () => document.getElementById("replaceButton").scrollIntoView({ block: "center" })`);
        await clickAt(opt, "#replaceButton");
        if (await evalJson(opt, `async () => document.getElementById("replaceDialog").open`)) await clickAt(opt, "#replaceDialogConfirm");
        out.concurrent.stale = await settle();
        out.concurrent.staleNames = (await pagePlain(PW2)).map((x) => x.name);
        out.concurrent.want = await evalJson(opt, `async () => browser.i18n.getMessage("replaceConflict")`);
        const gone = (x) => x && !x.pending && !x.key;
        record("R-3", "pending replacement in real Firefox (#25 V2): survives an event page suspension; a lock removes it and its key (the old token is refused after unlocking); cancel, choosing another file, leaving the page and the expiry remove it; a change in another tab after the check is never overwritten",
          out.suspension.restarted && out.suspension.apply && gone(out.lock.after) && out.lock.apply === "conflict" &&
          out.cancel.before.pending && gone(out.cancel.after) && out.file.before.pending && gone(out.file.after) && out.file.previewHidden &&
          out.leave.before.pending && gone(out.leave.after) && out.expiry.before.pending && gone(out.expiry.after) && out.expiry.message.text === out.expiry.want &&
          out.concurrent.stale.text === out.concurrent.want && out.concurrent.staleNames.includes("Anderer Tab") && out.concurrent.staleNames.includes("Lokal Zeta"),
          out);
      }

      // P-1 (#25 V2 §7): restore and discard the previous vault state: master password once,
      // one dialog each (alertdialog, labelled and described, focus on Cancel, Tab cycles to
      // the confirm button, Escape returns the focus to the opening button), no checkbox; a
      // wrong password is reported next to the buttons with the entry kept and the field focused (#175);
      // a double confirmation runs once; discard is labelled as irreversible and destructive.
      {
        const local4 = [{ name: "Lokal Eta", secret: syntheticSecret(940) }];
        await vaultWith(local4, PW2);
        await msg(opt, "replacePreview", { text: exportText, password: EXP, masterPassword: PW2 }).then(async (r) => msg(opt, "replaceApply", { token: r.result.token }));
        await open(opt, "options/options.html");
        await waitFor(opt, "document.body.dataset.state === 'unlocked'");
        const names = async () => (await pagePlain(PW2)).map((a) => a.name);
        const dlg = () => evalJson(opt, `async () => { const d = document.getElementById("previousDialog");
          return { open: d.open, modal: d.matches(":modal"), role: d.getAttribute("role"), focus: document.activeElement?.id ?? null,
            title: document.getElementById(d.getAttribute("aria-labelledby"))?.textContent ?? "", text: document.getElementById(d.getAttribute("aria-describedby"))?.textContent ?? "",
            confirm: document.getElementById("previousDialogConfirm").textContent, confirmClass: document.getElementById("previousDialogConfirm").className,
            checkboxes: document.querySelectorAll("#previousBox input[type=checkbox], #previousDialog input").length }; }`);
        const key = (k) => call("input.performActions", { context: opt, actions: [{ type: "key", id: "kb-p1", actions: [{ type: "keyDown", value: k }, { type: "keyUp", value: k }] }] });
        const tr = (k, a = []) => evalJson(opt, `async () => browser.i18n.getMessage(${JSON.stringify(k)}, ${JSON.stringify(a)})`);
        const out = {};
        // restore dialog: semantics, keyboard, Escape
        await previousVia("restore", PW2, { confirm: false });
        out.restoreDialog = await dlg();
        await key("\uE004"); // Tab: to the confirm button
        out.tabFocus = await evalJson(opt, `async () => document.activeElement?.id ?? null`);
        await key("\uE00C"); // Escape
        await waitFor(opt, `!document.getElementById("previousDialog").open`, 3000);
        out.afterEscape = { focus: await evalJson(opt, `async () => document.activeElement?.id ?? null`), names: await names() };
        // wrong password: reported next to the buttons, entry kept and focused (#175), nothing changed
        out.wrong = await previousVia("restore", WRONG_PW);
        out.wrongState = await evalJson(opt, `async () => { const f = document.getElementById("previousForm").elements, r = document.getElementById("previousStatus").getBoundingClientRect();
          return { focus: document.activeElement?.name ?? null, kept: f.masterPassword.value !== "", invalid: f.masterPassword.getAttribute("aria-invalid"), inView: r.top >= 0 && r.bottom <= innerHeight }; }`);
        out.wrongNames = await names();
        // restore with a double confirmation: runs once (swap, not swap back)
        await previousVia("restore", PW2, { confirm: false });
        await evalJson(opt, `async () => { const b = document.getElementById("previousDialogConfirm"); b.click(); b.click(); }`);
        out.restored = await settle();
        out.restoredNames = await names();
        out.restoredFilled = await evalJson(opt, `async () => [...document.querySelectorAll(".status")].filter((e) => e.textContent).map((e) => e.id)`);
        // discard dialog: irreversible, destructive label; confirm deletes; the box closes
        await previousVia("discard", PW2, { confirm: false });
        out.discardDialog = await dlg();
        await clickAt(opt, "#previousDialogConfirm");
        out.discarded = await settle();
        out.afterDiscard = { box: await evalJson(opt, `async () => document.getElementById("previousBox").hidden`), kept: (await msg(opt, "previousStatus")).result };
        const want = { wrong: await tr("restoreWrongMaster"), discardConfirm: await tr("previousDiscardConfirm"), discarded: await tr("previousDiscarded") };
        const allNames = expected.map((a) => a.name);
        record("P-1", "previous vault state (#25 V2 §7): master password once, one modal dialog per action (alertdialog, labelled and described, focus on Cancel, Tab reaches the confirm button, Escape returns the focus); no checkbox; a wrong password is reported next to the buttons, field cleared, focused and in view; a double confirmation runs once; restore exchanges the states; discard is labelled irreversible and destructive and deletes the copy",
          out.restoreDialog.open && out.restoreDialog.modal && out.restoreDialog.role === "alertdialog" && out.restoreDialog.focus === "previousDialogCancel" &&
          out.restoreDialog.title.length > 0 && /18/.test(out.restoreDialog.text) && /1/.test(out.restoreDialog.text) && out.restoreDialog.checkboxes === 0 &&
          out.tabFocus === "previousDialogConfirm" && out.afterEscape.focus === "previousRestoreButton" && same(out.afterEscape.names, allNames) &&
          out.wrong.text === want.wrong && out.wrong.area === "previousStatus" && out.wrongState.focus === "masterPassword" && out.wrongState.kept && out.wrongState.invalid === "true" && out.wrongState.inView &&
          same(out.wrongNames, allNames) && out.restored.kind === "ok" && same(out.restoredNames, ["Lokal Eta"]) && same(out.restoredFilled, ["previousStatus"]) &&
          out.discardDialog.focus === "previousDialogCancel" && out.discardDialog.confirm === want.discardConfirm && out.discardDialog.confirmClass === "danger" &&
          out.discarded.text === want.discarded && out.afterDiscard.box && out.afterDiscard.kept?.exists === false,
          out);
      }

      // G-UX-01 (#93): changing the UI language with a checked replacement open. The reload drops
      // the preview, its warnings, the button and the token together; the reloaded page says, in the
      // new language, that the check was discarded; the old token is refused.
      {
        await vaultWith([{ name: "Lokal Kappa", secret: syntheticSecret(947) }], PW2);
        await open(opt, "options/options.html#vault");
        await waitFor(opt, "document.body.dataset.state === 'unlocked'");
        await evalJson(opt, `async () => { const orig = browser.runtime.sendMessage.bind(browser.runtime); window.__tok = null;
          browser.runtime.sendMessage = async (m) => { const r = await orig(m); if (m?.cmd === "replacePreview" && r?.result?.token) window.__tok = r.result.token; return r; }; return true; }`);
        await checkBackup(uniName, EXP);
        const switched = await toReplace();
        const before = await evalJson(opt, `async () => ({ token: window.__tok, previewShown: !document.getElementById("replacePreview").hidden,
          lang: document.documentElement.lang, stored: (await browser.storage.local.get("settings")).settings?.language ?? "auto" })`);
        const lang = before.lang.startsWith("fr") ? "it" : "fr";
        const pick = (v) => evalJson(opt, `async () => { const s = document.querySelector('select[name="language"]'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event("change", { bubbles: true })); return true; }`);
        await clickAt(opt, "#tab-general"); // 1.3: the language is in General, the preview in the Vault tab
        await pick(lang);
        await sleep(500);
        await waitFor(opt, `document.body.dataset.state === 'unlocked' && document.documentElement.lang.startsWith(${JSON.stringify(lang)})`, 15000);
        const after = await evalJson(opt, `async () => ({ lang: document.documentElement.lang, tab: document.querySelector("[role=tab][aria-selected=true]").id, status: document.getElementById("message").textContent,
          statusVisible: !document.getElementById("message").closest("[hidden]"), previewHidden: document.getElementById("replacePreview").hidden,
          flagLeft: sessionStorage.length, pending: !!(await browser.storage.session.get("pendingReplace")).pendingReplace })`);
        const refused = before.token ? !(await msg(opt, "replaceApply", { token: before.token })).ok : null;
        const want = JSON.parse(readFileSync(join(root, "src/_locales", lang, "messages.json"), "utf8")).replaceDroppedLanguage?.message;
        await pick(before.stored);
        await sleep(500);
        await waitFor(opt, "document.body.dataset.state === 'unlocked'", 15000);
        record("G-UX-01", "language change with a checked replacement open: preview, warnings, button and token dropped together; the reloaded page says in the new language that the check was discarded; the old token is refused",
          switched && before.previewShown && !!before.token && !!want && after.tab === "tab-general" && after.status === want && after.statusVisible && after.previewHidden && !after.pending && after.flagLeft === 0 && refused === true,
          { switched, previewShownBefore: before.previewShown, token: !!before.token, lang, ...after, want, oldTokenRefused: refused });
      }

      // UX (#25 polish):
      // UX-1: the green "backup verified" message disappears as soon as the form changes.
      // UX-2: the discard button in the box is neutral; the confirm button of its dialog stays red.
      // UX-3: a reminder for a previous vault state of at least 30 days, not at 29 days or
      //   29 days 23:59; orange per theme with at least 4.5:1; no box without a previous state.
      //   replacedAt is moved in storage.local (plain metadata next to the encrypted copy).
      {
        await vaultWith([{ name: "Lokal Iota", secret: syntheticSecret(945) }], PW2);
        await open(opt, "options/options.html");
        await waitFor(opt, "document.body.dataset.state === 'unlocked'");
        const ux = {};
        await checkBackup(uniName, EXP);
        const stat = () => evalJson(opt, `async () => ({ text: document.getElementById("restoreStatus").textContent, kind: document.getElementById("restoreStatus").dataset.kind ?? null,
          previewHidden: document.getElementById("preview").hidden })`); // BR1: after the check the selection is the preview
        ux.checked = await stat();
        await evalJson(opt, `async () => { const f = document.getElementById("restoreExportForm").elements.password; f.value = "x"; f.dispatchEvent(new Event("input", { bubbles: true })); }`);
        ux.edited = await stat();
        ux.noPrevious = await evalJson(opt, `async () => document.getElementById("previousBox").hidden && document.getElementById("previousAge").hidden`);
        await msg(opt, "replacePreview", { text: exportText, password: EXP, masterPassword: PW2 }).then((r) => msg(opt, "replaceApply", { token: r.result.token }));
        const DAY = 86_400_000;
        const hex = `(c) => "#" + c.match(/[0-9]+/g).slice(0, 3).map((v) => (+v).toString(16).padStart(2, "0")).join("")`;
        const at = async (ms) => {
          await evalJson(opt, `async () => { const { vault_previous: v } = await browser.storage.local.get("vault_previous"); v.replacedAt = Date.now() - ${ms}; await browser.storage.local.set({ vault_previous: v }); }`);
          await open(opt, "options/options.html");
          await waitFor(opt, "document.body.dataset.state === 'unlocked'");
          return evalJson(opt, `async () => { const a = document.getElementById("previousAge"), h = ${hex};
            return { shown: !a.hidden, inBox: !a.closest("#previousBox").hidden, text: a.textContent, color: h(getComputedStyle(a).color), bg: h(getComputedStyle(document.body).backgroundColor) }; }`);
        };
        ux.d29 = await at(29 * DAY);
        ux.d30minus1min = await at(30 * DAY - 60_000);
        ux.d30 = await at(30 * DAY);
        ux.d45 = await at(45 * DAY);
        ux.want = await evalJson(opt, `async () => browser.i18n.getMessage("previousAgeNote")`);
        const tc = (x) => +contrast(x.color, x.bg).toFixed(2);
        ux.contrast = { auto: tc(ux.d45) };
        if (CHROME_OK) { // both built-in themes through prefers-color-scheme (theme "auto")
          for (const [name, v] of [["light", 1], ["dark", 0]]) {
            await evalJson(chromeTop, `async () => ${SVC}.prefs.setIntPref("layout.css.prefers-color-scheme.content-override", ${v})`);
            await open(opt, "options/options.html");
            await waitFor(opt, "document.body.dataset.state === 'unlocked'");
            const m = await evalJson(opt, `async () => { const a = document.getElementById("previousAge"), h = ${hex}; a.scrollIntoView({ block: "center" });
              return { color: h(getComputedStyle(a).color), bg: h(getComputedStyle(document.body).backgroundColor) }; }`);
            ux.contrast[name] = { ...m, ratio: tc(m) };
            await checkBackup(uniName, EXP); // UX-1 in this theme: the message and the preview heading
            const vm = await evalJson(opt, `async () => { const st = document.getElementById("restoreStatus"), h = ${hex}, r = st.getBoundingClientRect(), t = document.getElementById("preview").getBoundingClientRect(); // BR1: the selection follows the message
              return { color: h(getComputedStyle(st).color), bg: h(getComputedStyle(document.body).backgroundColor), box: { x: r.x - 8, y: r.y - 8, w: Math.max(r.width, 300) + 16, h: Math.max(t.bottom, r.bottom) - r.top + 16 },
                previewShown: !document.getElementById("preview").hidden, text: st.textContent }; }`);
            ux.contrast[name].verified = tc(vm);
            ux.contrast[name].afterCheck = { previewShown: vm.previewShown, text: vm.text };
            const vs = await call("browsingContext.captureScreenshot", { context: opt, clip: { type: "box", x: Math.max(0, vm.box.x), y: Math.max(0, vm.box.y), width: vm.box.w, height: vm.box.h } });
            writeFileSync(join(OUT, `ux-verified-${name}.png`), Buffer.from(vs.data, "base64"));
            await msg(opt, "replaceCancel");
            const box = await evalJson(opt, `async () => { const b = document.getElementById("previousBox"); b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }`);
            const shot = await call("browsingContext.captureScreenshot", { context: opt, clip: { type: "box", x: box.x, y: box.y, width: box.w, height: box.h } });
            writeFileSync(join(OUT, `ux-previous-age-${name}.png`), Buffer.from(shot.data, "base64"));
          }
          await evalJson(chromeTop, `async () => ${SVC}.prefs.clearUserPref("layout.css.prefers-color-scheme.content-override")`);
          await open(opt, "options/options.html");
          await waitFor(opt, "document.body.dataset.state === 'unlocked'");
        }
        ux.buttons = await evalJson(opt, `async () => { const b = document.getElementById("previousDiscardButton"), r = document.getElementById("previousRestoreButton");
          return { className: b.className, sameLook: getComputedStyle(b).backgroundColor === getComputedStyle(r).backgroundColor && getComputedStyle(b).color === getComputedStyle(r).color }; }`);
        await previousVia("discard", PW2, { confirm: false });
        ux.dialogConfirm = await evalJson(opt, `async () => { const c = document.getElementById("previousDialogConfirm"); const v = c.className; document.getElementById("previousDialog").close(); return v; }`);
        const want1 = await evalJson(opt, `async () => browser.i18n.getMessage("replaceVerified")`);
        const themesOk = !CHROME_OK || (ux.contrast.light.ratio >= 4.5 && ux.contrast.dark.ratio >= 4.5 && ux.contrast.light.color !== ux.contrast.dark.color &&
          ux.contrast.light.verified >= 4.5 && ux.contrast.dark.verified >= 4.5);
        record("UX", "#25 polish: the green \"backup verified\" message after a check is cleared when the form changes (UX-1); the discard button in the box looks like the restore button, the dialog's confirm stays red (UX-2); the previous-vault reminder is shown from 30 days on, not at 29 days or 1 minute before 30, not without a previous state; text starts with the localized Hinweis/Note; orange per theme with contrast ≥ 4.5:1 (UX-3)",
          ux.checked.text === want1 && ux.checked.kind === "ok" && !ux.checked.previewHidden && ux.edited.text === "" && ux.edited.previewHidden && ux.noPrevious &&
          ux.buttons.className === "" && ux.buttons.sameLook && ux.dialogConfirm === "danger" &&
          !ux.d29.shown && !ux.d30minus1min.shown && ux.d30.shown && ux.d45.shown && ux.d45.inBox && ux.d45.text === ux.want && /^(Hinweis|Note):/.test(ux.d45.text) &&
          ux.contrast.auto >= 4.5 && themesOk, ux);
      }

      // R-2 (#25, review C): hard termination of Firefox at the write boundaries of a
      // replacement. The background page and the options page share the extension process and
      // its main thread. A storage.onChanged listener in the options page busy-waits as soon as
      // the target key has been written, so the background cannot issue its next write; Firefox
      // is then killed in exactly that state. Targets: after the kept copy (vault_previous),
      // after the rollback copy (vault_backup), after the new vault (vault, before its
      // read-back), and an uninterrupted control. After the restart: either the backup's entries
      // (with the kept previous vault) or the old entries, exact and in order, never a mix; the
      // destination master password opens it; the export password never does.
      {
        const local2 = [{ name: "Lokal Gamma", secret: syntheticSecret(920) }, { name: "Lokal Delta", secret: syntheticSecret(921) },
          { name: "Lokal Epsilon", secret: syntheticSecret(922) }];
        const OLDN = local2.map((a) => a.name), NEWN = expected.map((a) => a.name);
        const runs = [];
        for (const target of ["vault_previous", "vault_backup", "vault", null]) {
          await vaultWith(local2, PW2);
          await open(opt, "options/options.html");
          await waitFor(opt, "document.body.dataset.state === 'unlocked'");
          const p = (await msg(opt, "replacePreview", { text: exportText, password: EXP, masterPassword: PW2 })).result;
          const args = { cmd: "replaceApply", token: p.token };
          const pid = CHROME_OK ? await evalJson(chromeTop, `async () => ${SVC}.appinfo.processID`).catch(() => ff.pid) : ff.pid;
          await call("script.evaluate", { target: { context: opt }, awaitPromise: false, expression: `(() => {
            const target = ${JSON.stringify(target)};
            browser.storage.onChanged.addListener((changes, area) => {
              if (target && area === "local" && target in changes) { const t = Date.now(); while (Date.now() - t < 6000) { /* freeze the extension process */ } }
            });
            browser.runtime.sendMessage(${JSON.stringify(args)}); })()` });
          await sleep(target ? 1500 : 2500); // frozen at the boundary (or finished, for the control)
          await restart({ pid }); // hard kill, same profile
          const wrong = (await msg(opt, "unlock", { password: EXP })).ok;
          let u = await msg(opt, "unlock", { password: PW2 });
          let via = "direct";
          if (u.ok && u.result.recoverable) { u = await msg(opt, "restore", { password: PW2, confirmed: true }); via = "confirmed restore"; }
          const list = (await msg(opt, "listAccounts")).result?.accounts.map((a) => a.name) ?? null;
          const outcome = same(list, NEWN) ? "replaced" : same(list, OLDN) ? "old" : "MIXED";
          const prev = (await msg(opt, "previousStatus")).result;
          const ok = u.ok && !wrong && outcome !== "MIXED" && (outcome === "old" || (prev?.exists && prev.count === OLDN.length));
          runs.push({ killedAfter: target ?? "none (control)", outcome, via, keptPrevious: prev?.exists ? prev.count : 0, exportPasswordOpened: wrong, ok });
        }
        const byTarget = Object.fromEntries(runs.map((r) => [r.killedAfter, r.outcome]));
        record("R-2", "hard Firefox termination at the write boundaries of a replacement (after the kept copy, after the rollback copy, after the new vault, control): after the restart either the backup or the old entries, exact and in order, never mixed; the destination master password opens it; if replaced, the previous vault is kept",
          runs.every((r) => r.ok) && byTarget.vault_previous === "old" && byTarget["none (control)"] === "replaced",
          { runs });
      }
      await vaultWith([], PW2);
      await msg(opt, "importExport", { text: exportText, password: EXP, masterPassword: PW2 }); // the state C4-5 expects
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    }

    // C4-5: restoring into a vault with accounts is refused; a tampered file fails.
    const before5 = await vaultJson();
    const intoFull = await msg(opt, "importExport", { text: exportText, password: EXP, masterPassword: PW2 });
    const t = JSON.parse(exportText); t.ciphertext = (t.ciphertext[0] === "A" ? "B" : "A") + t.ciphertext.slice(1);
    await vaultWith([], PW2);
    const tampered = await msg(opt, "importExport", { text: JSON.stringify(t), password: EXP, masterPassword: PW2 });
    record("C4-5", "restore refused into a non-empty vault; a modified encrypted export fails authentication; nothing written",
      intoFull.reason === "vault-not-empty" && tampered.reason === "import-decrypt" && (await pagePlain(PW2)).length === 0,
      { intoNonEmpty: intoFull, tampered, nonEmptyVaultUnchanged: before5 !== null });

    // C4-6: empty vault and a large vault (1,000 accounts) round trip.
    const big = syntheticAccounts(1000).map(({ id, ...a }) => a);
    const e0 = await msg(opt, "exportVault", { kind: "encrypted", password: PW2, exportPassword: EXP, confirm: EXP });
    await resetVault(1000, PW2);
    const t0 = Date.now();
    const eBig = await msg(opt, "exportVault", { kind: "encrypted", password: PW2, exportPassword: EXP, confirm: EXP });
    const exportMs = Date.now() - t0;
    await vaultWith([], PW2);
    const i0 = await msg(opt, "importExport", { text: e0.result.text, password: EXP, masterPassword: PW2 });
    await vaultWith([], PW2);
    const t1 = Date.now();
    const iBig = await msg(opt, "importExport", { text: eBig.result.text, password: EXP, masterPassword: PW2 });
    const importMs = Date.now() - t1;
    const bigBack = await pagePlain(PW2);
    record("C4-6", "empty vault and 1,000-account vault: export and restore round trip identical",
      e0.result?.count === 0 && i0.result?.imported === 0 && eBig.result?.count === 1000 && iBig.result?.imported === 1000 &&
      same(bigBack, big),
      { emptyExport: e0.result?.count, bigExportMs: exportMs, bigImportMs: importMs, bigFileBytes: eBig.result?.text.length });

    // C4-7: plaintext export (warning + confirmation) and legacy totp.json (refused with a
    // list when lossy; produced when lossless).
    await vaultWith(expected);
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    clearDownloads();
    await fillExport("plain", { confirmed: false });
    const warningShown = await evalJson(opt, `async () => !document.getElementById("exportPlainFields").hidden`);
    await clickAt(opt, "#exportButton");
    await sleep(800);
    const noConfirmFiles = dlFiles().length;
    await fillExport("plain", { confirmed: true });
    await clickAt(opt, "#exportButton");
    const mPlain = await settle();
    const plainFile = await awaitDownload();
    const plain = plainFile ? JSON.parse(readFileSync(join(DL, plainFile), "utf8")) : null;
    clearDownloads();
    const legacyAllowed = await fillExport("legacy", { confirmed: true });
    const legacyList = await evalJson(opt, `async () => [...document.querySelectorAll("#legacyList li")].map((li) => li.textContent)`);
    const legacyDirect = await msg(opt, "exportVault", { kind: "legacy", password: PW, confirmed: true });
    const compatible = [{ name: "Legacy Kompatibel", secret: syntheticSecret(42), url: "example.com", algorithm: "SHA-1", digits: 6, period: 30 }];
    await vaultWith(compatible);
    await open(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    const legacyOk = await fillExport("legacy", { confirmed: true });
    await clickAt(opt, "#exportButton");
    await settle();
    const legacyFile = await awaitDownload();
    const legacy = legacyFile ? JSON.parse(readFileSync(join(DL, legacyFile), "utf8")) : null;
    record("C4-7", "plaintext export only after warning + confirmation, complete and versioned; lossy totp.json refused with the affected accounts listed; lossless totp.json produced",
      warningShown && noConfirmFiles === 0 && mPlain.kind === "ok" && plain?.format === "cta-plain" && plain.version === 1 &&
      same(plain.accounts, expected) && !legacyAllowed && legacyList.length === expected.filter((a) => !(a.algorithm === "SHA-1" && a.digits === 6 && a.period === 30)).length &&
      legacyDirect.reason === "legacy-incompatible" && legacyOk && legacyFile === "totp.json" &&
      same(legacy, { otp_list: [{ name: "Legacy Kompatibel", key: syntheticSecret(42), url: "example.com" }] }),
      { warningShown, filesWithoutConfirmation: noConfirmFiles, plainFile, legacyButtonEnabledWhenLossy: legacyAllowed,
        legacyListed: legacyList.length, legacyDirect: legacyDirect.reason, legacyFile });
    clearDownloads();

    // C4-9: restore needs a valid session and the fresh destination master password; a lock
    // while the restore runs (timed from Node, see C4-3) aborts it without writing.
    {
      await vaultWith([], PW2);
      const before = await vaultJson();
      const missing = await msg(opt, "importExport", { text: exportText, password: EXP });
      const races = [];
      // Each attempt uses a file sealed in Node with a fresh salt: Firefox's NSS caches
      // PBKDF2 results for identical input (SECURITY.md §11.7), so a file Firefox exported
      // itself would restore too fast for a lock to land inside the derivation.
      const nodeFile = async () => { const kdf = newKdf();
        return JSON.stringify(await sealExport(await deriveKey(EXP, kdf), kdf, accountsFromPortable(expected), "node")); };
      for (const delay of [20, 50, 80, 120]) {
        const restoreMsg = JSON.stringify({ cmd: "importExport", text: await nodeFile(), password: EXP, masterPassword: PW2 });
        await vaultWith([], PW2); // fresh empty destination per attempt
        const beforeAttempt = await vaultJson();
        await evalJson(opt, `async () => { const race = window.__race = { t0: performance.now() };
          race.p = browser.runtime.sendMessage(${restoreMsg}).then((r) => { race.r = r; race.at = performance.now() - race.t0; }); }`);
        await sleep(delay);
        const sent = await evalJson(opt, `async () => { const at = performance.now() - window.__race.t0;
          return { at, ok: (await browser.runtime.sendMessage({ cmd: "lock" })).ok }; }`);
        const r = await evalJson(opt, `async () => { const race = window.__race; await race.p;
          return { ok: race.r.ok, error: race.r.error, locked: race.r.result?.locked, at: race.at }; }`);
        const changed = (await vaultJson()) !== beforeAttempt;
        races.push({ delay, lockSentMs: Math.round(sent.at), restoreAnsweredMs: Math.round(r.at), ok: r.ok, error: r.error, lockedAfterWrite: r.locked, changed });
      }
      // Inside PBKDF2: must abort without writing. Every attempt: the answer is truthful
      // (success exactly when the vault was written), also when the lock came late.
      // An answer that reports the lock after the write (lockedAfterWrite) proves the lock was not
      // inside; page-side timestamps alone misclassified that on a slow ESR 140 runner.
      const inside = races.filter((r) => r.lockSentMs >= 15 && r.lockSentMs + 15 < r.restoreAnsweredMs && !r.lockedAfterWrite);
      const truthful = races.every((r) => r.ok === r.changed);
      await vaultWith([], PW2);
      const unchanged = inside.every((r) => !r.changed);
      const beforeLocked = await vaultJson();
      const lockedOut = await (async () => { await msg(opt, "lock"); return msg(opt, "importExport", { text: exportText, password: EXP, masterPassword: PW2 }); })();
      const unchangedLocked = (await vaultJson()) === beforeLocked;
      await msg(opt, "unlock", { password: PW2 });
      const fromNode = await msg(opt, "importExport", { text: await nodeFile(), password: EXP, masterPassword: PW2 });
      const nodeRestored = await pagePlain(PW2);
      record("C4-9", "restore requires the fresh destination master password; lock during the restore or a locked session aborts it without writing; a file sealed outside Firefox (Node) restores identically",
        missing.reason === "current-password" && inside.length > 0 && inside.every((r) => r.ok === false && r.error === "locked") &&
        unchanged && truthful && lockedOut.error === "locked" && unchangedLocked && fromNode.result?.imported === expected.length && same(nodeRestored, expected),
        { missingMasterPassword: missing.reason, races, attemptsInsidePbkdf2: inside.length, insideUnchanged: unchanged, truthful, lockedUnchanged: unchangedLocked,
          whileLocked: lockedOut.error, nodeFileRestored: fromNode.result?.imported });
    }

    // C4-8: native save dialog, user cancellation and download failures happen in Firefox's
    // download UI, which the extension cannot observe without the "downloads" permission.
    manualReview("C4-8", "native save dialog, cancelling it and download failures (OS dialog; Firefox download panel)",
      "headless runs use Firefox's direct-download mode; the native dialogs are verified separately on Windows by test/browser/native-dialogs.mjs (docs/evidence/phase-c4, N1-N4)");

    // C5: applying an import through the options UI (synthetic legacy fixture).
    {
      const kept = [{ name: "Vorhanden", secret: syntheticSecret(700), url: "kept.example" }];
      await vaultWith(kept);
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      const choose = (text) => evalJson(opt, `async () => { const input = document.getElementById("importFile");
        const dt = new DataTransfer(); dt.items.add(new File([${JSON.stringify(text)}], "totp.json", { type: "application/json" }));
        input.files = dt.files; input.dispatchEvent(new Event("change")); }`);
      const previewShown = () => waitFor(opt, "!document.getElementById('preview').hidden");
      // C5-1: preview, name the unnamed row, apply: appended once, existing unchanged, reminder shown
      const before1 = await pagePlain(PW);
      await choose(LEGACY_TEXT);
      await previewShown();
      const generatedShown = await evalJson(opt, `async () => { const f = document.querySelector("#preview input[type=text]");
        return { value: f.value, hint: f.parentElement.querySelector(".generated")?.textContent ?? "" }; }`);
      await evalJson(opt, `async () => { const f = document.querySelector("#preview input[type=text]"); f.value = "Benannt ✓";
        document.getElementById("importMasterPassword").value = ${JSON.stringify(PW)};
        document.getElementById("importApply").scrollIntoView({ block: "center" }); }`);
      await clickAt(opt, "#importApply");
      const m1 = await settle();
      const after1 = await pagePlain(PW);
      const names1 = Array.isArray(after1) ? after1.map((a) => a.name) : after1;
      const leak1 = await domLeaks();
      const previewGone = await evalJson(opt, `async () => document.getElementById("preview").hidden && document.getElementById("importApply").disabled`);
      record("C5-1", "import via the options UI: preview, replacement name for the unnamed entry, apply appends exactly the importable rows once; existing account unchanged; reminder to delete the file; no secrets in the page",
        m1.kind === "ok" && /totp|unverschlüsselt|unencrypted/i.test(m1.text) && same(after1.slice(0, 1), before1) &&
        same(names1, ["Vorhanden", "Example Mail", "Demo Cloud", "Padded Key", "example mail", "Short Secret", "Benannt ✓"]) && leak1 === 0 && previewGone &&
        /1/.test(generatedShown.value) && generatedShown.hint.length > 0,
        { message: m1, names: names1, domLeaks: leak1, previewClearedAfterApply: previewGone, generatedName: generatedShown });
      // C5-6 (feedback 01, findings 3 and 4): the completion message names the skipped entries,
      // the reasons are listed, and the message appears in the import section, not at the top.
      const skipped6 = await evalJson(opt, `async () => ({ open: !document.getElementById("importSkipped").hidden,
        summary: document.getElementById("importSkippedSummary").textContent,
        items: [...document.querySelectorAll("#importSkippedList li")].map((li) => li.textContent),
        top: document.getElementById("message").textContent, filled: [...document.querySelectorAll(".status")].filter((e) => e.textContent).length })`);
      record("C5-6", "import result: skipped entries counted in the message and listed with their reasons; the message is shown in the import section only",
        m1.area === "importStatus" && /5/.test(m1.text) && skipped6.open && /5/.test(skipped6.summary) && skipped6.items.length === 5 &&
        skipped6.items.some((x) => /Duplikat|duplicate/i.test(x)) && skipped6.items.filter((x) => /ungültig|invalid/i.test(x)).length === 4 &&
        skipped6.top === "" && skipped6.filled === 1, { message: m1, skipped: skipped6 });
      { // evidence screenshot: import section with its own status and the opened skipped list
        await showTabOf(opt, "#importStatus");
        const box = await evalJson(opt, `async () => { document.getElementById("importSkipped").open = true;
          const s = document.getElementById("importStatus").closest("section"); s.scrollIntoView();
          const r = s.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }`);
        const shot = await call("browsingContext.captureScreenshot", { context: opt, clip: { type: "box", x: box.x, y: box.y, width: box.w, height: box.h } });
        writeFileSync(join(OUT, "feedback01-import-status-de.png"), Buffer.from(shot.data, "base64"));
      }
      // C5-2: cancel after the preview writes nothing and the old preview cannot be applied
      await vaultWith(kept);
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      const before2 = await vaultJson();
      await choose(LEGACY_TEXT);
      await previewShown();
      const hash2 = (await msg(opt, "importPreview", { text: LEGACY_TEXT })).result; // the page's preview is replaced by this one
      await evalJson(opt, `async () => document.getElementById("importCancel").scrollIntoView({ block: "center" })`);
      await clickAt(opt, "#importCancel");
      await settle();
      const after2 = await msg(opt, "importApply", { revision: hash2.revision, fileHash: hash2.fileHash, text: LEGACY_TEXT, names: { 10: "x" }, masterPassword: PW });
      record("C5-2", "cancel after the preview: nothing written; the cancelled preview can no longer be applied",
        (await vaultJson()) === before2 && after2.error === "conflict", { applyAfterCancel: after2 });
      // C5-3: vault changed between preview and apply: conflict, nothing imported, preview cleared
      await choose(LEGACY_TEXT);
      await previewShown();
      const rev3 = (await msg(opt, "listAccounts")).result.revision;
      await msg(opt, "addAccount", { revision: rev3, account: { name: "Zwischendurch", secret: syntheticSecret(701) } });
      const before3 = await vaultJson();
      await evalJson(opt, `async () => { document.getElementById("importMasterPassword").value = ${JSON.stringify(PW)};
        document.getElementById("importApply").scrollIntoView({ block: "center" }); }`);
      await clickAt(opt, "#importApply");
      const m3 = await settle();
      const cleared3 = await evalJson(opt, `async () => document.getElementById("preview").hidden`);
      record("C5-3", "vault changed between preview and apply: conflict shown, nothing imported, a new preview is required",
        m3.kind === "error" && (await vaultJson()) === before3 && cleared3, { message: m3, previewCleared: cleared3 });
      // C5-4: fresh master password required (C5 review); a lock clears the preview in the
      // page and the cached text in the background, so the old preview cannot be reused
      await vaultWith(kept);
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      await choose(LEGACY_TEXT);
      await previewShown();
      const before4 = await vaultJson();
      const fillApply = (pw) => evalJson(opt, `async () => { document.getElementById("importMasterPassword").value = ${JSON.stringify(pw)};
        document.getElementById("importApply").scrollIntoView({ block: "center" }); }`);
      await fillApply(WRONG_PW);
      await clickAt(opt, "#importApply");
      const wrong4 = await settle();
      const kept4 = await evalJson(opt, `async () => !document.getElementById("preview").hidden && !document.getElementById("importApply").disabled && !!document.getElementById("importMasterPassword").value`);
      const unchanged4 = (await vaultJson()) === before4;
      const direct = (await msg(opt, "importPreview", { text: LEGACY_TEXT })).result;
      const noPw = await msg(opt, "importApply", { revision: direct.revision, fileHash: direct.fileHash, text: LEGACY_TEXT, names: { 10: "x" } });
      await msg(opt, "lock");
      await msg(opt, "unlock", { password: PW });
      const stale4 = await msg(opt, "importApply", { revision: direct.revision, fileHash: direct.fileHash, text: LEGACY_TEXT, names: { 10: "x" }, masterPassword: PW });
      record("C5-4", "import needs the fresh master password (wrong or missing password: error, nothing written, preview kept); after a lock the cached preview is gone and cannot be applied",
        wrong4.kind === "error" && kept4 && unchanged4 && noPw.reason === "current-password" && stale4.error === "conflict" && (await vaultJson()) === before4,
        { wrongPassword: wrong4, previewKeptPasswordCleared: kept4, vaultUnchanged: unchanged4, missingPassword: noPw.reason, staleAfterLock: stale4.error });
      // C5-5 (feedback 01, finding 1): the event page is suspended while the user reads the
      // preview; the import must still succeed (it was reported as a conflict before).
      await vaultWith(kept);
      await open(opt, "options/options.html");
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      await choose(LEGACY_TEXT);
      await previewShown();
      const startedA = (await msg(opt, "status")).result.startedAt;
      await call("browsingContext.navigate", { context: pop, url: "about:blank", wait: "complete" });
      await sleep(IDLE_MS * 3);
      const startedB = (await msg(opt, "status")).result.startedAt;
      await evalJson(opt, `async () => { const f = document.querySelector("#preview input[type=text]"); f.value = "Nach Pause";
        document.getElementById("importMasterPassword").value = ${JSON.stringify(PW)};
        document.getElementById("importApply").scrollIntoView({ block: "center" }); }`);
      await clickAt(opt, "#importApply");
      const m5 = await settle();
      const names5 = (await pagePlain(PW)).map((a) => a.name);
      record("C5-5", "event page suspended between preview and apply: the import succeeds (no false conflict); exactly the importable rows appended once",
        startedA !== startedB && m5.kind === "ok" && m5.area === "importStatus" &&
        same(names5, ["Vorhanden", "Example Mail", "Demo Cloud", "Padded Key", "example mail", "Short Secret", "Nach Pause"]),
        { eventPageRestarted: startedA !== startedB, message: m5, names: names5 });
    }
  }

  }

  // T: options tabs (#21). Synthetic entries only.
  {
    await resetVault(6);
    const tabState = () => evalJson(opt, `async () => Object.fromEntries(["entries", "vault", "general", "security", "appearance", "scanner"].map((t) => {
      const tab = document.getElementById("tab-" + t), panel = document.getElementById("panel-" + t);
      return [t, { selected: tab.getAttribute("aria-selected"), tabindex: tab.tabIndex, panelHidden: panel.hidden,
        controls: tab.getAttribute("aria-controls"), labelledby: panel.getAttribute("aria-labelledby"), role: [tab.getAttribute("role"), panel.getAttribute("role")].join("/") }];
    }))`);
    const selected = (st) => Object.entries(st).filter(([, v]) => v.selected === "true").map(([k]) => k);

    // T-1: default tab and ARIA semantics
    await call("browsingContext.navigate", { context: opt, url: BASE + "options/options.html", wait: "complete" });
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    const t1 = await tabState();
    const t1hash = await evalJson(opt, `async () => ({ hash: location.hash, list: document.getElementById("tabs").getAttribute("role"),
      label: document.getElementById("tabs").getAttribute("aria-label"), rows: document.querySelectorAll("#accounts tbody tr").length })`);
    record("T-1", "options tabs: opens on \"2FA-Einträge\"; tablist/tab/tabpanel roles, aria-selected, aria-controls, aria-labelledby, roving tabindex; only the selected panel visible",
      same(selected(t1), ["entries"]) && t1.entries.tabindex === 0 && ["vault", "general", "security", "appearance", "scanner"].every((k) => t1[k].tabindex === -1 && t1[k].panelHidden) &&
      !t1.entries.panelHidden && t1hash.list === "tablist" && !!t1hash.label &&
      Object.entries(t1).every(([k, v]) => v.role === "tab/tabpanel" && v.controls === "panel-" + k && v.labelledby === "tab-" + k) &&
      t1hash.hash === "#entries" && t1hash.rows === 6, { tabs: t1, page: t1hash });

    // T-2: keyboard operation (trusted keys) with visible focus
    const press = (...vals) => call("input.performActions", { context: opt, actions: [{ type: "key", id: "kbt",
      actions: vals.flatMap((v) => [{ type: "keyDown", value: v }, { type: "keyUp", value: v }]) }] });
    const focusInfo = () => evalJson(opt, `async () => ({ id: document.activeElement.id, visible: document.activeElement.matches(":focus-visible") })`);
    // :focus-visible is only reported while the window is active: bring the test window to the
    // front; if the operator works in another window meanwhile, the focus ring is not evaluable.
    await call("browsingContext.activate", { context: opt }).catch(() => {});
    await evalJson(opt, `async () => { document.getElementById("tab-entries").click(); document.getElementById("lockBtn").focus(); }`);
    await press("\uE004"); // Tab: from the header's lock button to the selected tab
    const reached = await focusInfo();
    const seq = [];
    for (const [label, key] of [["right", "\uE014"], ["right", "\uE014"], ["right", "\uE014"], ["right", "\uE014"], ["right", "\uE014"], ["right (wraps)", "\uE014"], ["left (wraps)", "\uE012"], ["home", "\uE011"], ["end", "\uE010"]]) {
      await press(key);
      await sleep(80);
      seq.push({ key: label, selected: selected(await tabState()), focus: await focusInfo() });
    }
    await press("\uE004"); // Tab moves from the tab into the selected panel
    const intoPanel = await evalJson(opt, `async () => document.activeElement.id`);
    const want = [["vault"], ["general"], ["security"], ["appearance"], ["scanner"], ["entries"], ["scanner"], ["entries"], ["scanner"]]; // 1.3: six tabs
    const windowActive = await evalJson(opt, `async () => document.hasFocus()`);
    const behaviour = reached.id === "tab-entries" && seq.every((x, i) => same(x.selected, want[i]) && x.focus.id === "tab-" + want[i][0]) && intoPanel === "panel-scanner";
    if (!windowActive && behaviour) notTested("T-2", "options tabs by keyboard: arrow keys, Home and End select and focus tabs (wrapping), focus visible; Tab moves into the panel",
      "selection and focus movement PASS; the focus ring is not evaluable because the test window was not the active window (operator working in parallel)");
    else record("T-2", "options tabs by keyboard: arrow keys, Home and End select and focus tabs (wrapping), focus visible; Tab moves into the panel",
      reached.id === "tab-entries" && reached.visible &&
      seq.every((x, i) => same(x.selected, want[i]) && x.focus.id === "tab-" + want[i][0] && x.focus.visible) && intoPanel === "panel-scanner",
      { reached, sequence: seq, afterTab: intoPanel });

    // T-3: the selected tab survives a reload, a save and an error; messages stay in the tab and section
    await clickAt(opt, "#tab-general");
    await call("browsingContext.reload", { context: opt, wait: "complete" });
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    const afterReload = selected(await tabState());
    await evalJson(opt, `async () => { const el = document.querySelector("[name=sort]"); el.value = "alpha";
      el.dispatchEvent(new Event("change", { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); }`);
    await waitFor(opt, `document.getElementById("behaviorStatus").textContent`); // it follows the stored value; on a slow runner later than 300 ms
    const save = await evalJson(opt, `async () => ({ text: document.getElementById("behaviorStatus").textContent, kind: document.getElementById("behaviorStatus").dataset.kind,
      stored: (await browser.storage.local.get("settings")).settings?.sort })`);
    const afterSave = selected(await tabState());
    await clickAt(opt, "#tab-vault"); // import lives in the Vault tab (1.3)
    await evalJson(opt, `async () => { const input = document.getElementById("importFile"); const dt = new DataTransfer();
      dt.items.add(new File(["{not json"], "kaputt.json", { type: "application/json" })); input.files = dt.files; input.dispatchEvent(new Event("change")); }`);
    await waitFor(opt, `document.getElementById("importStatus").dataset.kind === "error"`, 15000);
    const err3 = await evalJson(opt, `async () => ({ area: [...document.querySelectorAll(".status")].find((e) => e.textContent)?.id, visible: !document.getElementById("panel-vault").hidden })`);
    const afterError = selected(await tabState());
    await evalJson(opt, `async () => { const el = document.querySelector("[name=sort]"); el.value = "manual"; el.dispatchEvent(new Event("change", { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); }`);
    record("T-3", "options tabs: the selected tab stays after a reload, a saved setting and an error; the messages appear in the section of the action, inside the visible tab",
      same(afterReload, ["general"]) && same(afterSave, ["general"]) && save.stored === "alpha" && save.kind === "ok" && !!save.text &&
      same(afterError, ["vault"]) && err3.area === "importStatus" && err3.visible, { afterReload, save, afterSave, error: err3, afterError });

    // L-1 (R1.9): manual language selection in the General tab. German reloads the page in German
    // (the bundled messages.json loaded as a JSON module), a newly opened popup page follows, and
    // "auto" returns to the browser language. The setting is stored validated.
    {
      const pick = (v) => evalJson(opt, `async () => { const s = document.querySelector('select[name="language"]'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event("change", { bubbles: true })); }`);
      const state = (ctx) => evalJson(ctx, `async () => ({ lang: document.documentElement.lang, general: document.getElementById("tab-general")?.textContent ?? null,
        lock: document.getElementById("lock")?.getAttribute("aria-label") ?? document.getElementById("lock")?.textContent ?? null,
        choices: document.querySelectorAll('select[name="language"] option').length, stored: (await browser.storage.local.get("settings")).settings?.language ?? null })`);
      const base = await state(opt);
      await clickAt(opt, "#tab-general");
      await pick("de");
      await sleep(800);
      await waitFor(opt, "document.readyState === 'complete' && document.documentElement.lang === 'de' && document.getElementById('tab-general').textContent !== ''", 10000);
      const de = await state(opt);
      const pop = (await call("browsingContext.create", { type: "tab" })).context;
      await open(pop, "popup/popup.html");
      await waitFor(pop, "document.documentElement.lang === 'de'", 8000);
      const popDe = await state(pop);
      await call("browsingContext.close", { context: pop }).catch(() => {});
      await pick("auto");
      await sleep(800);
      await waitFor(opt, "document.readyState === 'complete' && document.documentElement.lang !== 'de' && document.getElementById('tab-general').textContent !== ''", 10000);
      const back = await state(opt);
      record("L-1", "language selection: 9 choices (automatic + 8); German applies to the options page after the reload and to a newly opened popup; automatic returns to the browser language; stored validated",
        base.choices === 9 && de.stored === "de" && de.lang === "de" && de.general === "Allgemein" && popDe.lang === "de" &&
        back.stored === "auto" && back.general === base.general && back.lang === base.lang, { base, de, popDe, back });
    }

    // QS: QR Scanner tab (1.1). Preference persistence, capability states, a remembered camera
    // refusal with explicit retry, and screen capture without the activeTab grant of a popup
    // gesture (must fail visibly; no capture tab opens).
    {
      await clickAt(opt, "#tab-scanner");
      await waitFor(opt, "!!document.getElementById('capImage').textContent && !!document.body.dataset.cameraCapability", 6000);
      const caps = () => evalJson(opt, `async () => ({ selected: document.getElementById("tab-scanner").getAttribute("aria-selected"),
        camera: document.getElementById("capCamera").textContent, screen: document.getElementById("capScreen").textContent,
        image: document.getElementById("capImage").textContent, retryHidden: document.getElementById("scanRetryCamera").hidden,
        cameraState: document.body.dataset.cameraCapability ?? null, capError: document.body.dataset.capError ?? null, focused: document.hasFocus() })`);
      const c1 = await caps();
      const before = await evalJson(opt, `async () => (await browser.storage.local.get("settings")).settings ?? {}`);
      await evalJson(opt, `async () => { const r = document.querySelector('input[name="scanMethod"][value="ask"]'); r.click(); }`);
      await waitFor(opt, `browser.storage.local.get("settings").then(({ settings }) => settings?.scanMethod === "ask")`);
      const stored = await evalJson(opt, `async () => (await browser.storage.local.get("settings")).settings`);
      record("QS-1", "QR Scanner tab: selectable by click, capability list filled (camera, screen, image), method preference saved without touching other settings",
        c1.selected === "true" && !!c1.camera && !!c1.screen && !!c1.image && stored.scanMethod === "ask" && stored.sort === (before.sort ?? "manual") && stored.autoLockMinutes === (before.autoLockMinutes ?? 15) && stored.theme === (before.theme ?? "auto"),
        { capabilities: c1, stored: { scanMethod: stored.scanMethod, sort: stored.sort } });
      // A refused camera is remembered and offered for an explicit retry only.
      await evalJson(opt, `async () => { const { settings } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, scanCameraDenied: true } }); }`);
      // A real reload: navigating to the same URL with only a hash would stay in the same document (CI run 46627607190).
      await call("browsingContext.reload", { context: opt, wait: "complete" });
      await waitFor(opt, "document.body.dataset.state === 'unlocked'");
      await waitFor(opt, "document.body.dataset.cameraCapability === 'denied'", 5000);
      const c2 = await caps();
      await clickAt(opt, "#tab-entries"); // the camera card lives in the entries tab
      const noAutoRequest = await evalJson(opt, `async () => { document.getElementById("qrLive").click(); await new Promise((r) => setTimeout(r, 300));
        return { dialogOpen: document.getElementById("liveDialog").open, status: document.getElementById("qrStatus").textContent }; }`);
      record("QS-2", "a refused camera is remembered: shown as denied, the retry button appears, and the camera is not requested again without the explicit retry",
        c2.cameraState === "denied" && c2.retryHidden === false && noAutoRequest.dialogOpen === false && !!noAutoRequest.status, { capabilities: c2, noAutoRequest });
      await evalJson(opt, `async () => { const { settings } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, scanCameraDenied: false, scanMethod: "auto" } }); }`);
      // Screen capture from a page without the popup gesture: refused with a reason, no capture tab.
      const tabsBefore = (await call("browsingContext.getTree", {})).contexts.length;
      const sc = await msg(opt, "scanCapture");
      const take = await msg(opt, "scanTake");
      const tabsAfter = (await call("browsingContext.getTree", {})).contexts.length;
      record("QS-3", "screen capture without the activeTab grant of a popup gesture: refused with a reason (screen-restricted), nothing to take, no capture tab opened",
        sc.ok === false && sc.reason === "screen-restricted" && take.ok === false && take.reason === "screen-expired" && tabsAfter === tabsBefore,
        { capture: { ok: sc.ok, reason: sc.reason }, take: { ok: take.ok, reason: take.reason }, tabsBefore, tabsAfter });
      // A real reload, so the QS-2 page state is gone (the settings page may already have this address).
      const fresh = async () => { await call("browsingContext.navigate", { context: opt, url: "about:blank", wait: "complete" });
        await call("browsingContext.navigate", { context: opt, url: BASE + "options/options.html", wait: "complete" });
        await waitFor(opt, "document.body.dataset.state === 'unlocked'"); };
      await fresh();
      // SR: repeated scans and the open settings tab (#84)
      await scanReuseChecks({ opt, record, secrets: SCAN_REUSE_SECRETS, password: PW, b: { ev: evalJson,
        tabs: async () => (await call("browsingContext.getTree", {})).contexts.filter((c) => c.url.startsWith(BASE + "options/")).map((c) => c.context),
        close: (c) => call("browsingContext.close", { context: c }),
        popup: async () => { const c = (await call("browsingContext.create", { type: "tab" })).context;
          await call("browsingContext.navigate", { context: c, url: BASE + "popup/popup.html", wait: "complete" }); return c; } } });
      await evalJson(opt, `async () => { const { accounts, revision } = (await browser.runtime.sendMessage({ cmd: "listAccounts" })).result;
        const a = accounts.find((x) => x.name === "Reuse One"); return a ? browser.runtime.sendMessage({ cmd: "deleteAccount", id: a.id, revision }) : null; }`);
      await fresh();
      // PF: messages at the field and Show/Hide in the password forms (#175)
      // Firefox does not activate a button by Enter or Space in a background tab; BiDi cannot select an extension tab.
      await evalJson(opt, `async () => { await browser.tabs.update((await browser.tabs.getCurrent()).id, { active: true }); return true; }`);
      const PFK = { Tab: "\uE004", Enter: "\uE007", Space: " " };
      const pf = { ev: (src) => evalJson(opt, src), record };
      const pfPress = (context) => (k) => call("input.performActions", { context, actions: [{ type: "key", id: "kbpf", actions: [{ type: "keyDown", value: PFK[k] }, { type: "keyUp", value: PFK[k] }] }] });
      await passwordFormChecks({ ...pf, forms: ["changeForm", "exportForm"], password: PW, press: pfPress(opt), tap: (s) => clickAt(opt, s) });
      await changeWrongPasswordCheck(pf); // leaves the vault locked
      const pfPop = (await call("browsingContext.create", { type: "tab" })).context;
      await call("browsingContext.navigate", { context: pfPop, url: BASE + "popup/popup.html", wait: "complete" });
      await evalJson(pfPop, `async () => { await browser.tabs.update((await browser.tabs.getCurrent()).id, { active: true }); return true; }`);
      await popupPasswordCheck({ ev: (src) => evalJson(pfPop, src), record, password: PW, press: pfPress(pfPop), tap: (s) => clickAt(pfPop, s) });
      await call("browsingContext.close", { context: pfPop });
      await msg(opt, "unlock", { password: PW });
      await fresh();
    }

    // T-6 (review): popup sorting lives in General → Behaviour; a change is saved and reported there
    await clickAt(opt, "#tab-general");
    const t6 = await evalJson(opt, `async () => { const sel = document.querySelector("select[name=sort]");
      const where = { panel: sel.closest("[role=tabpanel]")?.id, section: sel.closest("section")?.id, inAppearance: !!document.querySelector("#panel-appearance select[name=sort]") };
      sel.value = "revalpha"; sel.dispatchEvent(new Event("change", { bubbles: true })); await new Promise((r) => setTimeout(r, 300));
      const after = { stored: (await browser.storage.local.get("settings")).settings?.sort, status: document.getElementById("behaviorStatus").textContent,
        selected: document.querySelector("[role=tab][aria-selected=true]").id };
      sel.value = "manual"; sel.dispatchEvent(new Event("change", { bubbles: true })); await new Promise((r) => setTimeout(r, 200));
      return { ...where, ...after }; }`);
    record("T-6", "popup sorting is in General → Behaviour (not in Appearance); a change is saved and confirmed in that section; the tab does not switch",
      t6.panel === "panel-general" && t6.section === "behaviorSettings" && !t6.inAppearance && t6.stored === "revalpha" && !!t6.status && t6.selected === "tab-general", t6);

    // T-4: unsaved input survives a tab switch; password fields are cleared when their tab is left
    await clickAt(opt, "#tab-entries");
    await evalJson(opt, `async () => { const f = document.getElementById("accountForm").elements; f.name.value = "Entwurf ungespeichert"; f.url.value = "example.org"; }`);
    await evalJson(opt, `async () => { document.getElementById("changeForm").elements.current.value = "typed but not sent";
      document.getElementById("exportForm").elements.password.value = "typed but not sent"; }`);
    await clickAt(opt, "#tab-appearance");
    await clickAt(opt, "#tab-entries");
    const draft = await evalJson(opt, `async () => { const f = document.getElementById("accountForm").elements; return { name: f.name.value, url: f.url.value }; }`);
    await clickAt(opt, "#tab-security");
    await evalJson(opt, `async () => { document.getElementById("changeForm").elements.current.value = "typed in security"; }`);
    await clickAt(opt, "#tab-vault");
    await evalJson(opt, `async () => { document.getElementById("exportForm").elements.password.value = "typed in vault"; }`);
    await clickAt(opt, "#tab-entries");
    const pw = await evalJson(opt, `async () => [...document.querySelectorAll("#panel-vault input[type=password], #panel-security input[type=password]")].map((i) => i.value).filter(Boolean).length`);
    await evalJson(opt, `async () => document.getElementById("accountForm").reset()`);
    // An open import preview and its selection survive the switch to another tab and back (1.3).
    await clickAt(opt, "#tab-vault");
    await evalJson(opt, `async () => { const input = document.getElementById("importFile"); const dt = new DataTransfer();
      const entry = (name, secret) => "otpauth://totp/" + name + "?secret=" + secret;
      dt.items.add(new File([entry("Tab%20A", "${syntheticSecret(961)}") + "\\n" + entry("Tab%20B", "${syntheticSecret(962)}")], "tabs.txt", { type: "text/plain" }));
      input.files = dt.files; input.dispatchEvent(new Event("change")); }`);
    await waitFor(opt, `document.querySelectorAll("#preview tbody tr").length === 2`, 15000);
    const previewState = () => evalJson(opt, `async () => ({ shown: !document.getElementById("preview").hidden && !document.getElementById("panel-vault").hidden,
      ticked: [...document.querySelectorAll("#preview tbody input[type=checkbox]")].map((b) => b.checked) })`);
    await clickAt(opt, "#preview tbody tr:first-child input[type=checkbox]");
    const previewBefore = await previewState();
    await clickAt(opt, "#tab-general");
    await clickAt(opt, "#tab-vault");
    const previewAfter = await previewState();
    await clickAt(opt, "#importCancel");
    record("T-7", "options tabs: an open import preview and its selection are kept when the user leaves the Vault tab and returns",
      previewBefore.shown && same(previewBefore.ticked, [false, true]) && same(previewAfter, previewBefore), { previewBefore, previewAfter });
    record("T-4", "options tabs: unsaved, non-secret input is kept across tab switches; password fields of a tab are empty after leaving it",
      draft.name === "Entwurf ungespeichert" && draft.url === "example.org" && pw === 0, { draft, passwordsLeftInVaultOrSecurity: pw });

    // T-5: desktop sizes and zoom levels without horizontal overflow; screenshots of all tabs (de).
    // The viewport is set on a fresh tab before it loads the page (like the popup tab); an
    // extension page that is already loaded does not accept setViewport.
    const sizes = [];
    const sized = async (w, h, hash) => {
      const ctx = (await call("browsingContext.create", { type: "tab" })).context;
      await call("browsingContext.setViewport", { context: ctx, viewport: { width: w, height: h } });
      await call("browsingContext.navigate", { context: ctx, url: BASE + "options/options.html#" + hash, wait: "complete" });
      await waitFor(ctx, "document.body.dataset.state === 'unlocked'");
      return ctx;
    };
    for (const [w, h] of [[1024, 768], [1280, 800], [1920, 1080]]) {
      const ctx = await sized(w, h, "entries");
      for (const zoom of [1, 1.5, 2]) {
        for (const t of ["entries", "vault", "general", "security", "appearance", "scanner"]) {
          const m = await evalJson(ctx, `async () => { document.documentElement.style.zoom = "${zoom}"; document.getElementById("tab-${t}").click();
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const tabs = document.getElementById("tabs").getBoundingClientRect();
            return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, tabsVisible: tabs.width > 0 && tabs.height > 0 }; }`);
          sizes.push({ w, zoom, tab: t, ...m });
        }
      }
      await call("browsingContext.close", { context: ctx });
    }
    for (const t of ["entries", "vault", "general", "security", "appearance", "scanner"]) {
      const ctx = await sized(1280, 800, t);
      await sleep(200);
      const box = await evalJson(ctx, `async () => { const m = document.querySelector("main").getBoundingClientRect();
        return { x: m.x + scrollX, y: m.y + scrollY, w: m.width, h: Math.min(m.height, 4000) }; }`);
      const shot = await call("browsingContext.captureScreenshot", { context: ctx, origin: "document", clip: { type: "box", x: box.x, y: box.y, width: box.w, height: box.h } });
      writeFileSync(join(OUT, `tabs-${t}-de.png`), Buffer.from(shot.data, "base64"));
      await call("browsingContext.close", { context: ctx });
    }
    record("T-5", "options tabs at 1024, 1280 and 1920 px width and 100/150/200 % zoom: no horizontal overflow, tab bar visible; screenshots of all tabs",
      sizes.every((x) => x.overflow <= 0 && x.tabsVisible), { checked: sizes.length, worst: sizes.reduce((a, b) => (b.overflow > a.overflow ? b : a)) });

    // F3-1 (acceptance 0.9.3): with websites, long URLs and long names the four row actions
    // stay on one line and right-aligned in every row (1024-1920 px at 100-200 % zoom and a
    // 480 px window); below 400 px they may wrap; never a horizontal scroll bar. The compact
    // move buttons keep their accessible names.
    await resetVault(0);
    let rev = (await msg(opt, "listAccounts")).result.revision;
    for (const [i, a] of [["Kurz", "example.com"],
      ["Ein sehr langer Kontoname zur Prüfung der Zeilenumbrüche in der Liste", "https://anmeldung.sehr-lange-subdomain.beispiel-unternehmen-mit-langem-namen.example/pfad/zur/anmeldung?weiter=ja"],
      ["Ohne Website", ""], ["Mittel", "accounts.example.org"]].entries()) {
      const r = await msg(opt, "addAccount", { revision: rev, account: { name: a[0], url: a[1], secret: syntheticSecret(930 + i) } });
      if (!r.ok) throw new Error("F3-1 seed: " + JSON.stringify(r));
      rev = r.result.revision;
    }
    const layout = [];
    const measure = (ctx, zoom) => evalJson(ctx, `async () => { document.documentElement.style.zoom = "${zoom}";
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const rows = [...document.querySelectorAll("#accounts td.actions")].map((td) => { const b = [...td.querySelectorAll("button")].map((x) => x.getBoundingClientRect());
        return { buttons: b.length, oneLine: b.every((r) => Math.abs(r.top - b[0].top) < 2), right: Math.round(b.at(-1).right) }; });
      return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, rows: rows.length,
        oneLine: rows.every((r) => r.oneLine && r.buttons === 5), aligned: new Set(rows.map((r) => r.right)).size === 1,
        names: [...document.querySelectorAll("#accounts tr:first-child td.actions button")].map((b) => b.getAttribute("aria-label")) }; }`);
    for (const [w, h, zooms, wrapAllowed] of [[1024, 768, [1, 1.5, 2], false], [1280, 800, [1, 1.5, 2], false], [1920, 1080, [1, 2], false], [480, 800, [1], false], [360, 740, [1], true]]) {
      const ctx = await sized(w, h, "entries");
      for (const zoom of zooms) layout.push({ w, zoom, wrapAllowed, ...(await measure(ctx, zoom)) });
      if (w === 1280) {
        await evalJson(ctx, `async () => { document.documentElement.style.zoom = "1"; }`);
        const box = await evalJson(ctx, `async () => { const m = document.getElementById("accounts").getBoundingClientRect(); return { x: m.x + scrollX, y: m.y + scrollY, w: m.width, h: m.height }; }`);
        const shot = await call("browsingContext.captureScreenshot", { context: ctx, origin: "document", clip: { type: "box", x: box.x, y: box.y, width: box.w, height: box.h } });
        writeFileSync(join(OUT, "f31-accounts-de.png"), Buffer.from(shot.data, "base64"));
      }
      await call("browsingContext.close", { context: ctx });
    }
    const names = layout[0].names;
    const [fav, up, down] = await evalJson(opt, `async () => ["favorite", "moveUp", "moveDown"].map((k) => browser.i18n.getMessage(k))`); // UI language of the run (de locally, en in CI)
    record("F3-1", "account rows with websites, long URLs and long names: the five actions (1.2 U1: star, ↑, ↓, edit, delete) stay on one line and right-aligned in every row at 1024/1280/1920 px and 100-200 % zoom and at 480 px; no horizontal overflow (360 px may wrap); move buttons are named per entry",
      layout.every((l) => l.overflow <= 0 && l.rows === 4 && (l.wrapAllowed || (l.oneLine && l.aligned))) &&
      names[0] === `${fav}: Kurz` && names[1] === `${up}: Kurz` && names[2] === `${down}: Kurz`, { layout, names });
  }

  // C6.3/C6.5: release checks that can run without a person (issues #2–#6 stay open; these
  // are supporting evidence, not a substitute for the manual checks).
  {
    const WIDGET = `${EXT_ID.toLowerCase().replace(/[^a-z0-9_-]/g, "_")}-browser-action`;
    if (!CHROME_OK) {
      notTested("C6-1", "toolbar button placed in the navigation toolbar by default (issue #6)", NO_CHROME);
      notTested("C6-2", `default shortcut ${SHORTCUT} registered for the popup and free in Firefox (issue #6, F3-2)`, NO_CHROME);
    } else {
      // CustomizableUI is a global of every browser window (its module path differs between versions).
      const placement = await evalJson(chromeTop, `async () => ${SVC}.wm.getMostRecentWindow("navigator:browser")
        .CustomizableUI.getPlacementOfWidget(${JSON.stringify(WIDGET)})`).catch((e) => ({ error: String(e) }));
      record("C6-1", "toolbar button placed in the navigation toolbar by default (issue #6, supporting evidence)",
        placement?.area === "nav-bar", { widget: WIDGET, placement });
      // F3-2: 0.9.3's Alt+Shift+A opened the "Ansicht" menu in German Firefox (menu access key),
      // which the old check of <key> elements alone did not see. Now: no Firefox key, no menu
      // access key of this UI language, no AltGr; on a visible Windows desktop the key is also
      // pressed natively (German and US layout) and must open the popup and nothing else.
      const bindings = await readBindings(evalJson, chromeTop);
      const cmds = await evalJson(opt, "async () => browser.commands.getAll()");
      const ours = cmds.find((c) => c.name === "_execute_action");
      const clash = conflicts(bindings, SHORTCUT);
      const pressed = {};
      if (process.platform === "win32" && !HEADLESS) {
        for (const [name, id] of Object.entries(LAYOUTS)) pressed[name] = await pressNative(evalJson, chromeTop, SHORTCUT, id).catch((e) => ({ error: e.message }));
      }
      const pressedOk = Object.values(pressed).every(opensPopupOnly);
      record("C6-2", `default shortcut ${SHORTCUT} registered for the popup; no Firefox shortcut, menu access key (UI language ${bindings.locale}) or AltGr uses it${Object.keys(pressed).length ? "; pressed natively with German and US layout it opens the popup and nothing else" : ""} (issue #6, F3-2; other add-ons and OS shortcuts need the manual check)`,
        ours?.shortcut === SHORTCUT && clash.free && pressedOk, { command: ours, ...clash, menus: bindings.menus, pressed });
    }
    // Final sweep after every flow of this run (setup, imports, exports, restores, password
    // changes, crashes): no synthetic secret or test password in persistent or session storage.
    const local = await evalJson(opt, "async () => JSON.stringify(await browser.storage.local.get())");
    const sessionKeys = await evalJson(opt, "async () => { const s = await browser.storage.session.get(); return { keys: Object.keys(s), sessionFields: s.session ? Object.keys(s.session).sort() : null }; }");
    const sessionText = await evalJson(opt, "async () => JSON.stringify(await browser.storage.session.get())");
    const found = [...leaks(local), ...leaks(sessionText)];
    const plaintextFields = /"(secret|accounts|otp_list)"s*:/.test(local);
    record("C6-3", "after all flows of the run: no synthetic secret or password in storage.local or storage.session; no plaintext account fields; session holds only the key record",
      found.length === 0 && !plaintextFields && sessionKeys.keys.every((k) => k === "session"),
      { leaks: found.length, plaintextAccountFields: plaintextFields, session: sessionKeys, localBytes: local.length });
  }

  evidence.finalPasswordIsPW = current === PW;

  evidence.layouts = layouts;
} catch (e) {
  evidence.fatal = e.stack;
  // #75: when and after which check the run stopped (delivery errors are in evidence.delivery, #31).
  evidence.fatalContext = { failedAfterMs: Date.now() - Date.parse(evidence.startedAt), lastCheck: results.at(-1)?.id ?? null, results: results.length };
  console.log(e.stack);
  console.log(`fatal after ${evidence.fatalContext.failedAfterMs} ms, last check ${evidence.fatalContext.lastCheck}`);
} finally {
  await collectGuard();
  evidence.delivery = { guarded: guardRuns.length > 0, errors: deliveryLog, suspensionsCancelled: guardRuns.flatMap((r) => r.cancels) };
  console.log(`delivery (#31): ${deliveryLog.length} delivery error(s); ${evidence.delivery.suspensionsCancelled.length} event page suspension(s) cancelled while a message was in flight${evidence.delivery.guarded ? "" : " (guard unavailable)"}`);
  evidence.finishedAt = new Date().toISOString();
  try { await ff.close(); } catch { /* browser already gone */ }
  rmSync(DL, { recursive: true, force: true });
}

evidence.results = results;
evidence.environment = { platform: process.platform, arch: process.arch, node: process.version, headless: HEADLESS };
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "browser-results.json"), JSON.stringify(evidence, null, 2) + "\n");
const failed = results.filter((r) => r.verdict === "FAIL").length;
const manual = results.filter((r) => r.verdict === "MANUAL").length;
const untested = results.filter((r) => r.verdict === "NOT_TESTED").length;
console.log(`${results.length - failed - manual - untested}/${results.length} passed, ${manual} manual, ${untested} not tested, ${failed} failed${evidence.fatal ? " (fatal error)" : ""}`);
process.exit(failed || evidence.fatal ? 1 : 0);
