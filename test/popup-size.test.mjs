// #140: saved desktop popup height (vertical grip). Defaults stay automatic; the width is never
// stored; a saved height loads clamped to the bounds, anything else means automatic.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateSettings, DEFAULT_SETTINGS, LIST_HEIGHT, POPUP_HEIGHT, heightAfterDrag, APPEARANCE_KEYS } from "../src/lib/settings.js";

const src = (f) => readFile(new URL(`../${f}`, import.meta.url), "utf8");

test("popup height defaults to automatic; no width setting exists", () => {
  assert.equal(DEFAULT_SETTINGS.listMaxHeight, "auto");
  assert.equal(validateSettings({}).listMaxHeight, "auto");
  assert.ok(!("popupWidth" in DEFAULT_SETTINGS));
  assert.ok(!("popupWidth" in validateSettings({ popupWidth: 500 })), "an old prototype width is dropped");
});

test("a saved height loads clamped to the bounds; non-numbers fall back to automatic", () => {
  const { min, max } = LIST_HEIGHT;
  assert.equal(max, POPUP_HEIGHT);
  assert.deepEqual([300, min - 1, -5, 0, max + 1, 400.5].map((v) => validateSettings({ listMaxHeight: v }).listMaxHeight), [300, min, min, min, max, 401]);
  for (const bad of ["tall", "300", null, NaN, Infinity, true, undefined]) assert.equal(validateSettings({ listMaxHeight: bad }).listMaxHeight, "auto", String(bad));
});

test("resetting the appearance keeps the popup height (it has its own restore action)", () => {
  assert.ok(!APPEARANCE_KEYS.includes("listMaxHeight"));
});

test("the grip is vertical only and never touches the width", async () => {
  const js = await src("src/popup/popup.js");
  const grip = js.slice(js.indexOf("function setupResize()"), js.indexOf("async function init()"));
  assert.doesNotMatch(grip, /--popup-width|screenX|clientX/);
  assert.match(grip, /--list-max/);
});

test("desktop list room: 600 px popup minus list padding, footer and grip; Android keeps its caps", async () => {
  const css = await src("src/popup/popup.css");
  assert.equal(POPUP_HEIGHT - 6 - 25 - 10, 559);
  assert.match(css, /:root:not\(\[data-platform="android"\]\) #list \{ max-height: min\(var\(--list-max, 600px\), var\(--list-cap, 559px\)\); \}/);
  assert.match(css, /#resizeGrip \{\s*width: 75%; height: 10px;/);
  assert.match(css, /\n#list \{[^}]*max-height: 560px;/);
  assert.match(css, /\n#unlocked\[data-searching\] #list \{ max-height: 530px; \}/);
});

test("the grip and its setting are desktop only (hidden on Android, no grip handler there)", async () => {
  const [css, optionsCss, js, html] = await Promise.all(["src/popup/popup.css", "src/options/options.css", "src/popup/popup.js", "src/popup/popup.html"].map(src));
  assert.match(css, /:root\[data-platform="android"\] #resizeGrip \{ display: none; \}/);
  assert.match(optionsCss, /:root\[data-platform="android"\] #popupSize, :root\[data-platform="android"\] #columnsSet \{ display: none; \}/);
  assert.match(js, /if \(!android\(\)\) setupResize\(\);/);
  assert.match(html, /<\/footer>\s*<!--[^>]*-->\s*<div id="resizeGrip"/, "grip sits below the footer, apart from its controls");
});

test("the effective list height follows the popup limit, the browser window and the screen; the preference is kept", async () => {
  const js = await src("src/popup/popup.js");
  const cap = js.slice(js.indexOf("async function updateListCap()"), js.indexOf("function setupResize()"));
  assert.match(cap, /Math\.min\(POPUP_HEIGHT, win\?\.height \?\? POPUP_HEIGHT, room\)/);
  assert.match(cap, /screen\.availHeight/);
  assert.doesNotMatch(cap, /storage|listMaxHeight/, "a smaller space never overwrites the saved height");
  assert.match(js, /setInterval\(updateListCap, 1000\)/);
  assert.match(js, /\["pointerup", "pointercancel", "lostpointercapture"\]/);
});

test("columns: 1 by default (new and existing profiles), 2 on request, anything else 1; reset with the appearance", () => {
  assert.equal(DEFAULT_SETTINGS.columns, 1);
  assert.equal(validateSettings({ theme: "dark" }).columns, 1, "an existing profile without the key");
  assert.equal(validateSettings({ columns: 2 }).columns, 2);
  assert.equal(validateSettings({ columns: "2" }).columns, 2);
  for (const bad of [0, 3, "two", null, 1.5]) assert.equal(validateSettings({ columns: bad }).columns, 1, String(bad));
  assert.ok(APPEARANCE_KEYS.includes("columns"));
});

test("two columns: width from two font-scaled columns, gap and padding; one column while it does not fit", async () => {
  const [js, css] = await Promise.all([src("src/popup/popup.js"), src("src/popup/popup.css")]);
  const part = js.slice(js.indexOf("function twoColumnWidth()"), js.indexOf("// #140: desktop height grip"));
  assert.match(part, /POPUP_WIDTH\.min \* \(settings\.fontSize \/ 16\)/);
  assert.match(part, /2 \* column \+ COLUMN_GAP \+ padding/);
  assert.match(part, /padding = Math\.max\(8, scrollbarWidth\(\)\)/, "same width whether or not the list scrolls");
  assert.match(part, /measureText\("00000000"\)/, "every column fits a full 8-digit code");
  assert.match(part, /two = width <= Math\.min\(POPUP_MAX_WIDTH, win\?\.width \?\? POPUP_MAX_WIDTH, screen\.availWidth\)/);
  assert.doesNotMatch(part, /storage/, "a temporary fallback never changes the saved choice");
  assert.match(css, /:root\[data-columns="2"\] #list \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); column-gap: 8px;/);
  assert.match(js, /delete root\.dataset\.columns; \/\/ measured in the one-column layout/, "single-column width unchanged");
});

test("dragging in a small window keeps a larger saved height unless the user really chose a smaller one", () => {
  const small = { from: 326, max: 326 };
  assert.equal(heightAfterDrag(559, { ...small, to: 326 }), 559, "touched, or dragged against the limit");
  assert.equal(heightAfterDrag("auto", { ...small, to: 326 }), "auto");
  assert.equal(heightAfterDrag(559, { from: 200, to: 326, max: 326 }), 559, "back to the current limit");
  assert.equal(heightAfterDrag(559, { ...small, to: 250 }), 250, "a chosen smaller height is saved");
  assert.equal(heightAfterDrag(200, { from: 200, to: 326, max: 326 }), 326, "a chosen larger height is saved");
  assert.equal(heightAfterDrag("auto", { from: 471, to: 300, max: 559 }), 300);
});
