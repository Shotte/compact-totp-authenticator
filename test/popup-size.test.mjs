// Prototype #140: saved desktop popup size. Defaults stay automatic; out-of-range or foreign
// values fall back to automatic, so a stored value can never push the popup past 800 x 600.
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateSettings, DEFAULT_SETTINGS, POPUP_SIZE, APPEARANCE_KEYS } from "../src/lib/settings.js";

test("popup size defaults to automatic", () => {
  assert.equal(DEFAULT_SETTINGS.popupWidth, "auto");
  assert.equal(DEFAULT_SETTINGS.listMaxHeight, "auto");
  assert.equal(validateSettings({}).popupWidth, "auto");
});

test("saved popup sizes load clamped to the bounds; non-numbers fall back to automatic", () => {
  assert.deepEqual([420, 300].map((v, i) => validateSettings({ popupWidth: v, listMaxHeight: [300, 420][i] })).map((s) => [s.popupWidth, s.listMaxHeight]), [[420, 300], [300, 420]]);
  const w = POPUP_SIZE.width, l = POPUP_SIZE.list;
  assert.deepEqual([w.min - 1, -1, 0, w.max + 1, 400.5].map((v) => validateSettings({ popupWidth: v }).popupWidth), [w.min, w.min, w.min, w.max, 401]);
  assert.deepEqual([l.min - 1, l.max + 1].map((v) => validateSettings({ listMaxHeight: v }).listMaxHeight), [l.min, l.max]);
  for (const bad of ["wide", "300", null, NaN, Infinity, true]) assert.equal(validateSettings({ popupWidth: bad }).popupWidth, "auto", String(bad));
  for (const bad of ["tall", undefined]) assert.equal(validateSettings({ listMaxHeight: bad }).listMaxHeight, "auto", String(bad));
  assert.ok(POPUP_SIZE.width.max <= 800 && POPUP_SIZE.list.max <= 600);
});

test("resetting the appearance keeps the popup size (it has its own restore action)", () => {
  assert.ok(!APPEARANCE_KEYS.includes("popupWidth") && !APPEARANCE_KEYS.includes("listMaxHeight"));
});

test("the resize grip and its setting are desktop only (hidden on Android, no grip handler there)", async () => {
  const { readFile } = await import("node:fs/promises");
  const [popupCss, optionsCss, popupJs] = await Promise.all(["src/popup/popup.css", "src/options/options.css", "src/popup/popup.js"].map((f) => readFile(new URL(`../${f}`, import.meta.url), "utf8")));
  assert.match(popupCss, /:root\[data-platform="android"\] #resizeGrip \{ display: none; \}/);
  assert.match(optionsCss, /:root\[data-platform="android"\] #popupSize \{ display: none; \}/);
  assert.match(popupJs, /if \(!android\(\)\) setupResize\(\);/);
});

test("the grip has its own inset hit area with a gap to the gear (desktop footer)", async () => {
  const { readFile } = await import("node:fs/promises");
  const css = await readFile(new URL("../src/popup/popup.css", import.meta.url), "utf8");
  const px = (re) => Number(css.match(re)[1]);
  const inset = px(/#resizeGrip \{[^}]*right: (\d+)px/), size = px(/#resizeGrip \{[^}]*width: (\d+)px/);
  const pad = px(/:root:not\(\[data-platform="android"\]\) footer \{ padding-right: (\d+)px/);
  assert.ok(inset >= 2 && size >= 16, "inset hit area of at least 16 px");
  assert.ok(pad - (inset + size) >= 4, "at least 4 px between the gear and the grip's hit area");
});
