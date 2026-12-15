// Result gating and diagnostics for the Chromium harnesses (1.1-B2, owner rules 2026-11-30):
// - every result names its execution environment; local runs are marked as possibly affected by
//   user input on a shared desktop;
// - an invalid attempt is never PASS; each non-PASS result says whether its cause is the product
//   (a check condition failed) or the test infrastructure (harness error, not measurable);
// - security-critical checks gate the run: FAIL, ERROR, NOT_TESTED or a missing result of a
//   critical check fails the run (exit 1), so a required CI job cannot pass on them;
// - on any gating problem, screenshots of the open extension pages and the target list are kept
//   next to the results as diagnostic evidence.
import { mkdirSync, writeFileSync, readdirSync, statSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

export function environment() {
  if (process.env.GITHUB_ACTIONS) {
    return { kind: "ci", label: `GitHub Actions, ${process.env.RUNNER_OS ?? "?"} ${process.env.ImageOS ?? ""}`.trim(),
      isolated: true, run: process.env.GITHUB_RUN_ID ?? null, attempt: process.env.GITHUB_RUN_ATTEMPT ?? null };
  }
  // CTA_TEST_ISOLATED=1: a dedicated test account without a shared desktop (the owner's test VM).
  if (process.env.CTA_TEST_ISOLATED === "1") {
    return { kind: "test-vm", label: process.env.CTA_TEST_ENV ?? "dedicated test account", isolated: true,
      note: "dedicated non-administrative test account; no shared desktop; supplementary compatibility evidence, not a required CI gate" };
  }
  return { kind: "local", label: process.env.CTA_TEST_ENV ?? "local workstation (interactive desktop)", isolated: false,
    note: "local GUI run: mouse clicks or focus changes on this desktop can affect it; not used as unattended regression evidence" };
}

export function gate(results, critical) {
  const byId = new Map(results.checks.map((c) => [c.id, c]));
  for (const c of results.checks) {
    if (c.verdict === "FAIL") c.cause = "product: the check condition failed";
    else if (c.verdict === "ERROR") c.cause = "infrastructure: harness error";
    else if (c.verdict === "NOT_TESTED") c.cause = `infrastructure: not measurable (${c.details?.why ?? c.details?.reason ?? "no reason recorded"})`;
  }
  const failures = results.checks.filter((c) => c.verdict === "FAIL").map((c) => c.id);
  const errors = results.checks.filter((c) => c.verdict === "ERROR").map((c) => c.id);
  const criticalNotTested = critical.filter((id) => byId.get(id)?.verdict === "NOT_TESTED");
  const criticalMissing = critical.filter((id) => !byId.has(id));
  // #115: RECOVERED = passed only after the popup target was lost and the popup reopened. It does
  // not fail the run, but it is listed apart and never counted as a first-attempt PASS.
  const recovered = results.checks.filter((c) => c.verdict === "RECOVERED").map((c) => c.id);
  const pass = !failures.length && !errors.length && !criticalNotTested.length && !criticalMissing.length;
  return { pass, critical, failures, errors, criticalNotTested, criticalMissing, recovered,
    rule: "FAIL, ERROR, or a critical check that is NOT_TESTED or missing fails the run; RECOVERED is reported separately" };
}

// Failure diagnostics (#75). Every probe has a short deadline, so a browser that no longer
// answers cannot stall the report. Nothing from page content or storage is copied: only target
// types and extension-relative URLs, window state, page visibility and focus, browser events
// (download names and URLs, target lifecycle) and file metadata of the download folder.
export const within = (p, ms = 5000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`no answer within ${ms} ms`)), ms))]);
const relative = (br, url) => (typeof url === "string" ? url.replace(/chrome-extension:\/\/[^/]+/g, "chrome-extension://<cta>") : url); // also inside blob: URLs

// Visibility and focus of a page, for timing-dependent checks (timers of hidden pages are throttled).
export async function pageState(page) {
  try { return await within(page.ev(`({ visibilityState: document.visibilityState, hasFocus: document.hasFocus() })`), 3000); }
  catch (e) { return { error: e.message }; }
}

// Name, size, mtime and SHA-256 of every file in a folder (never the content).
export function dirListing(dir) {
  try {
    return readdirSync(dir).map((name) => {
      try {
        const s = statSync(join(dir, name));
        let sha256 = null;
        try { sha256 = createHash("sha256").update(readFileSync(join(dir, name))).digest("hex"); } catch (e) { sha256 = `unreadable: ${e.code ?? e.message}`; }
        return { name, size: s.size, mtime: s.mtime.toISOString(), sha256 };
      } catch (e) { return { name, error: e.code ?? e.message }; }
    });
  } catch (e) { return [{ error: e.code ?? e.message }]; }
}

export async function diagnostics(br, outDir, prefix, { startedAt, downloadDir } = {}) {
  const saved = [];
  const out = { saved, targets: [], elapsedMs: startedAt ? Date.now() - Date.parse(startedAt) : null };
  if (downloadDir) out.downloads = dirListing(downloadDir);
  if (!br) return out;
  out.launch = br.launch ?? null;
  out.events = (br.events?.() ?? []).map((e) => ({ ...e, url: relative(br, e.url) }));
  let targets = [];
  try { targets = await within(br.targets()); } catch (e) { out.browser = `not answering: ${e.message}`; return out; }
  out.browser = "answering";
  mkdirSync(outDir, { recursive: true });
  for (const t of targets.filter((x) => x.type === "page" && x.url.startsWith(`chrome-extension://${br.extensionId}/`))) {
    try {
      const sid = await within(br.attach(t.targetId));
      const shot = await within(br.cdp("Page.captureScreenshot", { format: "png" }, sid));
      const file = `${prefix}-diag-${saved.length + 1}.png`;
      writeFileSync(join(outDir, file), Buffer.from(shot.data, "base64"));
      saved.push({ file, url: relative(br, t.url) });
    } catch { /* page gone */ }
  }
  out.targets = await Promise.all(targets.map(async (t) => {
    const entry = { type: t.type, url: relative(br, t.url), attached: t.attached };
    if (t.type === "page") {
      try { entry.window = (await within(br.cdp("Browser.getWindowForTarget", { targetId: t.targetId }), 3000)).bounds?.windowState; } catch (e) { entry.window = `unknown: ${e.message}`; }
    }
    return entry;
  }));
  out.extensionWorker = targets.some((t) => t.type === "service_worker" && t.url.startsWith(`chrome-extension://${br.extensionId}/`));
  return out;
}

// #75 B1: verdict of a popup check. A browser-closed popup that ended the measurement is
// NOT_TESTED (no valid measurement; a critical check then still fails the gate). A complete
// observation counts as it is, and an incomplete one in a popup that stayed open is a product FAIL.
export function popupCheckVerdict({ passed, closedByBrowser }) {
  if (passed) return "PASS";
  return closedByBrowser ? "NOT_TESTED" : "FAIL";
}

// #75 C4-3: problems of the coordinated "lock during an export" races; the check passes only
// with none. Each race holds the export inside one of its PBKDF2 derivations (service-worker
// hook), locks, confirms the lock in storage.session and only then releases the export. Times
// are Date.now() of page and service worker (one clock). An export result after a confirmed
// lock is a product failure; a race whose order cannot be shown is never counted as a pass.
export function lockRaceProblems(races, expectedStages) {
  const problems = [];
  if (races.length !== expectedStages) problems.push(`${races.length} of ${expectedStages} races ran`);
  for (const r of races) {
    const at = `${r.condition}/${r.stage}`;
    if (r.held == null) { problems.push(`${at}: the export never reached the held derivation`); continue; }
    const order = [["held", r.held], ["lockSent", r.lockSent], ["lockConfirmed", r.lockConfirmed], ["released", r.released], ["exportReply", r.exportReply]];
    for (let i = 1; i < order.length; i++) {
      if (!(Number.isFinite(order[i][1]) && order[i][1] >= order[i - 1][1])) { problems.push(`${at}: ${order[i][0]} not after ${order[i - 1][0]}`); break; }
    }
    if (r.exportReplyBeforeRelease) problems.push(`${at}: the export answered while it was held`);
    if (!r.lockOk) problems.push(`${at}: the lock command failed`);
    if (r.sessionAfterLock) problems.push(`${at}: the session was still in storage after the lock`);
    if (r.ok !== false || r.error !== "locked" || r.hasResult) problems.push(`${at}: the export returned ${JSON.stringify({ ok: r.ok, error: r.error, hasResult: r.hasResult })} after a confirmed lock`);
  }
  return problems;
}

// #115: documented loss of the popup target. Only these DevTools messages count, and only when the
// lost target is also gone from the browser's target list (checked by the caller's targetGone).
export const POPUP_LOSS = /Session with given id not found|No target with given id|Target closed|Inspected target navigated or closed/;

// Runs read() once. On a documented popup loss it reopens the popup exactly once, waits until
// ready() confirms the new popup (a condition, not a fixed sleep) and runs read() again on the new
// popup. A second loss, a failed reopen or a popup that never gets ready is a failed recovery.
// Any other error is rethrown unchanged.
export async function withPopupRecovery({ read, targetGone, reopen, ready }) {
  try { return { value: await read(), recovery: null }; } catch (e) {
    const error = String(e?.message ?? e).slice(0, 200);
    if (!POPUP_LOSS.test(error) || !(await targetGone())) throw e;
    const loss = { error, at: new Date().toISOString() };
    try {
      await reopen();
      const readiness = await ready();
      if (!readiness.ok) return { value: null, recovery: { loss, ok: false, readiness } };
      return { value: await read(), recovery: { loss, ok: true, readiness } };
    } catch (e2) {
      return { value: null, recovery: { loss, ok: false, error: String(e2?.message ?? e2).slice(0, 200) } };
    }
  }
}

// A check that passed only after a recovery is RECOVERED, never PASS; a failed recovery is FAIL.
export const recoveryVerdict = (pass, recovery) => (!pass || (recovery && !recovery.ok) ? "FAIL" : recovery ? "RECOVERED" : "PASS");
