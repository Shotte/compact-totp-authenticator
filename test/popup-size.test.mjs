// #140: on desktop the toolbar icon opens the code view in its own resizable window (a toolbar
// popup stops at 600 px). The window height is saved per profile; the width is never stored.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateSettings, DEFAULT_SETTINGS, WINDOW_HEIGHT, LIST_MIN_HEIGHT, APPEARANCE_KEYS } from "../src/lib/settings.js";

const src = (f) => readFile(new URL(`../${f}`, import.meta.url), "utf8");

test("window height defaults to automatic; no width or popup-list setting exists", () => {
  assert.equal(DEFAULT_SETTINGS.windowHeight, "auto");
  assert.equal(validateSettings({}).windowHeight, "auto");
  for (const old of ["popupWidth", "listMaxHeight"]) {
    assert.ok(!(old in DEFAULT_SETTINGS));
    assert.ok(!(old in validateSettings({ [old]: 300 })), `an earlier prototype value (${old}) is dropped`);
  }
});

test("a saved window height loads clamped to the bounds; non-numbers fall back to automatic", () => {
  const { min, max } = WINDOW_HEIGHT;
  assert.deepEqual([900, min - 1, -5, 0, max + 1, 700.5].map((v) => validateSettings({ windowHeight: v }).windowHeight), [900, min, min, min, max, 701]);
  for (const bad of ["tall", "900", null, NaN, Infinity, true, undefined]) assert.equal(validateSettings({ windowHeight: bad }).windowHeight, "auto", String(bad));
  assert.ok(max >= 2160 && LIST_MIN_HEIGHT >= 31, "taller than any toolbar popup; the list minimum holds one row at 20 px");
});

test("resetting the appearance keeps the window height (it has its own restore action)", () => {
  assert.ok(!APPEARANCE_KEYS.includes("windowHeight"));
});

test("desktop: one click on the icon opens or focuses the code window; Android keeps the popup", async () => {
  const [bg, manifest] = await Promise.all([src("src/background.js"), src("src/manifest.json")]);
  assert.equal(JSON.parse(manifest).action.default_popup, "popup/popup.html", "the popup stays the manifest default (Android)");
  assert.match(bg, /p\.os !== "android"[\s\S]*if \(d\) browser\.action\.setPopup\(\{ popup: "" \}\)/);
  assert.match(bg, /browser\.action\.onClicked\.addListener\(\(tab\) => \{ openCodeWindow\(tab\); \}\)/);
  assert.match(bg, /browser\.windows\.create\(\{ url: CODE_VIEW, type: "popup"/);
  assert.match(bg, /browser\.windows\.update\(cur\.id, \{ focused: true \}\)/, "a second click focuses the open window");
});

test("the code window grip changes only the height, within the screen and above the list minimum", async () => {
  const js = await src("src/popup/popup.js");
  const part = js.slice(js.indexOf("function setupCodeWindow()"), js.indexOf("async function init()"));
  assert.doesNotMatch(part, /width|screenX|clientX/);
  assert.match(part, /Math\.max\(start\.min, Math\.min\(start\.max, start\.h \+ ev\.screenY - start\.y\)\)/);
  assert.match(js, /const screenRoom = \(\) => \(screen\.availTop \?\? 0\) \+ screen\.availHeight/);
  assert.match(js, /LIST_MIN_HEIGHT\);/);
  assert.match(part, /\["pointerup", "pointercancel", "lostpointercapture"\]/, "saved even if the browser ends the capture");
});

test("the code window follows the vault state at once and keeps the popup's behaviour", async () => {
  const js = await src("src/popup/popup.js");
  assert.match(js, /if \(shown === "unlocked" && !st\.unlocked\) showLocked\(/);
  assert.match(js, /if \(!android\(\) && !CODE_WINDOW && isToolbarPopup\) \{ await call\("openCodeWindow"\)/, "only a real toolbar popup hands over");
});

test("the grip and its setting are desktop only (Android: no grip, no setting, popup caps unchanged)", async () => {
  const [css, optionsCss, html] = await Promise.all(["src/popup/popup.css", "src/options/options.css", "src/popup/popup.html"].map(src));
  assert.match(css, /#resizeGrip \{\s*display: none;/);
  assert.match(css, /:root\[data-view="window"\] #resizeGrip \{ display: block; \}/);
  assert.match(optionsCss, /:root\[data-platform="android"\] #popupSize \{ display: none; \}/);
  assert.match(css, /\n#list \{[^}]*max-height: 560px;/);
  assert.match(css, /\n#unlocked\[data-searching\] #list \{ max-height: 530px; \}/);
  assert.match(html, /<\/footer>\s*<!--[^>]*-->\s*<div id="resizeGrip"/, "grip sits below the footer, apart from its controls");
});
