// #140: saved desktop popup height (vertical grip). Defaults stay automatic; the width is never
// stored; a saved height loads clamped to the bounds, anything else means automatic.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateSettings, DEFAULT_SETTINGS, LIST_HEIGHT, POPUP_HEIGHT, APPEARANCE_KEYS } from "../src/lib/settings.js";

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
  assert.match(optionsCss, /:root\[data-platform="android"\] #popupSize \{ display: none; \}/);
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
