// G-13 reflow measurement (test/helpers/reflow.mjs): the page-side source parses, the gate
// fails on each kind of finding, and intended truncations stay excluded.
import { test } from "node:test";
import assert from "node:assert/strict";
import { REFLOW, REFLOW_EXCLUDE, reflowOk } from "./helpers/reflow.mjs";

test("REFLOW is a self-contained async function source", () => {
  assert.doesNotThrow(() => new Function(`return (${REFLOW})`));
  assert.match(REFLOW, /scrollers/);
});

test("reflowOk fails on page overflow, elements past the screen, clipped controls and hidden scrollers", () => {
  const clean = { overflowX: false, beyond: [], clipped: [], scrollers: [] };
  assert.equal(reflowOk(clean), true);
  assert.equal(reflowOk({ ...clean, overflowX: true }), false);
  assert.equal(reflowOk({ ...clean, beyond: [{ el: "#lockBtn" }] }), false);
  assert.equal(reflowOk({ ...clean, clipped: [{ el: "[tabGeneral]" }] }), false);
  assert.equal(reflowOk({ ...clean, scrollers: [{ el: "#tabs" }] }), false);
});

test("only intended truncations are excluded (popup list names and codes, appearance preview, screen-reader text)", () => {
  assert.deepEqual(REFLOW_EXCLUDE.split(",").map((x) => x.trim()), [".rows .name", ".rows .code", "#appearancePreview", ".preview", ".sr-only"]);
});
