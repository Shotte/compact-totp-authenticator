// Gate rules of the Chromium harnesses (test/chromium/report.mjs): an invalid attempt never
// passes; critical NOT_TESTED or missing results fail the run; causes are labelled.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gate, environment } from "./chromium/report.mjs";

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
