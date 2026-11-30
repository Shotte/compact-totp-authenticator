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

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const GD = process.env.GECKODRIVER ?? "geckodriver";
const SERIAL = process.env.ANDROID_SERIAL ?? "emulator-5554";
const PKG = process.env.FENIX_PACKAGE ?? "org.mozilla.firefox";
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/android/results");
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const UUID = "7a2d3b8f-1c4e-4f6a-9b0d-2e3f4a5b6c7d";
const BASE = `moz-extension://${UUID}/`;
const PW = "Synthetic-Android-Master-2026";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const CRITICAL = ["A-install", "A-setup", "A-totp", "A-key", "A-lock"];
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
const notTested = (id, name, why) => { results.checks.push({ id, name, verdict: "NOT_TESTED", details: { why } }); console.log(`NOT_TESTED ${id} ${name} (${why})`); };
const adb = (...a) => spawnSync("adb", ["-s", SERIAL, ...a], { encoding: "utf8" }).stdout.trim();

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

// geckodriver + BiDi
const gdLog = [];
const gd = spawn(GD, ["--port", "4444", "--websocket-port", "9222", "--allow-hosts", "127.0.0.1", "localhost"], { stdio: ["ignore", "pipe", "pipe"] });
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

const watchdog = setTimeout(() => { results.checks.push({ id: "ERR", name: "watchdog", verdict: "ERROR", details: { message: "run exceeded 15 minutes" } }); finish(); }, 15 * 60_000);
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

try {
  for (let i = 0; i < 40; i++) { try { await fetch("http://127.0.0.1:4444/status"); break; } catch { await sleep(250); } }
  const created = await (await fetch("http://127.0.0.1:4444/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ capabilities: { alwaysMatch: {
    webSocketUrl: true,
    "moz:firefoxOptions": { androidPackage: PKG, androidDeviceSerial: SERIAL,
      prefs: { "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }) } },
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

  // BiDi on Firefox for Android refuses to navigate an existing tab to a moz-extension URL
  // (run 46467322725: "not allowed in this context"). Use a tab the extension opened itself, or one
  // created by BiDi; the method is recorded.
  let ctx = null, method = null;
  for (let i = 0; i < 40 && !ctx; i++) {
    const { contexts } = await call("browsingContext.getTree", {});
    const own = contexts.find((c) => c.url.startsWith(BASE));
    if (own) { ctx = own.context; method = "tab opened by the extension"; break; }
    await sleep(250);
  }
  if (!ctx) {
    const created = await call("browsingContext.create", { type: "tab" });
    try { await call("browsingContext.navigate", { context: created.context, url: BASE + "options/options.html", wait: "complete" }); ctx = created.context; method = "new BiDi tab"; }
    catch (e) { results.navigation = { error: e.message }; }
  }
  if (!ctx) {
    // Ask Firefox for Android itself to open the page (VIEW intent), then pick the tab up over BiDi.
    adb("shell", "am", "start", "-a", "android.intent.action.VIEW", "-d", BASE + "options/options.html", PKG);
    for (let i = 0; i < 40 && !ctx; i++) {
      const { contexts } = await call("browsingContext.getTree", {});
      const own = contexts.find((c) => c.url.startsWith(BASE));
      if (own) { ctx = own.context; method = "tab opened by an Android VIEW intent"; }
      else await sleep(250);
    }
  }
  if (!ctx) {
    // No way found to reach an extension page.
    results.navigation = { ...(results.navigation ?? {}), note: "no extension page reachable" };
    throw new Error("no extension page reachable through BiDi on Android");
  }
  results.navigation = { ...(results.navigation ?? {}), method };
  if (method === "tab opened by the extension") {
    await call("browsingContext.navigate", { context: ctx, url: BASE + "options/options.html", wait: "complete" }).catch((e) => { results.navigation.reload = e.message; });
  }
  const msg = (cmd, a = {}) => evalIn(ctx, `browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`);

  // A-ui: options page renders (fresh install shows setup)
  const ui = await evalIn(ctx, `Promise.resolve({ state: document.body.dataset.state, locked: document.body.dataset.locked, title: document.title })`);
  record("A-ui", "options page opens and shows the setup state", ui.state === "locked" && ui.locked === "setup", ui);

  // A-setup and A-totp
  const st = await msg("setup", { password: PW, confirm: PW });
  const secret = syntheticSecret(1);
  const add = st.ok ? await msg("addAccount", { revision: 1, account: { name: "Android synthetic", secret } }) : null;
  record("A-setup", "synthetic vault created (setup) and an account added", st.ok && add?.ok === true, { setup: st.ok, add: add?.ok });
  let codeOk = false, detail = {};
  for (let i = 0; i < 3 && !codeOk; i++) {
    const before = Math.floor(Date.now() / 30_000);
    const r = await msg("getCodes");
    const after = Math.floor(Date.now() / 30_000);
    if (before !== after) continue; // crossed a period boundary: measure again
    const expected = await totp(decodeBase32(secret), { algorithm: "SHA-1", digits: 6, period: 30, time: Date.now() });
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
  record("A-lock", "lock wipes the session (getCodes refused); the master password unlocks again", lock.ok && lockedCodes.ok === false && lockedCodes.error === "locked" && unlock.ok, { lockedCodes: lockedCodes.error, unlock: unlock.ok });
  results.checks.push({ id: "A-pbkdf2", name: "unlock time incl. PBKDF2-SHA-256 600,000 (ms)", verdict: "INFO", details: { ms: unlockMs } });
  console.log(`INFO       A-pbkdf2 unlock ${unlockMs} ms`);

  // A-popup: the popup document in a tab, with a screenshot
  await call("browsingContext.navigate", { context: ctx, url: BASE + "popup/popup.html", wait: "complete" });
  await sleep(1500);
  const pop = await evalIn(ctx, `Promise.resolve({ rendered: document.body.dataset.rendered, rows: document.querySelectorAll("#list li").length, width: innerWidth, height: innerHeight })`);
  try { const s = await call("browsingContext.captureScreenshot", { context: ctx }); writeFileSync(join(OUT, "popup-as-tab.png"), Buffer.from(s.data, "base64")); } catch { /* screenshot optional */ }
  record("A-popup", "popup document renders the account (opened as a tab; the toolbar overlay is not reachable through BiDi)", pop.rows === 1, pop);
  notTested("A-touch", "touch operation of the real popup overlay", "the action popup overlay of Firefox for Android is not a BiDi browsing context; needs adb input taps on the overlay (phase 2)");
  notTested("A-clipboard", "click-to-copy into the Android clipboard", "reading the Android clipboard needs adb/service access (phase 2)");
} catch (e) {
  results.checks.push({ id: "ERR", name: "harness error", verdict: "ERROR", details: { message: e.message } });
  console.log("ERROR", e.message);
} finally {
  try { adb("logcat", "-d", "-t", "2000") && writeFileSync(join(OUT, "logcat.txt"), adb("logcat", "-d", "-t", "2000")); } catch { /* optional */ }
  finish();
}
