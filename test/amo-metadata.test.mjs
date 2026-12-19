// The AMO submission sends docs/amo-metadata-1.2.0.json; it must carry exactly the owner-approved
// text blocks of docs/AMO-LISTING-1.2.0.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const listing = fs.readFileSync(new URL("../docs/AMO-LISTING-1.2.0.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const meta = JSON.parse(fs.readFileSync(new URL("../docs/amo-metadata-1.2.0.json", import.meta.url), "utf8"));
const block = (after) => {
  const i = listing.indexOf(after);
  assert.ok(i >= 0, `marker missing: ${after}`);
  const m = listing.slice(i).match(/```text\n([\s\S]*?)\n```/);
  return m[1];
};

test("AMO metadata matches the approved listing text", () => {
  assert.deepEqual(Object.keys(meta), ["version"]);
  assert.deepEqual(meta.version.compatibility, ["firefox", "android"]);
  assert.equal(meta.version.approval_notes, block("## Reviewer notes"));
  assert.deepEqual(meta.version.release_notes, { de: block("**de:**"), "en-US": block("**en:**") });
});
