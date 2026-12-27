// Firefox for Android feasibility smoke test (1.1-B3, phase 1). Runs on a CI runner with an
// Android emulator and Firefox for Android installed; drives it through geckodriver (Marionette
// over ADB) and WebDriver BiDi. Synthetic data only. Informational CI job, but security-critical
// checks gate the run (report.mjs rules: FAIL, ERROR, critical NOT_TESTED or missing → exit 1).
// Env: GECKODRIVER (path), ANDROID_SERIAL (default emulator-5554), FENIX_PACKAGE
// (default org.mozilla.firefox), RESULTS_DIR (default test/android/results).
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { totp } from "../../src/lib/totp.js";
import { decodeBase32 } from "../../src/lib/base32.js";
import { syntheticSecret } from "../helpers/fixtures.mjs";
import { rdpConnect } from "./rdp.mjs";
import { passwordFormChecks, changeWrongPasswordCheck, popupPasswordCheck } from "../helpers/password-form-checks.mjs";
import { mobileQrChecks, scaleChecks, revealChecks, keyboardChecks, noSecretsIn, LONG_NAME } from "./mobile-qr.mjs";
import { kdfProbe } from "./kdf-probe.mjs";
import { liveCameraProbe } from "./live-camera-probe.mjs";
import { startScanPage, screenScanCheck, SCAN_PAGE_URL } from "./screen-scan.mjs";
import { scanRoutes, CARD_SECRETS } from "./scan-routes.mjs";
import { sharedVaultChecks, SHARED_SECRETS } from "./shared-vault.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const GD = process.env.GECKODRIVER ?? "geckodriver";
const SERIAL = process.env.ANDROID_SERIAL ?? "emulator-5554";
const PKG = process.env.FENIX_PACKAGE ?? "org.mozilla.firefox";
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/android/results");
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const UUID = "7a2d3b8f-1c4e-4f6a-9b0d-2e3f4a5b6c7d";
const BASE = `moz-extension://${UUID}/`;
const PW = "Synthetic-Android-Master-2026";
// Synthetic secrets of this run: checked against logs and results at the end (Q-nolog).
const SECRETS = { qr: [21, 22, 23, 24].map(syntheticSecret), extra: [11, 12, 13, 14, 15, 16].map(syntheticSecret) };
const SEALED_SECRET = syntheticSecret(31);
const SCREEN_SECRET = syntheticSecret(41);
const scanPage = await startScanPage(SCREEN_SECRET); // local synthetic QR page for the screen-scan and launch-path checks
const ALL_SECRETS = [SCREEN_SECRET, syntheticSecret(1), ...SECRETS.qr, ...SECRETS.extra, SEALED_SECRET, PW, "Synthetic-Sealed-Outside-2026", ...CARD_SECRETS, ...SHARED_SECRETS];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const CRITICAL = ["A-install", "A-setup", "A-totp", "A-key", "A-lock", "Q-image", "Q-confirm", "Q-cancel", "Q-reject", "Q-storage", "Q-nolog", "K-derive", "K-store",
  "V-create", "V-auto", "V-background", "V-offline", "V-order", "V-notice", "V-deleted", "V-edited", "V-password", "V-password-phone", "V-stop"];
// Same rules as the Chromium harness (B2, test/chromium/report.mjs; kept separate until both are merged):
// FAIL, ERROR, or a critical check that is NOT_TESTED or missing fails the run.
const environment = () => process.env.GITHUB_ACTIONS
  ? { kind: "ci", label: `GitHub Actions, ${process.env.RUNNER_OS} emulator`, isolated: true, run: process.env.GITHUB_RUN_ID ?? null }
  : { kind: "local", label: process.env.CTA_TEST_ENV ?? "local", isolated: process.env.CTA_TEST_ISOLATED === "1" };
function gate(r, critical) {
  const by = new Map(r.checks.map((c) => [c.id, c]));
  for (const c of r.checks) if (c.verdict === "FAIL") c.cause = "product: the check condition failed";
    else if (c.verdict === "ERROR") c.cause = "infrastructure: harness error";
    else if (c.verdict === "NOT_TESTED") c.cause = `infrastructure: not measurable (${c.details?.why ?? "no reason"})`;
  const failures = r.checks.filter((c) => c.verdict === "FAIL").map((c) => c.id), errors = r.checks.filter((c) => c.verdict === "ERROR").map((c) => c.id);
  const criticalNotTested = critical.filter((id) => by.get(id)?.verdict === "NOT_TESTED"), criticalMissing = critical.filter((id) => !by.has(id));
  return { pass: !failures.length && !errors.length && !criticalNotTested.length && !criticalMissing.length, failures, errors, criticalNotTested, criticalMissing };
}
const results = { startedAt: new Date().toISOString(), environment: environment(), suite: "android-smoke", checks: [], versions: {} };
const record = (id, name, pass, details = {}) => { const verdict = pass ? "PASS" : "FAIL"; results.checks.push({ id, name, verdict, details }); console.log(`${verdict.padEnd(10)} ${id} ${name} ${JSON.stringify(details).slice(0, 300)}`); };
const info = (id, name, details) => { results.checks.push({ id, name, verdict: "INFO", details }); console.log(`INFO       ${id} ${JSON.stringify(details).slice(0, 300)}`); };
const notTested = (id, name, why) => { results.checks.push({ id, name, verdict: "NOT_TESTED", details: { why } }); console.log(`NOT_TESTED ${id} ${name} (${why})`); };
// Bounded: a blocking adb call would also block the watchdog timer (run 46668044876 hung 20 min).
const adb = (...a) => (spawnSync("adb", ["-s", SERIAL, ...a], { encoding: "utf8", timeout: 60_000 }).stdout ?? "").trim();

// Versions of the device under test
results.versions.android = adb("shell", "getprop", "ro.build.version.release");
results.versions.androidSdk = adb("shell", "getprop", "ro.build.version.sdk");
results.versions.image = adb("shell", "getprop", "ro.build.fingerprint");
results.versions.fenix = (adb("shell", "dumpsys", "package", PKG).match(/versionName=(\S+)/) ?? [])[1] ?? null;
results.versions.geckodriver = spawnSync(GD, ["--version"], { encoding: "utf8" }).stdout.split("\n")[0];

// Package: the android build target, zipped by web-ext (no signing)
const b = spawnSync(process.execPath, [join(root, "scripts/build-targets.mjs"), "android"], { encoding: "utf8" });
if (b.status !== 0) throw new Error("build failed: " + b.stderr);
const xpiDir = join(OUT, "xpi");
const w = spawnSync(process.execPath, [join(root, "node_modules/web-ext/bin/web-ext.js"), "build", "--source-dir", join(root, "dist/targets/android"),
  "--artifacts-dir", xpiDir, "--filename", "cta-android.zip", "--overwrite-dest"], { encoding: "utf8" });
if (w.status !== 0) throw new Error("web-ext build failed: " + (w.stderr || w.stdout));
const xpiB64 = readFileSync(join(xpiDir, "cta-android.zip")).toString("base64");

// geckodriver + BiDi. --allow-system-access: BiDi evaluation in extension pages needs it (run 11:
// "System access is required"; run 12: not settable as a capability). The desktop suite sets the
// same through MOZ_REMOTE_ALLOW_SYSTEM_ACCESS (test/browser/bidi.mjs). Automation only, emulator profile.
const gdLog = [];
const gd = spawn(GD, ["--port", "4444", "--websocket-port", "9222", "--allow-hosts", "127.0.0.1", "localhost", "--allow-system-access"], { stdio: ["ignore", "pipe", "pipe"] });
gd.stdout.on("data", (d) => gdLog.push(d.toString())); gd.stderr.on("data", (d) => gdLog.push(d.toString()));
let ws, nextId = 0; const pending = new Map();
const call = (method, params = {}) => new Promise((res, rej) => {
  const id = ++nextId;
  const t = setTimeout(() => { pending.delete(id); rej(new Error(`${method}: no answer within 90 s`)); }, 90_000);
  pending.set(id, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); }, method });
  ws.send(JSON.stringify({ id, method, params }));
});
const evalIn = async (ctx, expr) => {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(async () => JSON.stringify(await (${expr})))()` });
  if (r.type === "exception") throw new Error(r.exceptionDetails?.text ?? "exception");
  return JSON.parse(r.result.value);
};

const watchdog = setTimeout(() => { results.checks.push({ id: "ERR", name: "watchdog", verdict: "ERROR", details: { message: "run exceeded 20 minutes" } }); finish(); }, 20 * 60_000);
watchdog.unref();
let finished = false;
function finish() {
  if (finished) return; finished = true;
  results.finishedAt = new Date().toISOString();
  results.gate = gate(results, CRITICAL);
  writeFileSync(join(OUT, "android-smoke.json"), JSON.stringify(results, null, 2) + "\n");
  writeFileSync(join(OUT, "geckodriver.log"), gdLog.join(""));
  const c = (v) => results.checks.filter((x) => x.verdict === v).length;
  console.log(`\n${c("PASS")} PASS, ${c("FAIL") + c("ERROR")} FAIL/ERROR, ${c("NOT_TESTED")} NOT_TESTED; gate ${results.gate.pass ? "PASS" : "FAIL"}; versions ${JSON.stringify(results.versions)}`);
  try { gd.kill(); } catch { /* gone */ }
  process.exit(results.gate.pass ? 0 : 1);
}

// Android UI helpers (uiautomator). Buttons are matched by their exact visible text or
// content description, never by fixed coordinates; only dismissive answers are listed (never
// "Set as default browser", "Sign in" or "Allow"). "Continue" accepts the first-run screen of the
// disposable test profile (terms-of-use notice, run 7); the emulator holds synthetic data only.
const DISMISS = ["OK", "Okay", "Got it", "Not now", "Skip", "Maybe later", "No thanks", "Close", "Dismiss", "Don't allow", "Don’t allow", "Continue without signing in", "Continue", "Cancel"];
// A label is an exact text (case-insensitive) or a RegExp tested against text and description.
const same = (n, labels) => labels.some((d) => d instanceof RegExp ? d.test(n.text) || d.test(n.desc)
  : n.text.trim().toLowerCase() === d.toLowerCase() || n.desc.trim().toLowerCase() === d.toLowerCase());
const tapNode = (n) => { const [x1, y1, x2, y2] = n.bounds.match(/\d+/g).map(Number); adb("shell", "input", "tap", String(Math.round((x1 + x2) / 2)), String(Math.round((y1 + y2) / 2))); };
let dumpNo = 0;
const saveDump = (label) => { try { writeFileSync(join(OUT, `ui-${++dumpNo}-${label}.xml`), adb("shell", "cat", "/sdcard/cta-ui.xml")); } catch { /* diagnostics only */ } };
// Taps the first node whose exact text or description is one of the labels; swipes up between tries.
// last: tap the lowest match (Beta 162 lists "Compact TOTP Authenticator" first as the subtitle of
// the "Extensions" row, which collapses the list, then as the entry itself; run 46740082415).
async function tapLabel(labels, stage, scrolls = 0, last = false) {
  for (let i = 0; i <= scrolls; i++) {
    // Late first-run screens and system dialogs (run 8: "Set Firefox as your default browser app?",
    // then "Not now") are dismissed first; at most 6 per call.
    for (let d = 0; d < 6; d++) {
      const nodes = uiNodes();
      if (nodes.some((n) => same(n, labels))) break;
      const block = nodes.find((n) => same(n, DISMISS) && n.bounds);
      if (!block) break;
      tapNode(block); console.log(`UI         ${stage}: dismissed "${block.text || block.desc}" (${block.id || block.cls})`); await sleep(1500);
    }
    const hits = uiNodes().filter((n) => same(n, labels) && n.bounds), hit = last ? hits.at(-1) : hits[0];
    if (hit) {
      tapNode(hit); console.log(`UI         ${stage}: tapped "${hit.text || hit.desc}" (${hit.id || hit.cls})`); await sleep(1200);
      // Beta 162 (run 46742528106): a tap during the menu animation was ignored; the menu stayed open.
      if (last && uiNodes().some((n) => n.desc === "Manage extensions" && n.bounds)) { await sleep(1500); tapNode(hit); console.log(`UI         ${stage}: tapped again`); await sleep(1500); }
      return { stage, text: hit.text || hit.desc, id: hit.id };
    }
    if (i < scrolls) { adb("shell", "input", "swipe", "540", "1800", "540", "700", "300"); await sleep(600); }
  }
  const label = stage.replace(/\W+/g, "-");
  saveDump(label); shot(`not-found-${label}`);
  return { stage, notFound: true };
}
let shotNo = 0;
function shot(label) {
  try { const r = spawnSync("adb", ["-s", SERIAL, "exec-out", "screencap", "-p"], { maxBuffer: 64 * 1024 * 1024, timeout: 60_000 }); if (r.stdout?.length) writeFileSync(join(OUT, `screen-${String(++shotNo).padStart(2, "0")}-${label}.png`), r.stdout); } catch { /* diagnostics only */ }
}
function uiNodes() {
  // Bounded on the device: a dump that waits for an idle screen (document picker) wedged adb and
  // with it the BiDi forward (run 46672466858: logcat and screencap empty, getTree no answer).
  adb("shell", "rm -f /sdcard/cta-ui.xml; timeout 15 uiautomator dump /sdcard/cta-ui.xml >/dev/null 2>&1 || pkill -f uiautomator");
  const xml = adb("shell", "cat", "/sdcard/cta-ui.xml");
  const attr = (n, a) => { const i = n.indexOf(` ${a}="`); return i < 0 ? "" : n.slice(i + a.length + 3, n.indexOf('"', i + a.length + 3)); };
  return [...xml.matchAll(/<node [^>]*>/g)].map(([n]) => ({ text: attr(n, "text"), desc: attr(n, "content-desc"), id: attr(n, "resource-id"), cls: attr(n, "class"), bounds: attr(n, "bounds"), clickable: attr(n, "clickable") === "true" }));
}
// R-cam mode B (rcam-diag run 47184912954): with Firefox in the background, Android's cached-apps
// freezer froze it about 10 s later and BiDi stopped answering. Before phases that need BiDi or the
// UI, Firefox is brought back to the front through its launcher intent (resumes the existing task,
// opens no page). Every use is recorded in results.foreground.
const topActivity = () => { const a = adb("shell", "dumpsys", "activity", "activities"); return (a.match(/topResumedActivity[^\n]*?\{[^}]*?\s(\S+\/\S+)/) ?? a.match(/mResumedActivity[^\n]*?\s(\S+\/\S+)/) ?? [])[1] ?? "unknown"; };
async function ensureForeground(stage) {
  const before = topActivity();
  if (before.startsWith(PKG)) return false;
  adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1");
  await sleep(1500);
  (results.foreground ??= []).push({ stage, before, after: topActivity() });
  console.log(`UI         ${stage}: Firefox was not in front (${before}); brought to the front`);
  return true;
}
async function dismissUi(stage) {
  const taps = [];
  for (let round = 0; round < 8; round++) {
    let nodes;
    try { nodes = uiNodes(); } catch (e) { taps.push({ stage, error: e.message }); break; }
    const hit = nodes.find((n) => same(n, DISMISS) && n.bounds);
    if (!hit) break;
    shot(`before-tap-${round}`);
    tapNode(hit);
    taps.push({ stage, text: hit.text || hit.desc, id: hit.id, cls: hit.cls });
    console.log(`UI         ${stage}: tapped "${hit.text || hit.desc}" (${hit.id || hit.cls})`);
    await sleep(1500);
  }
  if (taps.length) shot(`after-dismiss-${stage.replace(/\W+/g, "-")}`);
  return taps;
}
// Firefox remote debugging protocol over ADB (the route web-ext run -t firefox-android and
// about:debugging use). Firefox for Android opened no socket from the profile pref alone (run 7);
// its own setting "Remote debugging via USB" controls it, so the setting is switched on through
// the Settings screen by visible text, as Mozilla's documentation describes. Only asks the
// extension to open its own options page.
const findSocket = () => adb("shell", "cat", "/proc/net/unix").split("\n").map((l) => l.trim().split(/\s+/).pop()).find((p) => p?.endsWith(`${PKG}/firefox-debugger-socket`)) ?? null;
async function enableRemoteDebugging() {
  const steps = results.navigation.remoteDebuggingSteps = [];
  steps.push(await tapLabel(["Menu", "Main menu", "More options", "Open menu"], "open the browser menu"));
  steps.push(await tapLabel(["Settings"], "open Settings", 3));
  steps.push(await tapLabel(["Remote debugging via USB"], "switch on remote debugging via USB", 15));
  shot("remote-debugging-setting");
  // BACK only while a settings screen is visible: a BACK too many sends Firefox to the home screen,
  // where Android's cached-apps freezer stops it (R-cam mode B, run 47184912954).
  for (let i = 0; i < 3 && uiNodes().some((n) => n.text === "Remote debugging via USB" || n.text === "Settings"); i++) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(800); }
  await ensureForeground("after remote-debugging setting");
}
// Switches remote debugging on if needed and forwards the socket to tcp:6111; returns the socket.
async function rdpForward() {
  let socket = findSocket();
  if (!socket) { results.navigation ??= {}; await enableRemoteDebugging(); for (let i = 0; i < 20 && !socket; i++) { socket = findSocket(); if (!socket) await sleep(500); } }
  if (!socket) throw new Error("no firefox-debugger-socket on the device (remote debugging setting not reached or not effective)");
  const spec = socket.startsWith("@") ? `localabstract:${socket.slice(1)}` : `localfilesystem:${socket}`;
  adb("forward", "tcp:6111", spec);
  return socket;
}
async function rdpOpenOptions() {
  results.navigation.rdpSocket = await rdpForward();
  // Firefox 160 has no descriptor getTarget (run 9); the current DevTools route is the watcher.
  const rdp = await rdpConnect(6111);
  const info = results.navigation.rdp = {};
  try {
    const greeting = await rdp.waitFor((p) => p.from === "root", 10_000);
    info.server = greeting.applicationType ?? null;
    const { addons } = await rdp.request("root", "listAddons");
    const addon = addons.find((a) => a.id === EXT_ID);
    if (!addon) throw new Error("extension not listed over RDP");
    const w = await rdp.request(addon.actor, "getWatcher", { isServerTargetSwitchingEnabled: true });
    const watcher = w.actor ?? w.watcher?.actor;
    if (!watcher) throw new Error("no watcher actor: " + Object.keys(w).join(","));
    const m = rdp.mark();
    await rdp.request(watcher, "watchTargets", { targetType: "frame" });
    await sleep(500);
    const targets = () => rdp.since(m).filter((p) => p.type === "target-available-form").map((p) => p.target);
    let t = targets().find((x) => x.url?.startsWith(BASE));
    if (!t) {
      // Run 10: only the DevTools fallback document was listed: the event page was suspended after
      // idle. Reloading the extension through its descriptor (as web-ext does) starts the
      // background page again; the watcher reports the new target.
      info.reloaded = true;
      await rdp.request(addon.actor, "reload");
      t = await rdp.waitFor((p) => p.type === "target-available-form" && p.target?.url?.startsWith(BASE), 20_000, m).then((p) => p.target).catch(() => null);
    }
    info.targets = targets().map((x) => x.url);
    if (!t?.consoleActor) throw new Error("no extension frame target with a console actor");
    const m2 = rdp.mark();
    const r = await rdp.request(t.consoleActor, "evaluateJSAsync", { text: `browser.tabs.create({ url: browser.runtime.getURL("options/options.html") }).then(() => "opened")` });
    const ev = await rdp.waitFor((p) => p.type === "evaluationResult" && p.resultID === r.resultID, 15_000, m2);
    info.evaluation = ev.exceptionMessage ?? (typeof ev.result === "string" ? ev.result : ev.result?.type ?? "done");
    await sleep(1500);
  } finally {
    rdp.close();
  }
}
async function waitReady(ctx) {
  for (let i = 0; i < 40; i++) {
    const s = await evalIn(ctx, `Promise.resolve(document.readyState === "complete" && !!document.body?.dataset.state)`).catch(() => false);
    if (s) return;
    await sleep(250);
  }
}

try {
  for (let i = 0; i < 40; i++) { try { await fetch("http://127.0.0.1:4444/status"); break; } catch { await sleep(250); } }
  const created = await (await fetch("http://127.0.0.1:4444/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ capabilities: { alwaysMatch: {
    webSocketUrl: true, acceptInsecureCerts: true, // the shared vault check has a certificate made for the run
    "moz:firefoxOptions": { androidPackage: PKG, androidDeviceSerial: SERIAL,
      prefs: { "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }),
        // test profile only: enables the remote-debugging socket (fallback route to the extension page)
        "devtools.debugger.remote-enabled": true, "devtools.debugger.prompt-connection": false,
        "extensions.webextOptionalPermissionPrompts": false } }, // shared vault: no native prompt (device check)
  } } }) })).json();
  if (!created.value?.capabilities) throw new Error("session: " + JSON.stringify(created.value).slice(0, 500));
  results.versions.browser = `${created.value.capabilities.browserName} ${created.value.capabilities.browserVersion} (${created.value.capabilities.platformName})`;
  ws = new WebSocket(created.value.capabilities.webSocketUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (m) => { const msg = JSON.parse(m.data); const p = pending.get(msg.id); if (!p) return; pending.delete(msg.id); msg.type === "error" ? p.rej(new Error(`${p.method}: ${msg.error} ${msg.message}`)) : p.res(msg.result); };

  // A-install: temporary install of the unsigned package
  let installed = null;
  try { installed = await call("webExtension.install", { extensionData: { type: "base64", value: xpiB64 } }); } catch (e) { installed = { error: e.message }; }
  record("A-install", "CTA installs temporarily in Firefox for Android (BiDi webExtension.install, base64 package)", installed?.extension === EXT_ID, installed);
  if (installed?.extension !== EXT_ID) throw new Error("install failed");

  // Reaching an extension page. BiDi on Firefox for Android refuses to navigate a tab to a
  // moz-extension URL ("not allowed in this context", runs 4 and 5), and run 5 showed the first-run
  // screen and the "extension added" dialog covering the app. Order: dismiss that UI by its exact
  // button text, then a tab the extension opened, a VIEW intent, a new BiDi tab, and last the
  // documented remote-debugging route (the RDP socket web-ext and about:debugging use): the
  // extension is asked to open its own options page with tabs.create. Every step is recorded.
  results.navigation = { attempts: [] };
  const attempt = (how, outcome) => { results.navigation.attempts.push({ how, outcome }); console.log(`NAV        ${how}: ${outcome}`); };
  results.uiDismissed = await dismissUi("after install");
  const findOwn = async (tries) => {
    for (let i = 0; i < tries; i++) {
      const { contexts } = await call("browsingContext.getTree", {});
      const own = contexts.find((c) => c.url.startsWith(BASE));
      if (own) return own.context;
      await sleep(250);
    }
    return null;
  };
  let ctx = await findOwn(8), method = null;
  attempt("tab opened by the extension", ctx ? "found" : "none");
  if (ctx) method = "tab opened by the extension";
  if (!ctx) {
    adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", BASE + "options/options.html", PKG);
    await sleep(1500);
    results.uiDismissed.push(...await dismissUi("after VIEW intent"));
    ctx = await findOwn(20);
    attempt("Android VIEW intent", ctx ? "found" : "no moz-extension context appeared");
    if (ctx) method = "Android VIEW intent";
  }
  if (!ctx) {
    const tab = await call("browsingContext.create", { type: "tab" });
    try { await call("browsingContext.navigate", { context: tab.context, url: BASE + "options/options.html", wait: "complete" }); ctx = tab.context; method = "new BiDi tab"; attempt("new BiDi tab", "navigated"); }
    catch (e) { attempt("new BiDi tab", e.message); }
  }
  if (!ctx) {
    try { await rdpOpenOptions(); ctx = await findOwn(40); attempt("remote debugging protocol: tabs.create in the extension", ctx ? "found" : "no moz-extension context appeared"); if (ctx) method = "remote debugging protocol (extension opened its options page)"; }
    catch (e) { attempt("remote debugging protocol: tabs.create in the extension", e.message); }
  }
  shot("after-navigation");
  if (!ctx) throw new Error("no extension page reachable on Android (all routes tried, see results.navigation)");
  results.navigation.method = method;
  const loaded = await evalIn(ctx, `Promise.resolve(location.pathname)`).catch(() => null);
  if (loaded !== "/options/options.html") await call("browsingContext.navigate", { context: ctx, url: BASE + "options/options.html", wait: "complete" }).catch((e) => { results.navigation.reload = e.message; });
  await waitReady(ctx);
  const msg = (cmd, a = {}) => evalIn(ctx, `browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`);

  // A-ui: options page renders (fresh install shows setup)
  const ui = await evalIn(ctx, `Promise.resolve({ state: document.body.dataset.state, locked: document.body.dataset.locked, title: document.title })`);
  record("A-ui", "options page opens and shows the setup state", ui.state === "locked" && ui.locked === "setup", ui);

  // PF (#175): Firefox for Android shows no message of its own for an invalid form; CTA's must appear.
  const pf = { ev: (src) => evalIn(ctx, `(${src})()`), record };
  const pfRun = async (id, fn) => { try { await fn(); } catch (e) { record(id, "#175: password form checks", false, { error: e.message }); } };
  await pfRun("PF-setupForm", () => passwordFormChecks({ ...pf, forms: ["setupForm"], password: PW }));

  // A-setup and A-totp
  const st = await msg("setup", { password: PW, confirm: PW });
  const secret = syntheticSecret(1);
  const add = st.ok ? await msg("addAccount", { revision: 1, account: { name: "Android synthetic", secret } }) : null;
  record("A-setup", "synthetic vault created (setup) and an account added", st.ok && add?.ok === true, { setup: st.ok, add: add?.ok });
  let codeOk = false, detail = {};
  for (let i = 0; i < 3 && !codeOk; i++) {
    // Not next to a code change: the clocks of host and emulator differ slightly (run 51946895794).
    while (Math.abs(Date.now() % 30_000 - 15_000) > 13_000) await sleep(200);
    const before = Math.floor(Date.now() / 30_000);
    const r = await msg("getCodes");
    const after = Math.floor(Date.now() / 30_000);
    if (before !== after) continue; // crossed a period boundary: measure again
    // totp() returns { code, counter, validFrom, validUntil } (run 13 compared against the object)
    const expected = (await totp(decodeBase32(secret), { algorithm: "SHA-1", digits: 6, period: 30, time: Date.now() })).code;
    const got = r.result?.codes?.[0]?.code;
    detail = { got, expected }; codeOk = r.ok && got === expected;
  }
  record("A-totp", "the generated code equals the RFC 6238 code computed outside the browser", codeOk, detail);

  // A-key: the session key is a non-extractable CryptoKey in storage.session (Firefox design, spike B0-1)
  const key = await evalIn(ctx, `browser.storage.session.get("session").then((o) => ({ isKey: o.session?.key instanceof CryptoKey, extractable: o.session?.key?.extractable ?? null }))`);
  record("A-key", "session key in storage.session is a non-extractable CryptoKey (as on Firefox desktop)", key.isKey && key.extractable === false, key);

  // A-lock and PBKDF2 timing
  const lock = await msg("lock");
  const lockedCodes = await msg("getCodes");
  const t0 = Date.now(); const unlock = await msg("unlock", { password: PW }); const unlockMs = Date.now() - t0;
  const codesAgain = await msg("getCodes");
  record("A-lock", "lock wipes the session (getCodes refused); the master password unlocks again and codes return",
    lock.ok && lockedCodes.ok === false && lockedCodes.error === "locked" && unlock.ok && codesAgain.ok && codesAgain.result?.codes?.length === 1,
    { lockedCodes: lockedCodes.error, unlock: unlock.ok, codesAfterUnlock: codesAgain.result?.codes?.length ?? codesAgain.error });
  // Plausibility of the unlock time (run 13: 32 ms): the vault's KDF parameters and a direct
  // PBKDF2 measurement with the same iteration count in the same page.
  const kdf = await evalIn(ctx, `browser.storage.local.get("vault").then(({ vault }) => ({ name: vault?.kdf?.name, hash: vault?.kdf?.hash, iterations: vault?.kdf?.iterations }))`);
  const rawMs = await evalIn(ctx, `(async () => { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("x"), "PBKDF2", false, ["deriveBits"]); const t = performance.now(); await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: ${Number(kdf.iterations) || 600000}, salt: new Uint8Array(16) }, k, 256); return Math.round(performance.now() - t); })()`);
  // Run 14: unlock 16 ms vs. direct PBKDF2 873 ms (the right password was derived at setup with the
  // same salt). A wrong password must be refused and must cost a full derivation.
  {
    const l2 = await msg("lock");
    const tw = Date.now(); const wrong = await msg("unlock", { password: PW + "-wrong" }); const wrongMs = Date.now() - tw;
    record("A-wrong", "a wrong master password is refused (no session)", l2.ok && wrong.ok === false && (await msg("getCodes")).error === "locked", { error: wrong.error ?? wrong.reason, wrongMs });
    const unlock2 = await msg("unlock", { password: PW });
    results.checks.push({ id: "A-pbkdf2", name: "unlock time and PBKDF2-SHA-256 timing (ms)", verdict: "INFO", details: { unlockMs, wrongPasswordMs: wrongMs, kdf, directPbkdf2Ms: rawMs, relocked: unlock2.ok } });
    console.log(`INFO       A-pbkdf2 unlock ${unlockMs} ms; wrong password ${wrongMs} ms; vault KDF ${JSON.stringify(kdf)}; direct PBKDF2 ${rawMs} ms`);
  }

  // A-popup: the popup document in a tab, with a screenshot
  // BiDi may not navigate to moz-extension URLs on Android: the options page opens the popup document itself.
  await evalIn(ctx, `browser.tabs.create({ url: browser.runtime.getURL("popup/popup.html") }).then(() => true)`);
  let popCtx = null;
  for (let i = 0; i < 40 && !popCtx; i++) { const { contexts } = await call("browsingContext.getTree", {}); popCtx = contexts.find((c) => c.url === BASE + "popup/popup.html")?.context ?? null; if (!popCtx) await sleep(250); }
  if (!popCtx) notTested("A-popup", "popup document renders the account", "the popup document tab opened by the extension did not appear as a BiDi context");
  else {
    await sleep(1500);
    const pop = await evalIn(popCtx, `Promise.resolve({ rendered: document.body.dataset.rendered, rows: document.querySelectorAll("#list li").length, width: innerWidth, height: innerHeight })`);
    try { const s = await call("browsingContext.captureScreenshot", { context: popCtx }); writeFileSync(join(OUT, "popup-as-tab.png"), Buffer.from(s.data, "base64")); } catch { /* screenshot optional */ }
    record("A-popup", "popup document renders the account (opened as a tab; the toolbar overlay is not reachable through BiDi)", pop.rows === 1, pop);
  }
  // Mobile UI and QR import prototype (1.1-B3, owner decision 2026-11-30).
  await mobileQrChecks({ call, evalIn, msg, record, notTested, adb, sleep, OUT, BASE, ctx, popCtx, secrets: SECRETS, results });

  // Unlock-timing investigation (K-cache, K-derive, K-timing, K-store); before A-launch because
  // switching on remote debugging goes through the Settings screen.
  try { await kdfProbe({ evalIn, msg, record, notTested, info, sleep, ctx, rdpForward, BASE, EXT_ID, PW, results, sealedSecret: SEALED_SECRET }); }
  catch (e) { results.checks.push({ id: "ERR-K", name: "unlock-timing probe", verdict: "ERROR", details: { message: e.message } }); console.log("ERROR K", e.message); }

  // The popup reads the scan preference when it opens: set "screen" before the overlay is opened
  // (run 46629685099 opened the live camera because the overlay still had "auto").
  await evalIn(ctx, `browser.storage.local.get("settings").then(({ settings }) => browser.storage.local.set({ settings: { ...(settings ?? {}), scanMethod: "screen" } })).then(() => true)`);

  // A-launch: the real launch path through the browser menu (R1.1-d), measured by visible text.
  try {
    const taps = [];
    // Run 46499053847: from the home screen "Extensions" opens the add-on manager. Extension
    // actions are offered on a web page, so the path starts on one (synthetic public test page).
    const page = await call("browsingContext.create", { type: "tab" });
    await call("browsingContext.navigate", { context: page.context, url: SCAN_PAGE_URL, wait: "complete" }).catch(() => {}); // local page (no external network)
    await call("browsingContext.activate", { context: page.context }).catch(() => {});
    await sleep(1500);
    // Release 160: menu → "Extensions …" → CTA. Beta 162 (run 46733844571): CTA is listed in the menu.
    for (const [labels, stage, scrolls] of [[["More options", "Menu", "Main menu"], "open the browser menu", 0], [[/^Extensions\b/, "Add-ons"], "open Extensions", 2], [["Compact TOTP Authenticator"], "open CTA", 3]]) {
      if (stage === "open Extensions" && uiNodes().some((n) => n.text === "Compact TOTP Authenticator" && n.bounds)) continue;
      const r = await tapLabel(labels, stage, scrolls, stage === "open CTA"); taps.push(r);
      if (r.notFound) break;
      uiNodes(); saveDump(`launch-${taps.length}`); // UI tree after each step, to find the popup entry
    }
    await sleep(2000);
    shot("launch-path");
    // The popup's accessibility tree is exposed to uiautomator (run 46503145457): the rows are
    // buttons named "Copy code for <name>" (copyCode string). Run 46496120142 instead reached the
    // add-on details page (from the home screen).
    const nodes = uiNodes();
    const row = nodes.find((n) => n.text === "Copy code for Example Mail" || n.desc === "Copy code for Example Mail");
    const reached = row ? "popup overlay" : nodes.some((n) => n.text === "Remove") ? "add-on details page (not the popup)" : "unknown";
    const used = taps.filter((x) => !x.notFound).length;
    results.checks.push({ id: "A-launch", name: "taps from a web page to visible codes in the CTA popup overlay (unlocked)", verdict: "INFO", details: { taps: used, steps: taps.map((x) => x.text ?? `not found: ${x.stage}`), reached } });
    console.log(`INFO       A-launch ${used} taps reached: ${reached}`);
    // A-touch: one real tap on the row in the overlay, found by its accessible name; the page's
    // live region must announce "Code copied" (copy succeeded in the page).
    // Run 46504213213: the sr-only live region is not in the uiautomator dump and the 1 s check
    // mark is gone before a dump finishes, so the page state is read through BiDi instead.
    if (!row) notTested("A-touch", "one tap on a row of the real popup overlay copies its code", "popup overlay not reached");
    else {
      const { contexts } = await call("browsingContext.getTree", {});
      const overlay = contexts.find((c) => c.url === BASE + "popup/popup.html" && c.context !== popCtx)?.context ?? null;
      const clipWindow = () => /ClipboardOverlay/.test(adb("shell", "dumpsys", "window", "windows"));
      const longRow = nodes.find((n) => n.text === `Copy code for ${LONG_NAME}` || n.desc === `Copy code for ${LONG_NAME}`);
      if (!longRow || !overlay) notTested("A-longpress", "real long press on a row of the overlay shows the full name without copying", !longRow ? "long-name row not found in the overlay" : "overlay is not a BiDi context");
      else {
        await evalIn(overlay, `Promise.resolve(document.getElementById("announce").textContent = "").then(() => true)`);
        const [x1, y1, x2, y2] = longRow.bounds.match(/\d+/g).map(Number);
        const cx = String(Math.round((x1 + x2) / 2)), cy = String(Math.round((y1 + y2) / 2));
        adb("shell", "input", "swipe", cx, cy, cx, cy, "900"); // same point for 900 ms: a long press
        let clipLong = false;
        for (let i = 0; i < 8 && !clipLong; i++) { await sleep(250); clipLong = clipWindow(); }
        const st = await evalIn(overlay, `Promise.resolve((() => { const row = [...document.querySelectorAll("#list .row")].find((b) => b.title === ${JSON.stringify(LONG_NAME)});
          return { expanded: row?.dataset.expanded === "1", announced: document.getElementById("announce").textContent, copied: row?.dataset.copied ?? null }; })())`);
        shot("overlay-long-press");
        record("A-longpress", "real long press on a row of the overlay: full name shown and announced, nothing copied (no clipboard preview window)",
          st.expanded && st.announced === LONG_NAME && st.copied === null && !clipLong, { ...st, clipboardWindow: clipLong });
        await sleep(4000); // let any system window settle before the copy tap
      }
      const clipBefore = clipWindow();
      tapNode(row);
      let clipAfter = false;
      for (let i = 0; i < 10 && !clipAfter; i++) { await sleep(200); clipAfter = clipWindow(); }
      shot("overlay-after-tap");
      if (!overlay) notTested("A-touch", "one tap on a row of the real popup overlay copies its code", "the overlay document is not a BiDi browsing context; page state not readable");
      else {
        const state = await evalIn(overlay, `Promise.resolve({ announced: document.getElementById("announce").textContent })`).catch((e) => ({ error: e.message }));
        record("A-touch", "one tap on a row of the real popup overlay (found by its accessible name) copies its code (page announces \"Code copied\")", state.announced === "Code copied", state);
      }
      // System evidence of a clipboard write (Android 13+ shows its copy preview window); the value
      // itself is not read (no extra permission or service access).
      results.checks.push({ id: "A-clipboard-write", name: "Android clipboard preview window appeared after the tap", verdict: "INFO", details: { before: clipBefore, after: clipAfter } });
      console.log(`INFO       A-clipboard-write preview window before ${clipBefore}, after ${clipAfter}`);
      // S-capture: screen-region scan from the same real overlay (activeTab of a real tap).
      await sleep(3000);
      try { await screenScanCheck({ call, evalIn, record, notTested, info, sleep, uiNodes, tapNode, shot, ctx, BASE, screenSecret: SCREEN_SECRET }); }
      catch (e) { results.checks.push({ id: "S-capture", name: "screen-region scan", verdict: "ERROR", details: { message: e.message } }); }
    }
  } catch (e) { results.checks.push({ id: "A-launch", name: "launch path", verdict: "INFO", details: { error: e.message } }); }
  if (!results.checks.some((c) => c.id === "A-touch")) notTested("A-touch", "one tap on a row of the real popup overlay copies its code", "launch path failed");
  // Live camera feasibility (R1.1-g2): INFO only.
  // A: as shipped (Firefox has no Android camera permission yet). B: counter-check with the Android
  // camera permission granted to Firefox (test emulator only), to separate an Android-level block
  // from Firefox not prompting for extension pages.
  // Scan routes and the real document picker (device test 2026-12-01), before the camera grant.
  const routeHelpers = { call, evalIn, info, record, notTested, adb, sleep, uiNodes, tapNode, shot, tapLabel, ensureForeground, BASE, PKG, SCAN_PAGE_URL };
  await ensureForeground("before R-nocam");
  try { await scanRoutes({ ...routeHelpers, label: "nocam" }); }
  catch (e) { results.checks.push({ id: "R-nocam", name: "scan routes", verdict: "ERROR", details: { message: e.message } }); console.log("ERROR R-nocam", e.message); }
  await ensureForeground("before L-gum-A");
  try { await liveCameraProbe({ call, evalIn, info, adb, sleep, uiNodes, tapNode, shot, ensureForeground, PKG, BASE, label: "A" }); }
  catch (e) { info("L-gum-A", "live camera probe A", { error: e.message }); }
  adb("shell", "pm", "grant", PKG, "android.permission.CAMERA");
  // The same routes with the Android camera permission granted to Firefox (as on most phones),
  // before probe B (run 46655985371: BiDi stopped answering after probe B).
  await ensureForeground("before M-reveal");
  await revealChecks({ call, evalIn, record, notTested, sleep, OUT, BASE, ctx, uiNodes, tapNode });
  await pfRun("PF-exportForm", async () => {
    await passwordFormChecks({ ...pf, forms: ["changeForm", "exportForm"], password: PW });
    await changeWrongPasswordCheck(pf); // leaves the vault locked
  });
  const openPopupPage = () => call("browsingContext.navigate", { context: ctx, url: BASE + "popup/popup.html", wait: "complete" });
  await pfRun("PF-popup", async () => { await evalIn(ctx, `browser.runtime.sendMessage({ cmd: "lock" })`); await openPopupPage(); await popupPasswordCheck({ ...pf, password: PW }); });
  await ensureForeground("before M-ime");
  await pfRun("M-ime", () => keyboardChecks({ call, evalIn, record, notTested, adb, sleep, shot, uiNodes, tapNode, BASE, ctx, password: PW }));
  await call("browsingContext.navigate", { context: ctx, url: BASE + "options/options.html", wait: "complete" }).catch(() => {});
  await evalIn(ctx, `browser.runtime.sendMessage(${JSON.stringify({ cmd: "unlock", password: PW })})`);
  // Here, because BiDi may stop answering after the camera probes.
  await ensureForeground("before V");
  try { await sharedVaultChecks({ call, evalIn, record, adb, sleep, shot, topActivity, ensureForeground, PKG, BASE, ctx, password: PW }); }
  catch (e) { results.checks.push({ id: "V", name: "shared vault", verdict: "ERROR", details: { message: e.message } }); console.log("ERROR V", e.message); }
  await call("browsingContext.navigate", { context: ctx, url: BASE + "options/options.html", wait: "complete" }).catch(() => {});
  await ensureForeground("before R-cam");
  try { await scanRoutes({ ...routeHelpers, label: "cam" }); }
  catch (e) { results.checks.push({ id: "R-cam", name: "scan routes", verdict: "ERROR", details: { message: e.message } }); console.log("ERROR R-cam", e.message); }
  await ensureForeground("before L-gum-B");
  try { await liveCameraProbe({ call, evalIn, info, adb, sleep, uiNodes, tapNode, shot, ensureForeground, PKG, BASE, label: "B" }); }
  catch (e) { info("L-gum-B", "live camera probe B", { error: e.message }); }
  await ensureForeground("before M-scale");
  try { await scaleChecks({ call, evalIn, record, notTested, adb, sleep, OUT, BASE, ctx, results, uiNodes, tapNode }); }
  catch (e) { results.checks.push({ id: "M-scale", name: "settings page at the largest Android font and display size", verdict: "ERROR", details: { message: e.message } }); console.log("ERROR M-scale", e.message); }
  notTested("A-clipboard", "click-to-copy into the Android clipboard", "reading the Android clipboard needs adb/service access (phase 2)");
} catch (e) {
  results.checks.push({ id: "ERR", name: "harness error", verdict: "ERROR", details: { message: e.message } });
  console.log("ERROR", e.message);
} finally {
  shot("final");
  try { scanPage.close(); } catch { /* gone */ }
  let logcat = "";
  try { logcat = adb("logcat", "-d", "-t", "5000"); } catch { /* optional */ }
  const leaks = noSecretsIn([logcat, gdLog.join(""), JSON.stringify(results)], ALL_SECRETS);
  record("Q-nolog", "no synthetic secret in logcat, the geckodriver log or the results", leaks === 0, { leaks });
  // A log holding a secret is not kept as an artifact.
  if (!leaks) { try { writeFileSync(join(OUT, "logcat.txt"), logcat); } catch { /* optional */ } } else gdLog.length = 0;
  finish();
}
