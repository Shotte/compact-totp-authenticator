// Gate rules of the Chromium harnesses (test/chromium/report.mjs): an invalid attempt never
// passes; critical NOT_TESTED or missing results fail the run; causes are labelled.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gate, environment, dirListing, pageState } from "./chromium/report.mjs";
import { launchWithPretestRecovery, isPretestLaunchFailure } from "./chromium/cdp.mjs";

const run = (checks) => ({ checks: checks.map(([id, verdict, details = {}]) => ({ id, verdict, details })) });

test("gate passes only when every critical check passed", () => {
  assert.equal(gate(run([["A", "PASS"], ["B", "PASS"], ["X", "NOT_TESTED", { why: "layout" }]]), ["A", "B"]).pass, true, "non-critical NOT_TESTED does not gate");
  const notTested = gate(run([["A", "PASS"], ["B", "NOT_TESTED", { why: "popup closed" }]]), ["A", "B"]);
  assert.equal(notTested.pass, false);
  assert.deepEqual(notTested.criticalNotTested, ["B"]);
  const missing = gate(run([["A", "PASS"]]), ["A", "B"]);
  assert.equal(missing.pass, false);
  assert.deepEqual(missing.criticalMissing, ["B"]);
  assert.equal(gate(run([["A", "PASS"], ["Y", "FAIL"]]), ["A"]).pass, false, "any FAIL fails the run");
  assert.equal(gate(run([["A", "PASS"], ["ERR", "ERROR"]]), ["A"]).pass, false, "any harness ERROR fails the run");
  assert.equal(gate(run([["A", "PLATFORM_DIFFERENCE", { why: "x" }]]), []).pass, true, "a documented platform difference does not gate");
});

test("every non-PASS result names a product or infrastructure cause", () => {
  const r = run([["A", "FAIL"], ["B", "ERROR"], ["C", "NOT_TESTED", { why: "popup closed by the browser" }]]);
  gate(r, []);
  assert.match(r.checks[0].cause, /^product/);
  assert.match(r.checks[1].cause, /^infrastructure: harness/);
  assert.match(r.checks[2].cause, /^infrastructure: not measurable \(popup closed by the browser\)/);
});

test("the execution environment is always labelled", () => {
  const e = environment();
  assert.ok(e.label && (e.kind === "ci" || e.kind === "local"));
  if (e.kind === "local") assert.equal(e.isolated, false);
});

// #75 pretest recovery: one restart, only for a failed first launch with a fresh profile.
const launchFail = (phase, message = "Extensions.loadUnpacked: no answer within 90 s") => Object.assign(new Error(message), { phase, elapsedMs: 90000 });
function fakeLauncher(outcomes) {
  const calls = [];
  const launch = async (opts) => { calls.push(opts); const o = outcomes[calls.length - 1]; if (o instanceof Error) throw o; return { version: "fake", ...o }; };
  return { launch, calls, wait: async () => {}, logs: [], log(m) { this.logs.push(m); } };
}

test("pretest recovery: a failed first launch is restarted once with a fresh profile and reported", async () => {
  const f = fakeLauncher([launchFail("load-extension"), {}]);
  const br = await launchWithPretestRecovery({ browser: "b", extensionDir: "e" }, { launch: f.launch, wait: f.wait, log: (m) => f.logs.push(m) });
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[1].profile, undefined, "fresh profile for the restart");
  assert.deepEqual(br.recovery, { restarts: 1, firstError: { message: "Extensions.loadUnpacked: no answer within 90 s", phase: "load-extension", elapsedMs: 90000 } });
  assert.match(f.logs[0], /^RECOVERY .*load-extension/, "the recovery is reported, not hidden");
});

test("pretest recovery: at most one restart; the second failure fails the run and keeps the first", async () => {
  const f = fakeLauncher([launchFail("connect", "DevTools port not reachable"), launchFail("load-extension")]);
  await assert.rejects(launchWithPretestRecovery({ browser: "b", extensionDir: "e" }, { launch: f.launch, wait: f.wait, log: () => {} }),
    (e) => /after one pretest restart; first failure: connect: DevTools port not reachable/.test(e.message) && e.recovery.recovered === false);
  assert.equal(f.calls.length, 2, "never a third attempt");
});

test("pretest recovery: no restart for a relaunch during the tests (same profile) or for a non-launch error", async () => {
  for (const [opts, err] of [[{ browser: "b", extensionDir: "e", profile: "C:/p" }, launchFail("load-extension")], [{ browser: "b", extensionDir: "e" }, new Error("C2-6 status failed")]]) {
    const f = fakeLauncher([err, {}]);
    await assert.rejects(launchWithPretestRecovery(opts, { launch: f.launch, wait: f.wait, log: () => {} }));
    assert.equal(f.calls.length, 1);
  }
  assert.equal(isPretestLaunchFailure(launchFail("ready"), {}), true);
  assert.equal(isPretestLaunchFailure(launchFail(undefined), {}), false);
});

test("a recovered launch never turns a failed check into a passing run", () => {
  const r = { pretestRecovery: { restarts: 1 }, checks: [{ id: "A", verdict: "PASS" }, { id: "B3-copy", verdict: "FAIL", details: {} }] };
  const g = gate(r, ["A"]);
  assert.equal(g.pass, false);
  assert.deepEqual(g.failures, ["B3-copy"]);
});

test("failure diagnostics: download folder metadata without content; page state never throws", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cta-diag-"));
  try {
    writeFileSync(join(dir, "downloads.htm"), "<html>synthetic</html>");
    const [entry] = dirListing(dir);
    assert.equal(entry.name, "downloads.htm");
    assert.equal(entry.size, 22);
    assert.match(entry.sha256, /^[0-9a-f]{64}$/);
    assert.ok(!JSON.stringify(entry).includes("synthetic"), "no file content in the report");
    assert.deepEqual(dirListing(join(dir, "missing"))[0].error, "ENOENT");
    assert.deepEqual(await pageState({ ev: async () => { throw new Error("target closed"); } }), { error: "target closed" });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
