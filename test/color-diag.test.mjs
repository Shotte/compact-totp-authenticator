// B7 color diagnostics (#126): strict parsing, explicit failure records, no substituted colors.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRgb, colorKind, b7Colors, colorProbe } from "./browser/color-diag.mjs";

test("parseRgb accepts rgb()/rgba() with visible alpha only", () => {
  assert.deepEqual(parseRgb("rgb(26, 26, 26)"), [26, 26, 26]);
  assert.deepEqual(parseRgb("rgba(240, 239, 230, 1)"), [240, 239, 230]);
  for (const v of ["", null, undefined, "transparent", "rgba(0, 0, 0, 0)", "rgb(300, 0, 0)", "color(srgb 0.1 0.2 0.3)", "canvastext", "rgb(1, 2)"]) {
    assert.equal(parseRgb(v), null, String(v));
  }
});

test("colorKind names what was observed", () => {
  assert.equal(colorKind(undefined), "missing");
  assert.equal(colorKind(null), "missing");
  assert.equal(colorKind(""), "empty");
  assert.equal(colorKind("rgba(0, 0, 0, 0)"), "transparent");
  assert.equal(colorKind("canvastext"), "unexpected");
  assert.equal(colorKind("rgb(0, 0, 0)"), "ok");
});

test("b7Colors: valid colors become hex; any unusable one is a failure with role, raw value and state", () => {
  const fg = { selector: "#list .row .name", property: "color", value: "rgb(26, 26, 26)", found: true, connected: true, visible: true };
  const bg = { selector: "body", property: "background-color", value: "rgb(240, 239, 230)", found: true, connected: true, visible: true };
  assert.deepEqual(b7Colors(fg, bg), { fg: "#1a1a1a", bg: "#f0efe6" });
  const r = b7Colors({ ...fg, value: "", connected: false }, bg);
  assert.equal(r.fg, undefined, "no substituted color");
  assert.deepEqual(r.failure.map((f) => [f.role, f.kind, f.raw, f.selector, f.property, f.connected]), [["fg", "empty", "", "#list .row .name", "color", false]]);
  assert.deepEqual(b7Colors(undefined, { ...bg, value: "rgba(0, 0, 0, 0)" }).failure.map((f) => [f.role, f.kind]), [["fg", "missing"], ["bg", "transparent"]]);
});

test("colorProbe reads only the computed color and element state", () => {
  const el = { isConnected: true, value: "S3cret", textContent: "Mail 123456", getBoundingClientRect: () => ({ width: 100, height: 20 }) };
  Object.assign(globalThis, {
    getComputedStyle: () => ({ display: "block", visibility: "visible", getPropertyValue: (p) => (p === "color" ? "rgb(1, 2, 3)" : "") }),
    document: { readyState: "complete", querySelector: (s) => (s === "#x" ? el : null), body: { dataset: { rendered: "100" } }, documentElement: { dataset: { theme: "dark" } } },
  });
  const p = colorProbe("#x", "color");
  assert.deepEqual(p, { selector: "#x", property: "color", value: "rgb(1, 2, 3)", found: true, connected: true, visible: true, readyState: "complete", rendered: "100", theme: "dark" });
  assert.ok(!JSON.stringify(p).includes("S3cret") && !JSON.stringify(p).includes("123456"));
  assert.deepEqual(colorProbe("#missing", "color"), { selector: "#missing", property: "color", value: null, found: false });
});
