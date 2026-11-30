// PBKDF2 result-cache investigation on Firefox desktop (1.1-B3 follow-up, owner request
// 2026-11-30). Same non-secret instrumentation as the Android probe (test/android/kdf-probe.mjs):
// the background's crypto.subtle.deriveKey/deriveBits are wrapped over the remote debugging
// protocol and log only function, hash, iteration count and salt length. Needs a Firefox that
// honours xpinstall.signatures.required=false (ESR, Developer Edition, Nightly): CTA is installed
// PERMANENTLY in a throwaway profile, so it survives a real browser restart.
// Usage: node test/browser/kdf-cache-desktop.mjs  (FIREFOX_BIN, RESULTS_DIR)
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { rdpConnect } from "../android/rdp.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FIREFOX = process.env.FIREFOX_BIN ?? "firefox";
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/browser/results");
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const PW = "Synthetic-Desktop-Master-2026";
const RDP_PORT = 6123;
mkdirSync(OUT, { recursive: true });

const results = { startedAt: new Date().toISOString(), suite: "kdf-cache-desktop", checks: [], versions: {} };
const record = (id, name, pass, details = {}) => { const verdict = pass ? "PASS" : "FAIL"; results.checks.push({ id, name, verdict, details }); console.log(`${verdict.padEnd(10)} ${id} ${name} ${JSON.stringify(details).slice(0, 600)}`); };
const info = (id, name, details) => { results.checks.push({ id, name, verdict: "INFO", details }); console.log(`INFO       ${id} ${name} ${JSON.stringify(details).slice(0, 600)}`); };

// Package (unsigned) for the permanent install.
const pkgDir = mkdtempSync(join(tmpdir(), "cta-kdf-pkg-"));
const b = spawnSync(process.execPath, [join(root, "node_modules/web-ext/bin/web-ext.js"), "build", "--source-dir", join(root, "src"),
  "--artifacts-dir", pkgDir, "--filename", "cta.xpi", "--overwrite-dest"], { encoding: "utf8" });
if (b.status !== 0) throw new Error("web-ext build: " + (b.stderr || b.stdout));
const XPI = join(pkgDir, "cta.xpi");

const PREFS = {
  "xpinstall.signatures.required": false, // throwaway profile; ESR/Developer/Nightly only
  "extensions.autoDisableScopes": 0,
  "devtools.debugger.remote-enabled": true, "devtools.chrome.enabled": true, "devtools.debugger.prompt-connection": false,
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false,
  "toolkit.telemetry.reportingpolicy.firstRun": false, "browser.startup.homepage_override.mstone": "ignore",
  "browser.sessionstore.resume_from_crash": false,
};
const ARGS = ["--start-debugger-server", String(RDP_PORT)];
let ff, page;
const call = (m, p) => ff.call(m, p);
async function evalIn(ctx, src) {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
}
const chrome = async () => (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0]?.context;
const AM = `ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs").AddonManager`;
async function uuid(top) {
  return evalIn(top, `async () => JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids", "{}"))[${JSON.stringify(EXT_ID)}] ?? null`);
}
async function openPage(id) {
  page = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: page, url: `moz-extension://${id}/options/options.html`, wait: "complete" });
  await sleep(500);
}
async function msg(cmd, args = {}) {
  for (let i = 1; ; i++) {
    try { return await evalIn(page, `async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`); }
    catch (e) { if (i >= 5) throw e; await sleep(500); }
  }
}
const timed = async (cmd, args) => { const t = Date.now(); const r = await msg(cmd, args); return { ok: r.ok === true && r.result?.unlocked !== false, error: r.error ?? null, ms: Date.now() - t }; };

// RDP hook in the background (identical to the Android probe).
const HOOK = `(() => { if (!globalThis.__ctaKdfProbe) { const log = [], s = crypto.subtle;
  for (const fn of ["deriveKey", "deriveBits"]) { const orig = s[fn].bind(s);
    s[fn] = (alg, ...rest) => { if (alg && alg.name === "PBKDF2") log.push({ fn, hash: typeof alg.hash === "string" ? alg.hash : alg.hash?.name, iterations: alg.iterations, saltBytes: alg.salt?.byteLength ?? null }); return orig(alg, ...rest); }; }
  globalThis.__ctaKdfProbe = log; } return "hooked"; })()`;
const READ = `(() => globalThis.__ctaKdfProbe ? JSON.stringify(globalThis.__ctaKdfProbe.splice(0)) : "missing")()`;
async function hookBackground(base) {
  let rdp;
  for (let i = 0; i < 40 && !rdp; i++) { try { rdp = await rdpConnect(RDP_PORT); } catch { await sleep(500); } }
  if (!rdp) throw new Error("RDP not reachable");
  await rdp.waitFor((p) => p.from === "root", 10_000);
  const { addons } = await rdp.request("root", "listAddons");
  const addon = addons.find((a) => a.id === EXT_ID);
  const w = await rdp.request(addon.actor, "getWatcher", { isServerTargetSwitchingEnabled: true });
  await msg("status");
  const m = rdp.mark();
  await rdp.request(w.actor ?? w.watcher?.actor, "watchTargets", { targetType: "frame" });
  await sleep(500);
  const bg = rdp.since(m).filter((p) => p.type === "target-available-form").map((p) => p.target).find((t) => t.url?.startsWith(base) && /background/.test(t.url));
  if (!bg?.consoleActor) throw new Error("background target not found");
  const evalBg = async (text) => {
    const mm = rdp.mark();
    const r = await rdp.request(bg.consoleActor, "evaluateJSAsync", { text });
    const ev = await rdp.waitFor((p) => p.type === "evaluationResult" && p.resultID === r.resultID, 15_000, mm);
    if (ev.exceptionMessage) throw new Error(ev.exceptionMessage);
    return ev.result;
  };
  await evalBg(HOOK);
  return { calls: async () => { const v = await evalBg(READ); return v === "missing" ? null : JSON.parse(v); }, close: () => rdp.close() };
}
const one = (c) => Array.isArray(c) && c.length === 1 && c[0].iterations === 600000 && c[0].hash === "SHA-256" && c[0].saltBytes === 16;

// Page-level probe with non-secret inputs: derive "salt i" for each i in seq, report ms per step.
const pageProbe = (seq, waitMs = 0) => evalIn(page, `async () => {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("probe-not-a-secret"), "PBKDF2", false, ["deriveBits"]);
  const out = [];
  for (const [i, s] of ${JSON.stringify(seq)}.entries()) {
    if (s === "wait") { await new Promise((r) => setTimeout(r, ${waitMs})); out.push("waited"); continue; }
    const t = performance.now();
    await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: new Uint8Array(16).fill(s) }, k, 256);
    out.push(Math.round(performance.now() - t));
  }
  return out; }`);

try {
  ff = await launchFirefox({ firefox: FIREFOX, prefs: PREFS, port: 9337, args: ARGS });
  await call("session.new", { capabilities: {} });
  let top = await chrome();
  results.versions.firefox = await evalIn(top, `async () => Services.appinfo.version + " (" + Services.appinfo.OS + ")"`);
  const installed = await evalIn(top, `async () => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(${JSON.stringify(XPI)});
    const i = await ${AM}.getInstallForFile(f); if (i.error) return { error: i.error }; const a = await i.install(); return { ok: true, temporary: a.temporarilyInstalled }; }`);
  if (!installed?.ok) throw new Error("permanent install refused (needs ESR/Developer/Nightly): " + JSON.stringify(installed));
  const id = await uuid(top);
  const BASE = `moz-extension://${id}/`;
  await openPage(id);
  if (!(await msg("setup", { password: PW, confirm: PW })).ok) throw new Error("setup");

  // D-repeat: right password, the same wrong password 3 times, 3 different wrong passwords.
  let probe = await hookBackground(BASE);
  await msg("lock"); await probe.calls();
  const series = [];
  const attempt = async (label, password) => { await msg("lock"); const r = await timed("unlock", { password }); series.push({ label, ...r, calls: await probe.calls() }); };
  await attempt("right (derived at setup)", PW);
  for (let i = 1; i <= 3; i++) await attempt(`same wrong #${i}`, PW + "-wrong");
  for (let i = 1; i <= 3; i++) await attempt(`different wrong #${i}`, `${PW}-other-${i}`);
  await attempt("right again", PW);
  const probeAlive = series.every((s) => s.calls !== null);
  record("D-derive", "desktop: every unlock attempt runs exactly one PBKDF2-SHA-256 with 600,000 iterations (right, repeated wrong, different wrong)",
    probeAlive && series.every((s) => one(s.calls)) && series[0].ok && series.slice(1, 7).every((s) => !s.ok) && series[7].ok,
    series.map((s) => ({ label: s.label, ok: s.ok, ms: s.ms, calls: s.calls?.length ?? null })));
  info("D-repeat", "desktop unlock timings (ms) for right, repeated wrong and different wrong passwords", Object.fromEntries(series.map((s) => [s.label, s.ms])));

  // D-capacity: derive salt 1, then n other salts, then salt 1 again (fast = still cached).
  const capacity = {};
  let base = 10;
  for (const n of [1, 2, 4, 8, 16, 32]) {
    const seq = [base, ...Array.from({ length: n }, (_, k) => base + 1 + k), base];
    const t = await pageProbe(seq);
    capacity[n] = { first: t[0], othersMedian: t.slice(1, -1).sort((a, b) => a - b)[Math.floor(n / 2)], again: t.at(-1) };
    base += n + 2;
  }
  info("D-capacity", "page probe: salt A, then n other salts, then salt A again (ms); a slow 'again' means A was evicted", capacity);

  // D-time: salt A, wait 60 s, salt A again.
  const timedEviction = await pageProbe([200, "wait", 200], 60_000);
  info("D-time", "page probe: salt A, wait 60 s, salt A again (ms)", timedEviction);

  // D-restart: real browser restart with the permanent install, then first and second unlock.
  probe.close();
  const profile = ff.profile;
  await ff.close({ keepProfile: true });
  ff = await launchFirefox({ firefox: FIREFOX, prefs: PREFS, port: 9337, profile, args: ARGS });
  await call("session.new", { capabilities: {} });
  top = await chrome();
  await openPage(await uuid(top));
  const status = (await msg("status")).result;
  probe = await hookBackground(BASE);
  await probe.calls();
  const r1 = await timed("unlock", { password: PW }); const c1 = await probe.calls();
  await msg("lock");
  const r2 = await timed("unlock", { password: PW }); const c2 = await probe.calls();
  await msg("lock");
  const w1 = await timed("unlock", { password: PW + "-wrong" }); const cw = await probe.calls();
  const fresh = await pageProbe([10, 10]); // a salt derived before the restart: cached no longer?
  record("D-restart", "desktop after a real browser restart: locked at start; first unlock runs one full PBKDF2; the wrong password from before the restart is refused",
    status?.unlocked === false && r1.ok && one(c1) && one(c2) && !w1.ok && one(cw),
    { lockedAtStart: status?.unlocked === false, firstUnlock: r1, secondUnlock: r2, wrongFromBefore: w1, calls: [c1?.length, c2?.length, cw?.length] });
  info("D-restart-timing", "desktop after restart (ms): first unlock, second unlock, wrong password tried before the restart, page salt derived before the restart (first, again)",
    { firstUnlock: r1.ms, secondUnlock: r2.ms, wrongFromBefore: w1.ms, pageSaltFromBefore: fresh });
  probe.close();
} catch (e) {
  results.checks.push({ id: "ERR", name: "harness error", verdict: "ERROR", details: { message: e.message } });
  console.log("ERROR", e.message);
} finally {
  results.finishedAt = new Date().toISOString();
  writeFileSync(join(OUT, "kdf-cache-desktop.json"), JSON.stringify(results, null, 2) + "\n");
  try { await ff?.close(); } catch { /* gone */ }
  const bad = results.checks.filter((c) => c.verdict === "FAIL" || c.verdict === "ERROR").length;
  console.log(`\n${results.checks.filter((c) => c.verdict === "PASS").length} PASS, ${bad} FAIL/ERROR; versions ${JSON.stringify(results.versions)}`);
  process.exit(bad ? 1 : 0);
}
