// #115: recovery of a lost popup target in the Chromium suite (B3-real-1). A recovered check is
// RECOVERED, never PASS; a second loss, a failed reopen or a popup that never gets ready is FAIL.
import { test } from "node:test";
import assert from "node:assert/strict";
import { withPopupRecovery, recoveryVerdict } from "./chromium/report.mjs";

const lost = () => { throw new Error("Session with given id not found."); };
const gone = async () => true;
const ready = async () => ({ ok: true, ms: 5 });

test("no loss: one read, no reopen, PASS", async () => {
  let reopens = 0;
  const r = await withPopupRecovery({ read: async () => "m", targetGone: gone, reopen: async () => reopens++, ready });
  assert.deepEqual(r, { value: "m", recovery: null });
  assert.equal(reopens, 0);
  assert.equal(recoveryVerdict(true, r.recovery), "PASS");
});

test("documented loss: reopened once, measured again, RECOVERED (never PASS)", async () => {
  let reads = 0, reopens = 0;
  const r = await withPopupRecovery({ read: async () => (reads++ ? "m2" : lost()), targetGone: gone, reopen: async () => reopens++, ready });
  assert.equal(r.value, "m2");
  assert.equal(reopens, 1);
  assert.equal(r.recovery.ok, true);
  assert.match(r.recovery.loss.error, /Session with given id not found/);
  assert.equal(recoveryVerdict(true, r.recovery), "RECOVERED");
  assert.equal(recoveryVerdict(false, r.recovery), "FAIL", "a wrong layout after recovery stays FAIL");
});

test("second loss after the reopen: failed recovery, FAIL, no second reopen", async () => {
  let reopens = 0;
  const r = await withPopupRecovery({ read: async () => lost(), targetGone: gone, reopen: async () => reopens++, ready });
  assert.equal(reopens, 1);
  assert.equal(r.value, null);
  assert.equal(r.recovery.ok, false);
  assert.equal(recoveryVerdict(true, r.recovery), "FAIL");
});

test("reopened popup never gets ready, or the reopen fails: FAIL", async () => {
  let reads = 0;
  const notReady = await withPopupRecovery({ read: async () => (reads++ ? "m2" : lost()), targetGone: gone, reopen: async () => {}, ready: async () => ({ ok: false, ms: 8000 }) });
  assert.equal(notReady.recovery.ok, false);
  assert.equal(reads, 1, "no measurement on a popup that is not ready");
  const reopenFails = await withPopupRecovery({ read: async () => lost(), targetGone: gone, reopen: async () => { throw new Error("toolbar popup did not open after 3 attempts"); }, ready });
  assert.equal(reopenFails.recovery.ok, false);
  assert.match(reopenFails.recovery.error, /did not open/);
});

test("strict detection: other errors, or a target still listed, are rethrown unchanged", async () => {
  let reopens = 0;
  const reopen = async () => reopens++;
  await assert.rejects(withPopupRecovery({ read: async () => { throw new TypeError("x is null"); }, targetGone: gone, reopen, ready }), TypeError);
  await assert.rejects(withPopupRecovery({ read: async () => lost(), targetGone: async () => false, reopen, ready }), /Session with given id not found/);
  assert.equal(reopens, 0);
});
