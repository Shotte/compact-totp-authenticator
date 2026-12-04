// Unified QR scanning: method order, fallbacks and selection mapping (1.1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { methodOrder, selectionToImage, cameraErrorState, pinchView, clampView } from "../src/lib/scan.js";
import { validateSettings, DEFAULT_SETTINGS } from "../src/lib/settings.js";

test("automatic order: Android camera first; desktop popup screen first; options page without screen", () => {
  assert.deepEqual(methodOrder({ platform: "android", context: "popup", caps: { camera: "available", screen: "available" } }).order, ["camera", "photo", "screen", "image"]);
  assert.deepEqual(methodOrder({ platform: "desktop", context: "popup", caps: { camera: "available", screen: "available" } }).order, ["screen", "camera", "image"]);
  const page = methodOrder({ platform: "desktop", context: "page", caps: { camera: "available", screen: "available" } });
  assert.deepEqual(page.order, ["camera", "image"]);
});

test("fallback chain: denied camera is skipped (not retried), then screen, then image", () => {
  const r = methodOrder({ platform: "desktop", context: "popup", caps: { camera: "denied", screen: "unavailable" } });
  assert.deepEqual(r.order, ["image"]);
  assert.deepEqual(r.skipped, [{ method: "screen", state: "unavailable" }, { method: "camera", state: "denied" }]);
  const none = methodOrder({ platform: "android", context: "popup", caps: { camera: "unavailable", photo: "unavailable", screen: "unavailable" } });
  assert.deepEqual(none.order, ["image"]);
  assert.equal(none.skipped.length, 3);
});

test("preferences: a preferred method comes first when usable; ask shows the chooser", () => {
  assert.deepEqual(methodOrder({ preference: "image", platform: "desktop", context: "popup", caps: { camera: "available", screen: "available" } }).order, ["image", "screen", "camera"]);
  assert.deepEqual(methodOrder({ preference: "camera", platform: "desktop", context: "popup", caps: { camera: "unknown", screen: "available" } }).order, ["camera", "screen", "image"]);
  const denied = methodOrder({ preference: "camera", platform: "desktop", context: "popup", caps: { camera: "denied", screen: "available" } });
  assert.deepEqual(denied.order, ["screen", "image"], "a denied preferred camera is not requested again");
  assert.equal(methodOrder({ preference: "ask", caps: {} }).ask, true);
  assert.equal(methodOrder({ preference: "screen", platform: "desktop", context: "page", caps: { screen: "available" } }).skipped[0].state, "restricted");
});

test("selection mapping: CSS pixels of the shown capture to image pixels (zoom, HiDPI), clamped", () => {
  // Capture 2560×1440 (devicePixelRatio 2) shown at 1280×720 CSS pixels.
  assert.deepEqual(selectionToImage({ x: 100, y: 50, width: 200, height: 200 }, { width: 1280, height: 720 }, { width: 2560, height: 1440 }), { x: 200, y: 100, width: 400, height: 400 });
  // Dragged up and left (negative size) and beyond the edge: normalized and clamped.
  assert.deepEqual(selectionToImage({ x: 1300, y: 800, width: -200, height: -150 }, { width: 1280, height: 720 }, { width: 1280, height: 720 }), { x: 1100, y: 650, width: 180, height: 70 });
  assert.equal(selectionToImage({ x: 10, y: 10, width: 3, height: 3 }, { width: 100, height: 100 }, { width: 100, height: 100 }), null, "too small");
  assert.equal(selectionToImage({ x: 0, y: 0, width: 10, height: 10 }, { width: 0, height: 0 }, { width: 10, height: 10 }), null);
});

test("capture view: two-finger pinch zooms about the fingers' midpoint, pan follows it, the image stays in view", () => {
  const bounds = { stage: { width: 400, height: 600 }, image: { width: 400, height: 600 } }, fitted = { s: 1, x: 0, y: 0 };
  // Fingers 100 px apart around (200, 300) spread to 200 px: scale 2 about that point (it stays under the fingers).
  const zoomed = pinchView(fitted, [{ x: 150, y: 300 }, { x: 250, y: 300 }], [{ x: 100, y: 300 }, { x: 300, y: 300 }], bounds);
  assert.deepEqual(zoomed, { s: 2, x: -200, y: -300 });
  // Both fingers move 50 px right and 80 px down without spreading: pure pan.
  assert.deepEqual(pinchView(zoomed, [{ x: 100, y: 100 }, { x: 200, y: 100 }], [{ x: 150, y: 180 }, { x: 250, y: 180 }], bounds), { s: 2, x: -150, y: -220 });
  // Panning far past the edge: the zoomed image still covers the stage (never out of view).
  assert.deepEqual(pinchView(zoomed, [{ x: 0, y: 0 }, { x: 100, y: 0 }], [{ x: 5000, y: 5000 }, { x: 5100, y: 5000 }], bounds), { s: 2, x: 0, y: 0 });
  // Pinching in below the fitted size and beyond the maximum: scale stays within 1 to 8.
  assert.equal(pinchView(zoomed, [{ x: 0, y: 0 }, { x: 400, y: 0 }], [{ x: 0, y: 0 }, { x: 10, y: 0 }], bounds).s, 1);
  assert.equal(pinchView(fitted, [{ x: 0, y: 0 }, { x: 10, y: 0 }], [{ x: 0, y: 0 }, { x: 400, y: 0 }], bounds).s, 8);
  // A smaller (fitted, centred) image stays inside the stage; identical finger points do not divide by zero.
  assert.deepEqual(clampView({ s: 1, x: -50, y: 900 }, { width: 400, height: 600 }, { width: 300, height: 500 }), { s: 1, x: 0, y: 100 });
  assert.equal(pinchView(fitted, [{ x: 5, y: 5 }, { x: 5, y: 5 }], [{ x: 5, y: 5 }, { x: 5, y: 5 }], bounds).s, 1);
});

test("camera errors map to capability states", () => {
  assert.equal(cameraErrorState("NotAllowedError"), "denied");
  assert.equal(cameraErrorState("NotFoundError"), "unavailable");
  assert.equal(cameraErrorState("NotReadableError"), "unavailable");
  assert.equal(cameraErrorState("AbortError"), "failed");
});

test("scan settings: defaults, validation, and existing settings kept on upgrade", () => {
  assert.equal(DEFAULT_SETTINGS.scanMethod, "auto");
  const upgraded = validateSettings({ theme: "dark", fontSize: 18, autoLockMinutes: 30 }); // a 1.0 settings object
  assert.deepEqual([upgraded.theme, upgraded.fontSize, upgraded.autoLockMinutes, upgraded.scanMethod, upgraded.scanCameraDenied], ["dark", 18, 30, "auto", false]);
  const s = validateSettings({ scanMethod: "screen", scanCameraId: "a1B2+/=._-", scanCameraDenied: true, scanVibrate: false, scanCloseCapture: false });
  assert.deepEqual([s.scanMethod, s.scanCameraId, s.scanCameraDenied, s.scanVibrate, s.scanCloseCapture], ["screen", "a1B2+/=._-", true, false, false]);
  const bad = validateSettings({ scanMethod: "telepathy", scanCameraId: "<script>", scanCameraDenied: "yes" });
  assert.deepEqual([bad.scanMethod, bad.scanCameraId, bad.scanCameraDenied], ["auto", "", false]);
  assert.equal(validateSettings({ scanCameraId: "x".repeat(300) }).scanCameraId, "");
});

test("Firefox for Android: a blocked live camera makes the camera app (photo) the automatic first choice", () => {
  const auto = methodOrder({ platform: "android", context: "popup", caps: { camera: "blocked", screen: "available" } });
  assert.deepEqual(auto.order, ["photo", "screen", "image"]);
  assert.deepEqual(auto.skipped, [{ method: "camera", state: "blocked" }], "shown as blocked by the browser, not as a denial");
  const preferCamera = methodOrder({ preference: "camera", platform: "android", context: "popup", caps: { camera: "blocked", screen: "available" } });
  assert.deepEqual(preferCamera.order, ["photo", "screen", "image"], "a preferred camera falls back to the camera app first");
  assert.deepEqual(methodOrder({ platform: "desktop", context: "popup", caps: { camera: "available", screen: "available" } }).order, ["screen", "camera", "image"], "desktop has no photo step");
});

test("camera states are kept apart: no camera, user denial, browser block", () => {
  assert.equal(cameraErrorState("NotAllowedError"), "denied");
  assert.equal(cameraErrorState("NotAllowedError", { blockedByBrowser: true }), "blocked");
  assert.equal(cameraErrorState("NotFoundError", { blockedByBrowser: true }), "unavailable");
});
