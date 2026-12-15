// clickAt diagnostics (test/browser/click-diag.mjs): what a failed out-of-view click records, and
// that no input value can enter the record.
import { test } from "node:test";
import assert from "node:assert/strict";
import { clickProbe, outOfView, isOutOfBounds, clickDiagnostic } from "./browser/click-diag.mjs";

function fakePage({ top = 300, scrollY = 0, hidden = false, cover = null, view = [1366, 683] } = {}) {
  const attrs = { type: "submit", name: "check" };
  const el = { tagName: "BUTTON", id: "", value: "S3cret-Value", isConnected: true,
    getAttribute: (k) => attrs[k] ?? null, closest: () => (hidden ? {} : null), contains: (x) => x === el,
    getBoundingClientRect: () => ({ top, bottom: top + 30, left: 300, right: 468, width: 168, height: 30 }) };
  const input = { tagName: "INPUT", id: "masterPassword", value: "BR1-Testpasswort-2026", getAttribute: (k) => ({ type: "password", name: "masterPassword" })[k] ?? null };
  Object.assign(globalThis, {
    window: globalThis, innerWidth: view[0], innerHeight: view[1], scrollX: 0, scrollY,
    location: { pathname: "/options/options.html", hash: "" }, performance: { timeOrigin: 1000.4 },
    getComputedStyle: () => ({ display: "inline-block", visibility: "visible" }),
    document: { readyState: "complete", activeElement: input, scrollingElement: { scrollHeight: 2400 },
      querySelector: () => el, elementFromPoint: () => cover ?? el },
  });
  return el;
}

test("probe: rect, scroll, viewport, focus by id/type/name only, no values", () => {
  delete globalThis.__ctaClickTarget;
  fakePage({ top: 712, scrollY: 0 });
  const p = clickProbe("#restoreExportForm button", "before");
  assert.deepEqual(p.viewport, [1366, 683]);
  assert.deepEqual(p.scroll, { x: 0, y: 0, maxY: 2400 - 683 });
  assert.equal(p.rect.top, 712);
  assert.equal(p.visible, true);
  assert.equal(p.timeOrigin, 1000);
  assert.deepEqual(p.focus, { tag: "input", id: "masterPassword", type: "password", name: "masterPassword" });
  assert.equal(outOfView(p), true, "centre at y = 727 is below a 683 px viewport");
  const text = JSON.stringify(p);
  assert.ok(!text.includes("BR1-Testpasswort-2026") && !text.includes("S3cret-Value"), "no input value or element content");
});

test("probe: replaced target, hidden target and overlay are reported", () => {
  fakePage();
  clickProbe("#b", "before");
  const replacedEl = fakePage({ top: 300 }); // a new node for the same selector
  const after = clickProbe("#b", "after-scroll");
  assert.equal(after.sameNode, false);
  assert.equal(replacedEl.isConnected, true);
  fakePage({ hidden: true });
  assert.equal(clickProbe("#b", "before").visible, false);
  fakePage({ cover: { tagName: "DIALOG", id: "replaceDialog", getAttribute: () => null } });
  assert.deepEqual(clickProbe("#b", "before").obscuredBy, { tag: "dialog", id: "replaceDialog", type: null, name: null });
  fakePage({ top: 300 });
  assert.equal(outOfView(clickProbe("#b", "before")), false);
});

test("only the documented out-of-bounds error gets diagnostics", () => {
  assert.equal(isOutOfBounds(new Error("input.performActions: move target out of bounds Move target (384, 742) is out of bounds of viewport dimensions (1366, 683)")), true);
  assert.equal(isOutOfBounds(new Error("no such element")), false);
});

test("diagnostic record: lost scroll, reload and replacement are derived from the probes", () => {
  const base = { viewport: [1366, 683], rect: { top: 330, height: 30, left: 300, width: 168 }, timeOrigin: 1, scroll: { y: 400 }, sameNode: null };
  const lost = clickDiagnostic("#b", new Error("move target out of bounds\nstack"), [{ ...base, scroll: { y: 0 } }, base, { ...base, rect: { ...base.rect, top: 727 }, scroll: { y: 0 }, sameNode: true }]);
  assert.equal(lost.error, "move target out of bounds");
  assert.deepEqual(lost.findings, { reloaded: false, scrollLost: true, replaced: false, outOfViewAfterScroll: false, obscured: false });
  const reloaded = clickDiagnostic("#b", "x", [base, base, { ...base, timeOrigin: 2, sameNode: false }]);
  assert.equal(reloaded.findings.reloaded, true);
  assert.equal(reloaded.findings.replaced, true);
});
