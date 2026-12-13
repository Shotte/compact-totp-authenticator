// Chromium checks for 1.1-B1 in the real toolbar popup: session key in worker memory (A+),
// bounded keepalive, fail-closed locking. Visible window, throwaway profile, synthetic data.
// Takes about 13 minutes (it waits through auto-lock periods).
// Usage: node test/chromium/chromium-check.mjs [path-to-chrome-or-msedge] [--port] [--quick]
//   --quick: skip the long waits (the 90 s, 1 min and 3 min periods); for CI smoke runs.
// Writes test/chromium/results/<browser>.json (gitignored copies go to docs/evidence).
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchChromium, sleep } from "./cdp.mjs";
import { environment, gate, diagnostics } from "./report.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const BROWSER = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? process.env.CHROMIUM_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = process.argv.includes("--port");
const QUICK = process.argv.includes("--quick");
const SIMULATE_LOSS = process.env.CTA_SIMULATE_POPUP_LOSS || null; // #115 self-test only (edge-diag.yml)
const EXT = join(root, "dist/targets/chromium");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/chromium/results");
const PW = "Synthetic-Chromium-Master-2026";
// Security-critical session-key checks: FAIL, NOT_TESTED or missing fails the run (report.mjs).
// P9 (extension reload) is supplementary: Chrome blocks a DevTools-loaded extension after a
// reload, so it is not reliably measurable here. The reload is covered by the owner's manual
// check M-6 and by the lock after a worker restart (P6, P8). The long periods are not run
// in --quick mode, so they are critical only in full runs.
const CRITICAL = ["K0", "P1", "P3", "P6", "P7", "P8", "P10", "P11", ...(QUICK ? [] : ["P2", "P4", "P5"])];
const results = { startedAt: new Date().toISOString(), environment: environment(), quick: QUICK, transport: PORT ? "port" : "pipe", checks: [] };
// #115: popup-target losses recovered since the last record. A check that passed only after a
// recovery is RECOVERED, never PASS; a failed recovery leaves the check's own FAIL in place.
let recoveries = [];
const record = (id, name, verdict, details = {}) => {
  if (recoveries.length) {
    details = { ...details, popupLoss: recoveries };
    if (verdict === "PASS") verdict = recoveries.every((r) => r.ok) ? "RECOVERED" : "FAIL";
    recoveries = [];
  }
  results.checks.push({ id, name, verdict, details });
  console.log(`${verdict.padEnd(10)} ${id} ${name} ${JSON.stringify(details)}`);
};
const notTested = (id, name, why) => record(id, name, "NOT_TESTED", { why });

const b = spawnSync(process.execPath, [join(root, "scripts/build-targets.mjs"), "chromium"], { encoding: "utf8" });
if (b.status !== 0) throw new Error(`build failed: ${b.stderr}`);

let br = await launchChromium({ browser: BROWSER, extensionDir: EXT, port: PORT });
results.browser = br.version;
let opt;
const msg = (cmd, args = {}) => opt.ev(`browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`);
const setAutoLock = (min) => opt.ev(`browser.storage.local.get("settings").then(({ settings }) => browser.storage.local.set({ settings: { ...(settings ?? {}), autoLockMinutes: ${min} } })).then(() => true)`);
const sessionRaw = () => opt.ev(`browser.storage.session.get(null).then((o) => JSON.stringify(o))`);

let popup = null;
// action.openPopup() needs a focused, active browser window. Right after a restart or a
// closed popup Chromium sometimes reports no active window or opens nothing; the harness then
// refocuses and tries again (at most 3 attempts, each retry recorded in results.popupRetries).
async function openPopup() {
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
        popup = { targetId: t.targetId, sessionId, ev: (e) => br.evaluate(sessionId, e), openedMs: br.elapsed() };
        await br.cdp("Runtime.enable", {}, sessionId).catch(() => {}); // #115: popup exceptions in the diagnostics
        if (attempt > 1) (results.popupRetries ??= []).push({ attempt, lastError });
        return popup;
      }
      await sleep(100);
    }
    lastError ??= "no popup target";
    await sleep(1000);
  }
  throw new Error(`toolbar popup did not open after 3 attempts (${lastError})`);
}
// #115: a "pending" result says why. Each poll is either a page state or a failed evaluation;
// the last snapshot holds only UI state (never input values), and the popup itself asks the
// background for its status (timed), to tell a stalled page from stalled messaging.
const SNAPSHOT = `(() => {
  const u = document.getElementById("unlocked"), l = document.getElementById("locked"), f = document.getElementById("unlockForm");
  const state = u && !u.hidden && document.querySelectorAll("#list li").length ? "unlocked" : l && !l.hidden && f && !f.hidden ? "locked" : "pending";
  return { state, readyState: document.readyState, bodyState: document.body?.dataset.state ?? null, bodyLocked: document.body?.dataset.locked ?? null,
    unlockedHidden: u?.hidden ?? null, lockedHidden: l?.hidden ?? null, formHidden: f?.hidden ?? null, rows: document.querySelectorAll("#list li").length,
    lockedMsg: document.getElementById("lockedMsg")?.textContent ?? null, unlockBtnDisabled: document.getElementById("unlockBtn")?.disabled ?? null,
    hash: location.hash, visibility: document.visibilityState, hasFocus: document.hasFocus() }; })()`;
// The popup's own round trip to the background (status only: no secret in the answer).
async function popupProbe() {
  const t1 = Date.now();
  let snapshot = null, selfStatus;
  try { snapshot = await popup.ev(SNAPSHOT); } catch (e) { snapshot = { error: String(e.message).slice(0, 200) }; }
  try {
    const r = await popup.ev(`browser.runtime.sendMessage({ cmd: "status" }).then((r) => ({ ok: r?.ok, unlocked: r?.result?.unlocked, initialized: r?.result?.initialized, level: r?.result?.level ?? null }))`);
    selfStatus = { ...r, ms: Date.now() - t1 };
  } catch (e) { selfStatus = { error: String(e.message).slice(0, 200), ms: Date.now() - t1 }; }
  return { snapshot, selfStatus };
}
results.popupPending = [];
let lastPopupDiag = null;
// Documented loss of the popup target (#115): the DevTools session or target no longer exists.
// Only these messages count, and only when the target is also gone from the browser's list.
const LOSS = /Session with given id not found|No target with given id|Target closed|Inspected target navigated or closed/;
async function popupStateOnce(want, label = "") {
  const t0 = br.elapsed(), counts = { unlocked: 0, locked: 0, pending: 0, evalError: 0 };
  let snap = null, evalError = null;
  for (let i = 0; i < 80; i++) {
    let s;
    try { snap = await popup.ev(SNAPSHOT); s = snap.state; } catch (e) { s = "pending"; counts.evalError++; evalError = String(e.message).slice(0, 200); counts.pending--; }
    counts[s]++;
    if (s !== "pending" && (!want || s === want || i >= 79)) { lastPopupDiag = null; return s; }
    await sleep(100);
  }
  const { selfStatus } = await popupProbe();
  const targetGone = LOSS.test(evalError ?? "") && LOSS.test(selfStatus.error ?? "")
    && !(await br.targets().catch(() => [])).some((t) => t.targetId === popup.targetId);
  const kind = targetGone ? "target-lost" : counts.evalError && !counts.pending ? "evaluation-failed" : counts.evalError ? "mixed" : "page-pending";
  lastPopupDiag = { label, want: want ?? null, kind, counts, evalError, snapshot: snap, selfStatus, popupOpenedMs: popup.openedMs, pollStartMs: t0, pollEndMs: br.elapsed(),
    popupEvents: br.events().filter((e) => e.sessionId === popup.sessionId && e.ms >= (popup.openedMs ?? 0) - 1000) };
  results.popupPending.push(lastPopupDiag);
  console.log(`DIAG       popup ${targetGone ? "target lost" : "pending"} (${label}): ${JSON.stringify(lastPopupDiag)}`);
  return targetGone ? "lost" : "pending";
}
// One recovery per loss: the loss is kept with its diagnostics, the popup is opened again and the
// same expected state is read once more (nothing is submitted again). A second loss or any other
// state is not hidden: the caller's condition fails.
async function popupState(want, label = "") {
  const s = await popupStateOnce(want, label);
  if (s !== "lost") return s;
  const loss = lastPopupDiag;
  popup = null;
  let s2, reopenError = null;
  try { await openPopup(); s2 = await popupStateOnce(want, `${label}: recovery`); }
  catch (e) { s2 = "pending"; reopenError = String(e.message).slice(0, 200); }
  const ok = s2 !== "lost" && s2 !== "pending" && (!want || s2 === want);
  recoveries.push({ label, loss, recoveryState: s2, reopenError, ok });
  results.popupLosses = [...(results.popupLosses ?? []), { label, recoveryState: s2, ok }];
  console.log(`DIAG       popup recovery (${label}): ${s2}${ok ? "" : " (failed)"}`);
  return s2 === "lost" ? "pending" : s2;
}
async function closePopup() { if (popup) { await br.cdp("Target.closeTarget", { targetId: popup.targetId }).catch(() => {}); popup = null; await sleep(300); } }
let lastUnlockTiming = null;
async function unlockInPopup(label = "unlock") {
  await openPopup();
  if (await popupState(undefined, `${label}: before submit`) !== "locked") throw new Error("expected the unlock form");
  const baseline = label === "K0" ? await popupProbe() : null; // #115: reference round trip while locked
  const submitAt = Date.now();
  await popup.ev(`(() => { const i = document.getElementById("password"); i.value = ${JSON.stringify(PW)}; i.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("unlockForm").requestSubmit(); return true; })()`);
  // Self-test of the recovery path, set only by the manual edge-diag workflow: the harness closes
  // the popup target right after the submit, which is the documented loss (#115).
  if (SIMULATE_LOSS === label) { results.simulatedPopupLoss = label; await sleep(50); await br.cdp("Target.closeTarget", { targetId: popup.targetId }).catch(() => {}); }
  const s = await popupState("unlocked", `${label}: after submit`); // waits through PBKDF2
  // #115: the session's last activity relative to the submit (same clock); an upper bound for the
  // background unlock, since a later getCodes may refresh it.
  const session = await opt.ev(`browser.storage.session.get("session").then((o) => o.session ? { lastActivity: o.session.lastActivity, level: o.session.level } : null)`).catch(() => null);
  lastUnlockTiming = { state: s, popupStateMs: Date.now() - submitAt, sessionLastActivityAfterSubmitMs: session?.lastActivity ? session.lastActivity - submitAt : null, sessionLevel: session?.level ?? null, ...(baseline ? { baselineStatusMs: baseline.selfStatus.ms, baselineStatusOk: baseline.selfStatus.ok ?? false } : {}) };
  if (s !== "unlocked" && lastPopupDiag) lastPopupDiag.unlockTiming = lastUnlockTiming;
  await closePopup();
  return s;
}
async function reopenState(label = "reopen") { await openPopup(); const s = await popupState(undefined, label); await closePopup(); return s; }
async function keepaliveStats() {
  const sw = (await br.targets()).find((t) => t.type === "service_worker" && t.url.startsWith(`chrome-extension://${br.extensionId}/`));
  if (!sw) return { worker: "not running" };
  // Attaching keeps a worker alive while attached (Chrome 118+): attach, read, detach at once.
  const sid = await br.attach(sw.targetId);
  try {
    const heap = await br.cdp("Runtime.getHeapUsage", {}, sid).catch(() => null);
    const stats = await br.evaluate(sid, "globalThis.ctaKeepaliveStats ? globalThis.ctaKeepaliveStats() : null");
    return { stats, jsHeapUsedMB: heap ? +(heap.usedSize / 1048576).toFixed(2) : null };
  } finally { await br.cdp("Target.detachFromTarget", { sessionId: sid }).catch(() => {}); }
}
async function newOptionsPage() {
  // After a reload the extension may need a moment before its pages work again.
  for (let i = 0; i < 20; i++) {
    opt = await br.openTab("options/options.html");
    if (await opt.ev("typeof browser !== 'undefined' && !!browser.runtime?.id").catch(() => false)) return;
    await br.cdp("Target.closeTarget", { targetId: opt.targetId }).catch(() => {});
    await sleep(500);
  }
  throw new Error("options page not available");
}

// Watchdog: the whole run must finish within 25 minutes; otherwise the results so far are
// written with an ERROR and the process exits with 1 (never a silent hang).
const watchdog = setTimeout(() => {
  results.checks.push({ id: "ERR", name: "harness watchdog", verdict: "ERROR", details: { message: "run exceeded 25 minutes" } });
  results.finishedAt = new Date().toISOString();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `chromium-check-watchdog-${Date.now()}.json`), JSON.stringify(results, null, 2) + "\n");
  console.log("ERROR harness watchdog: run exceeded 25 minutes");
  try { br?.proc?.kill(); } catch { /* gone */ }
  process.exit(1);
}, 25 * 60_000);
watchdog.unref();
try {
  await newOptionsPage();
  // Setup with three synthetic accounts; then lock so the popup starts locked.
  const st = await msg("setup", { password: PW, confirm: PW });
  if (!st.ok) throw new Error("setup " + JSON.stringify(st));
  let revision = 1;
  for (let i = 0; i < 3; i++) revision = (await msg("addAccount", { revision, account: { name: `Synthetic ${i + 1}`, secret: syntheticSecret(700 + i) } })).result.revision;
  await setAutoLock(5);
  await msg("lock");

  // K0: what storage.session holds while unlocked: markers only, never a key.
  const s0 = await unlockInPopup("K0");
  const raw = await sessionRaw();
  record("K0", "unlock in the real popup; storage.session holds only JSON metadata with a key marker",
    s0 === "unlocked" && /"\$memKey"/.test(raw) && !/"kty"|"k":/.test(raw) ? "PASS" : "FAIL", { popup: s0, session: raw.replace(/"(id|generation)":"[^"]*"/g, '"$1":"…"').slice(0, 220), timing: lastUnlockTiming, ...(s0 === "pending" ? { diag: lastPopupDiag } : {}) });

  // P1–P2: reopen after 20 s and 90 s (5 min auto-lock).
  await sleep(20_000);
  const s20 = await reopenState();
  record("P1", "reopen after 20 s (auto-lock 5 min): still unlocked, no password", s20 === "unlocked" ? "PASS" : "FAIL", { state: s20 });
  if (QUICK) notTested("P2", "reopen after 90 s idle", "--quick");
  else {
    await sleep(90_000);
    const s90 = await reopenState();
    record("P2", "reopen after 90 s idle (worker idle limit 30 s; keepalive): still unlocked", s90 === "unlocked" ? "PASS" : "FAIL", { state: s90, keepalive: await keepaliveStats() });
  }

  // P3: manual lock with the popup's lock button; keepalive stops.
  await openPopup(); await popupState();
  await popup.ev(`document.getElementById("lock").click(), true`);
  await sleep(500); await closePopup();
  const sLock = await reopenState();
  const kLock = await keepaliveStats();
  record("P3", "manual lock in the popup: locked on reopen, keepalive stopped", sLock === "locked" && kLock.stats?.running !== true ? "PASS" : "FAIL", { state: sLock, keepalive: kLock });

  // P4: short auto-lock (1 min): locked after the deadline.
  if (QUICK) notTested("P4", "auto-lock 1 min: locked after the deadline", "--quick");
  else {
    await setAutoLock(1);
    await unlockInPopup();
    await sleep(70_000);
    const k = await keepaliveStats();
    const s = await reopenState();
    record("P4", "auto-lock 1 min: reopen after 70 s is locked; keepalive stopped at the deadline", s === "locked" && k.stats?.running !== true ? "PASS" : "FAIL", { state: s, keepalive: k });
  }

  // P5: longer auto-lock (3 min): unlocked at 150 s, locked after 190 s.
  if (QUICK) notTested("P5", "auto-lock 3 min: unlocked at 150 s, locked after the deadline", "--quick");
  else {
    await setAutoLock(3);
    await msg("lock");
    await unlockInPopup();
    await sleep(150_000);
    const k150 = await keepaliveStats();
    const s150 = await reopenState();     // opening is activity: the deadline moves to now + 3 min
    await msg("lock");
    await unlockInPopup();
    await sleep(190_000);
    const s190 = await reopenState();
    record("P5", "auto-lock 3 min: reopen at 150 s unlocked (keepalive), reopen 190 s after unlock locked",
      s150 === "unlocked" && s190 === "locked" ? "PASS" : "FAIL", { at150: s150, at190: s190, keepaliveAt150: k150 });
  }
  await setAutoLock(5);

  // P6: forced worker termination; stale metadata is still in storage until the worker restarts.
  await unlockInPopup();
  const optSid = await br.attach(opt.targetId);
  await br.cdp("ServiceWorker.enable", {}, optSid);
  await br.cdp("ServiceWorker.stopAllWorkers", {}, optSid);
  await sleep(1000);
  const staleBefore = await sessionRaw();
  const sStop = await reopenState();
  record("P6", "forced worker termination: locked on reopen (stale metadata present before the restart)",
    sStop === "locked" ? "PASS" : "FAIL", { state: sStop, staleMetadataBeforeRestart: /"session"/.test(staleBefore) });

  // P7: forged stale metadata (a valid-looking record with another instance's marker).
  await opt.ev(`browser.storage.session.set({ session: { key: { $memKey: "stale:1" }, timeoutMs: 600000, lastActivity: Date.now(), deadline: Date.now() + 600000, id: "stale", generation: "x" } }).then(() => true)`);
  const sForged = await reopenState();
  const codes = await msg("getCodes");
  record("P7", "stale/forged session metadata after a restart never unlocks", sForged === "locked" && codes.ok === false && codes.error === "locked" ? "PASS" : "FAIL", { popup: sForged, getCodes: codes.error });

  // P8: unexpected worker shutdown: close the worker target itself.
  await unlockInPopup();
  const sw = (await br.targets()).find((t) => t.type === "service_worker" && t.url.startsWith(`chrome-extension://${br.extensionId}/`));
  const closed = sw ? await br.cdp("Target.closeTarget", { targetId: sw.targetId }).then((r) => r.success !== false).catch((e) => e.message) : "no worker target";
  await sleep(1000);
  const sCrash = await reopenState();
  record("P8", "unexpected worker shutdown (worker target closed): locked on reopen", closed === true && sCrash === "locked" ? "PASS" : closed === true ? "FAIL" : "NOT_TESTED", { closeTarget: closed, state: sCrash });

  // P10: browser restart with the same profile.
  await unlockInPopup();
  const profile = br.profile;
  // #75 B2: the relaunch starts only after the old browser process has exited and released the
  // profile lock (bounded; an incomplete shutdown is an explicit harness error, phase "close").
  const shutdown = await br.close({ keepProfile: true });
  br = await launchChromium({ browser: BROWSER, extensionDir: EXT, profile, port: PORT });
  await newOptionsPage();
  const sRestart = await reopenState();
  const stRestart = (await msg("status")).result;
  record("P10", "browser restart: locked, vault still initialized (unpacked extension loaded again)", sRestart === "locked" && stRestart.initialized && !stRestart.unlocked ? "PASS" : "FAIL",
    { state: sRestart, status: stRestart, shutdown, relaunchReadyMs: br.launch.readyMs });
  const sAfter = await unlockInPopup();
  record("P11", "after the restart: unlock in the popup works, codes shown", sAfter === "unlocked" ? "PASS" : "FAIL", { state: sAfter });
  // K1: cost of one keepalive ping (the worker is attached only for this measurement).
  const sw2 = (await br.targets()).find((t) => t.type === "service_worker" && t.url.startsWith(`chrome-extension://${br.extensionId}/`));
  if (sw2) {
    const sid = await br.attach(sw2.targetId);
    const ms = await br.evaluate(sid, "(async () => { const t = performance.now(); for (let i = 0; i < 200; i++) await browser.runtime.getPlatformInfo(); return +((performance.now() - t) / 200).toFixed(3); })()");
    await br.cdp("Target.detachFromTarget", { sessionId: sid }).catch(() => {});
    record("K1", "cost of one keepalive call (runtime.getPlatformInfo, mean of 200, ms)", "INFO", { ms, perHourAt20s: 180 });
  } else notTested("K1", "cost of one keepalive call", "worker not running");
  // P9: extension reload (last, see below).
  await msg("lock");
  await unlockInPopup();
  await opt.ev("(browser.runtime.reload(), true)").catch(() => {});
  await sleep(3000);
  // A DevTools-loaded unpacked extension unloads on runtime.reload() and does not come back by
  // itself (probe 2026-11-29). Loading it again from the same path keeps its ID and data, like
  // the reload button for an unpacked extension.
  let reloadMethod = "runtime.reload";
  if (!PORT && !(await br.targets()).some((t) => t.url.includes(br.extensionId))) {
    await br.cdp("Extensions.loadUnpacked", { path: EXT });
    reloadMethod = "runtime.reload + Extensions.loadUnpacked (same path, same ID)";
  }
  // Chrome 158 marks a DevTools-loaded extension as blocked after runtime.reload() (page
  // "… ist gesperrt"); then the check cannot continue. That is a harness limit, not CTA's
  // behaviour: the manual step in docs covers a normal unpacked install.
  const blocked = await (async () => { try { await newOptionsPage(); return false; } catch { return true; } })();
  if (blocked) notTested("P9", "extension reload: locked, vault still initialized", `harness: the DevTools-loaded extension is blocked after reload (${reloadMethod}); manual check`);
  else {
    const sReload = await reopenState("P9");
    const stReload = (await msg("status")).result;
    record("P9", "extension reload: locked, vault still initialized", sReload === "locked" && stReload.initialized === true && stReload.unlocked === false ? "PASS" : "FAIL", { state: sReload, status: stReload, reloadMethod, ...(sReload === "pending" ? { diag: lastPopupDiag } : {}) });
  }


} catch (e) {
  record("ERR", "harness error", "ERROR", { message: e.message, phase: e.phase ?? null, failedAfterMs: Date.now() - Date.parse(results.startedAt), lastCheck: results.checks.at(-1)?.id ?? null });
} finally {
  results.finishedAt = new Date().toISOString();
  results.gate = gate(results, CRITICAL);
  if (!results.gate.pass || results.gate.recovered.length) results.diagnostics = await diagnostics(br, OUT, `chromium-check-${Date.now()}`, { startedAt: results.startedAt });
  mkdirSync(OUT, { recursive: true });
  const name = (results.browser ?? "unknown").replace(/[^A-Za-z0-9.]+/g, "-").toLowerCase();
  writeFileSync(join(OUT, `chromium-check-${name}${QUICK ? "-quick" : ""}.json`), JSON.stringify(results, null, 2) + "\n");
  await br.close();
  const count = (v) => results.checks.filter((c) => c.verdict === v).length;
  console.log(`\n${count("PASS")} PASS, ${count("RECOVERED")} RECOVERED (popup target lost, reopened), ${count("FAIL") + count("ERROR")} FAIL/ERROR, ${count("NOT_TESTED")} NOT_TESTED; gate ${results.gate.pass ? "PASS" : "FAIL"} (critical not tested: ${results.gate.criticalNotTested.join(", ") || "none"}, missing: ${results.gate.criticalMissing.join(", ") || "none"}); environment: ${results.environment.label}`);
  process.exitCode = results.gate.pass ? 0 : 1;
}
