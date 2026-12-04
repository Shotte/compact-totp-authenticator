// Harness delivery rules (#31, test/browser/delivery.mjs): the guard is entered and left once
// per attempt; writes are never repeated; reads at most three attempts; every delivery error
// leaves diagnostics; a non-delivery error is thrown; an unbalanced guard fails loudly.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createMsg, guardSources, REPEATABLE } from "./browser/delivery.mjs";

const GONE = () => new Error("eval: Error: Could not establish connection. Receiving end does not exist.");

function fake({ failures = 0, error = GONE, states = ["running"] } = {}) {
  const calls = [], guardLog = [];
  let inflight = 0;
  const guard = {
    enter: async () => { inflight++; guardLog.push("enter"); return states[Math.min(guardLog.filter((g) => g === "enter").length - 1, states.length - 1)]; },
    exit: async () => { if (inflight < 1) return false; inflight--; guardLog.push("exit"); return true; },
    state: async () => "stopped",
  };
  const send = async (ctx, m) => {
    calls.push(m);
    assert.equal(inflight, 1, "the message is sent while the guard is held");
    if (failures > 0) { failures--; throw error(); }
    return { ok: true, result: m.cmd };
  };
  const log = [];
  const msg = createMsg({ send, guard, sleep: async () => {}, log });
  return { msg, calls, guardLog, log, inflight: () => inflight };
}

test("startup: a message to a running or stopped background is sent once, inside the guard", async () => {
  const f = fake({ states: ["stopped"] });
  assert.deepEqual(await f.msg("ctx", "addAccount", { revision: 1 }), { ok: true, result: "addAccount" });
  assert.equal(f.calls.length, 1);
  assert.deepEqual(f.guardLog, ["enter", "exit"]);
  assert.equal(f.inflight(), 0);
});

test("temporary receiver unavailability: a read is repeated, at most three attempts", async () => {
  const f = fake({ failures: 2 });
  assert.equal((await f.msg("ctx", "listAccounts")).ok, true);
  assert.equal(f.calls.length, 3);
  assert.equal(f.log.length, 2);
  assert.deepEqual(f.guardLog, ["enter", "exit", "enter", "exit", "enter", "exit"]);
  const g = fake({ failures: 5 });
  const r = await g.msg("ctx", "status");
  assert.equal(r.error, "delivery");
  assert.equal(g.calls.length, 3);
});

test("a write is never repeated after a delivery error; diagnostics carry state and timing", async () => {
  for (const cmd of ["setup", "addAccount", "importExport", "changePassword"]) {
    assert.equal(REPEATABLE.has(cmd), false, cmd);
    const f = fake({ failures: 1, states: ["running"] });
    const r = await f.msg("ctx", cmd, { revision: 7 });
    assert.equal(r.ok, false);
    assert.equal(r.error, "delivery");
    assert.equal(f.calls.length, 1, `${cmd} sent once`);
    assert.equal(f.inflight(), 0);
    const d = r.diagnostics;
    assert.equal(d.cmd, cmd);
    assert.equal(d.attempt, 1);
    assert.equal(d.stateBefore, "running");
    assert.equal(d.stateAfter, "stopped");
    assert.ok(Number.isFinite(d.elapsedMs) && typeof d.at === "string");
  }
});

test("any other error is thrown, and the guard is still released", async () => {
  const f = fake({ failures: 1, error: () => new Error("eval: TypeError: boom") });
  await assert.rejects(f.msg("ctx", "getCodes"), /boom/);
  assert.equal(f.inflight(), 0);
  assert.equal(f.log.length, 0);
});

test("an unbalanced guard fails loudly instead of blocking later suspensions", async () => {
  const msg = createMsg({ send: async () => ({ ok: true }), sleep: async () => {},
    guard: { enter: async () => "running", exit: async () => false, state: async () => "running" } });
  await assert.rejects(msg("ctx", "status"), /unbalanced exit/);
});

test("guard sources: only Firefox's own reset-idle path, guarded by the in-flight count", () => {
  const g = guardSources("{id}");
  for (const src of Object.values(g)) assert.doesNotThrow(() => new Function(`return (${src})`), src);
  assert.match(g.enter, /background-script-reset-idle/);
  assert.match(g.enter, /g\.inflight > 0/);
  assert.match(g.enter, /=== "suspending"/);
  assert.doesNotMatch(g.enter + g.exit, /wakeupBackground|terminateBackground|setTimeout/);
});
