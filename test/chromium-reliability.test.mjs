// #75: the CI reliability rules of the Chromium harness, without a browser.
// B3 export checks from download events, B1 popup verdicts, B2 shutdown synchronisation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { downloadsSince, checkExport, checkNoExport } from "./chromium/downloads.mjs";
import { popupCheckVerdict, gate, lockRaceProblems } from "./chromium/report.mjs";
import { waitForExit, waitForLockRelease } from "./chromium/cdp.mjs";

const EXT = "abcdefghijklmnopabcdefghijklmnop";
const begin = (ms, guid, file, url = `blob:chrome-extension://${EXT}/1234`) => ({ ms, method: "Browser.downloadWillBegin", guid, file, url });
const done = (ms, guid) => ({ ms, method: "Browser.downloadProgress", guid, state: "completed" });
const EXPORT = "cta-export-2026-12-07.json";

test("B3: downloads since a mark, merged with their final state", () => {
  const ev = [begin(5, "old", "x.json"), done(6, "old"), begin(20, "g1", EXPORT), done(25, "g1")];
  assert.deepEqual(downloadsSince(ev, 10).map((d) => [d.file, d.state]), [[EXPORT, "completed"]]);
});

test("B3 C4-1: the export must be exactly one completed download from the extension, present on disk", () => {
  const ok = checkExport({ begun: downloadsSince([begin(1, "g", EXPORT), done(2, "g")], 0), files: [EXPORT, "downloads.htm"], extensionId: EXT });
  assert.equal(ok.ok, true, ok.problems.join("; "));
  assert.deepEqual(ok.foreign, ["downloads.htm"], "Chrome's own file is listed, not counted");
  const missing = checkExport({ begun: [], files: ["downloads.htm"], extensionId: EXT });
  assert.equal(missing.ok, false, "a missing export fails");
  assert.match(missing.problems[0], /exactly one download, saw 0/);
  const notOnDisk = checkExport({ begun: downloadsSince([begin(1, "g", EXPORT), done(2, "g")], 0), files: [], extensionId: EXT });
  assert.equal(notOnDisk.ok, false);
  const foreignUrl = checkExport({ begun: downloadsSince([begin(1, "g", EXPORT, "https://example.org/x"), done(2, "g")], 0), files: [EXPORT], extensionId: EXT });
  assert.equal(foreignUrl.ok, false, "an export not from the extension's blob URL fails");
  const unfinished = checkExport({ begun: downloadsSince([begin(1, "g", EXPORT)], 0), files: [EXPORT], extensionId: EXT });
  assert.equal(unfinished.ok, false, "an unfinished download fails");
  const two = checkExport({ begun: downloadsSince([begin(1, "a", EXPORT), done(2, "a"), begin(3, "b", "other.json"), done(4, "b")], 0), files: [EXPORT, "other.json"], extensionId: EXT });
  assert.equal(two.ok, false, "an extra download fails");
});

test("B3 C4-2: a refused export starts no download and leaves no export file; Chrome's downloads.htm is only recorded", () => {
  const foreignOnly = checkNoExport({ begun: [], files: ["downloads.htm", "downloads.htm (1)"] });
  assert.equal(foreignOnly.ok, true);
  assert.deepEqual(foreignOnly.foreign, ["downloads.htm", "downloads.htm (1)"]);
  const prohibited = checkNoExport({ begun: downloadsSince([begin(1, "g", EXPORT)], 0), files: [] });
  assert.equal(prohibited.ok, false, "a begun export fails even before it reaches the disk");
  const anyDownload = checkNoExport({ begun: downloadsSince([begin(1, "g", "downloads.htm")], 0), files: ["downloads.htm"] });
  assert.equal(anyDownload.ok, false, "any download the browser reports fails, whatever its name");
  const fileWithoutEvent = checkNoExport({ begun: [], files: [EXPORT] });
  assert.equal(fileWithoutEvent.ok, false, "an export file fails even without a download event");
});

test("B1: a browser-closed popup is NOT_TESTED, never PASS, and a critical NOT_TESTED still fails the gate", () => {
  assert.equal(popupCheckVerdict({ passed: true, closedByBrowser: true }), "PASS", "a complete observation stands");
  assert.equal(popupCheckVerdict({ passed: false, closedByBrowser: true }), "NOT_TESTED");
  assert.equal(popupCheckVerdict({ passed: false, closedByBrowser: false }), "FAIL", "an open popup that did not reset is a product failure");
  const g = gate({ checks: [{ id: "B3-copy", verdict: "NOT_TESTED", details: { why: "the browser closed the toolbar popup" } }] }, ["B3-copy"]);
  assert.equal(g.pass, false);
  assert.deepEqual(g.criticalNotTested, ["B3-copy"]);
});

test("B2: waitForExit resolves on the real exit and gives up after its bound", async () => {
  const quick = spawn(process.execPath, ["-e", "setTimeout(() => {}, 150)"]);
  assert.equal(await waitForExit(quick, 5000), true);
  assert.equal(await waitForExit(quick, 10), true, "an exited process resolves at once");
  const slow = spawn(process.execPath, ["-e", "setTimeout(() => {}, 10000)"]);
  try {
    const t = Date.now();
    assert.equal(await waitForExit(slow, 200), false);
    assert.ok(Date.now() - t < 2000, "bounded");
  } finally { slow.kill(); }
});

test("B2: waitForLockRelease reports whether the lock was seen and released within the bound", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cta-lock-"));
  try {
    assert.deepEqual((({ released, seen }) => ({ released, seen }))(await waitForLockRelease(dir, 100)), { released: true, seen: false });
    writeFileSync(join(dir, "lockfile"), "");
    setTimeout(() => rmSync(join(dir, "lockfile"), { force: true }), 300);
    const r = await waitForLockRelease(dir, 3000);
    assert.equal(r.released, true);
    assert.equal(r.seen, true);
    assert.ok(r.ms >= 200);
    writeFileSync(join(dir, "lockfile"), "");
    assert.equal((await waitForLockRelease(dir, 200)).released, false, "a lock that stays is reported, not ignored");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("#75 C4-3: a coordinated lock race passes only in the order held, lock sent, lock confirmed, released, export reply, with 'locked' and no result", () => {
  const good = (condition, stage, t = 1000) => ({ condition, stage, held: t, lockSent: t + 5, lockConfirmed: t + 6, released: t + 7, exportReply: t + 400,
    lockOk: true, sessionAfterLock: false, exportReplyBeforeRelease: false, ok: false, error: "locked", hasResult: false });
  const all = ["front", "backgroundTab", "minimized"].flatMap((c) => ["authorize", "seal", "selfCheck"].map((s) => good(c, s)));
  assert.deepEqual(lockRaceProblems(all, 9), []);
  const one = (patch) => lockRaceProblems([{ ...good("backgroundTab", "seal"), ...patch }], 1);
  // product failures
  assert.match(one({ ok: true, error: null, hasResult: true })[0], /returned .* after a confirmed lock/, "an export result after a confirmed lock fails");
  assert.match(one({ sessionAfterLock: true })[0], /still in storage/, "a lock that left the session fails");
  assert.match(one({ exportReplyBeforeRelease: true })[0], /answered while it was held/);
  // the throttled-timer case of the old check (lock sent only after the export answered) is never a pass
  assert.match(one({ lockSent: 1500, lockConfirmed: 1501, released: 1502, exportReply: 1400 })[0], /exportReply not after released/);
  assert.match(one({ lockConfirmed: 1008, released: 1007 })[0], /released not after lockConfirmed/);
  assert.match(one({ held: null })[0], /never reached the held derivation/, "a hook that never held the export is no measurement");
  assert.match(one({ exportReply: null })[0], /exportReply not after released/, "an export that never answered fails");
  assert.match(lockRaceProblems(all.slice(1), 9)[0], /8 of 9 races ran/);
});
