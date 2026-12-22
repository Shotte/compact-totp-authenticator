# CTA 1.1 – Unified QR scanning (feasibility and architecture)

Status: **architecture for implementation** on the B3 branch (PR #55), per the owner decisions of
2026-12-01:
- QR import is a first-class feature on every supported platform.
- There is one "Scan QR code" entry point.
- A preference setting decides the method.
- Settings live in a "QR Scanner" tab.

It supersedes the "desktop QR import in 1.4" decision; R4.1 moves to 1.1. No new permission is
needed for the parts below; anything that would need one is listed under "Owner decisions".

## 1. Methods and where they work

| Method | API | Permission | Firefox desktop | Chrome / Edge | Firefox for Android |
|---|---|---|---|---|---|
| Live camera | `getUserMedia` in an extension page, frames decoded with jsQR | site permission prompt; no manifest permission | expected: works where a camera exists | expected: works | **measured, see §4** |
| Screen region of the current tab | `tabs.captureVisibleTab()` after a user gesture (popup) | existing `activeTab` (Firefox 126+, Chromium) | yes | yes | API availability is probed on the emulator (§4) |
| Camera photo | `<input type="file" accept="image/*" capture>` | none (camera app) | file picker | file picker | Firefox's own [Camera, Media] chooser, then the camera app (`capture` is ignored); opened from the popup overlay |
| Image or screenshot file | `<input type="file">`; `accept="image/*"` on desktop, file extensions only on Android | none | yes | yes | document picker without the camera; opened from the popup overlay; includes screenshots taken in other apps |
| `otpauth://` link | text field | none | yes | yes | yes |

**What screen capture means here:**
- Only the **visible area of the current browser tab** at the moment the user presses "Scan QR code"
  in the CTA popup.
- Never an OS-wide screenshot. No screen-recording, accessibility or `desktopCapture` permission
  is used.
- On Android, screenshots of other apps stay importable as image files.

## 2. Flow

```text
Popup "Scan QR code"
  ├─ preference/automatic → order of methods (lib/scan.js, pure)
  ├─ screen: background captureVisibleTab (activeTab grant of the popup gesture)
  │          → image held in background memory (one-time, 60 s expiry) → options page
  │            #scan=screen takes it once → selection overlay on the frozen capture
  │            (drag a rectangle, Enter/"whole capture", Escape cancels;
  │            in a tab opened only for the scan, cancel closes it and shows the source page, #85) → crop in device
  │            pixels → jsQR → masked preview → explicit "Add account"
  ├─ camera: options page #scan=camera → live dialog (video, jsQR on frames ~4/s) → stop
  │          tracks on hit/cancel/pagehide/hidden → masked preview
  └─ image/link: options page QR section (existing)
Failures are shown as failures: the next method is offered, never assumed successful.
```

**Why the selection runs on a frozen capture in the options page, not as an overlay inside the
web page:**
- An overlay in the page would need a content script, which means the new `scripting` permission
  (owner decision, §6).
- The frozen capture works like the Snipping Tool. Browser zoom and display scaling do not matter,
  because the selection is mapped from CSS pixels of the shown image to the capture's natural
  pixels.
- The popup may close at any time: the capture lives in the background until the options page takes
  it.

## 3. Capability layer (`src/lib/scan.js`, pure; detection in the pages)

| Capability | State values | Source |
|---|---|---|
| camera | `available` / `unavailable` (no API or no video input) / `denied` (permission query or a refused open) / `unknown` (not queryable) / `failed` (open threw something else) | `mediaDevices.getUserMedia` present, `enumerateDevices` video inputs, `permissions.query({name:"camera"})` where supported, **and the result of the last real open attempt** |
| screen | `available` / `unavailable` (no `tabs.captureVisibleTab`) / `restricted` (the last attempt was refused for this page) | API presence, the last attempt |
| image, link | always `available` | – |

**Rules:**
- **Ordering:** `methodOrder(preference, capabilities, context)` returns the methods to offer in
  order:
  - Automatic: camera first on Android, then screen, then image. On desktop, screen first when
    started from the popup, then camera, then image.
  - "Always ask": the chooser is shown.
  - Denied or unavailable methods are never tried silently.
- A **denied camera** is remembered (`settings.scanCameraDenied`). It is not requested again until
  the user presses "Retry camera". Re-evaluation happens on every scan start and when the tab is
  shown.
- **Camera selection:** `settings.scanCameraId`, a device ID from `enumerateDevices` (non-secret,
  origin-scoped). The default is the environment-facing camera.

## 4. Firefox for Android findings

Measured on the Android 14 emulator with Firefox for Android 160.0.1 and the emulated back camera
(runs 46623742236, 46629685099). Confirmation on a real device is part of the device test.

| Question | Observation | Status |
|---|---|---|
| `getUserMedia` present in an extension page | yes; 1 video input; `permissions.query({name:"camera"})` = `prompt`; page visible and focused | confirmed |
| Live camera without the Android camera permission | the request waits at Android's system dialog "Allow Firefox to take pictures and record video?" (seen in the real flow) | confirmed |
| Live camera with the Android permission granted to Firefox | **rejected at once with `NotAllowedError`; Firefox shows no prompt of its own for the extension page** | confirmed (emulator); matches [bug 1878830](https://bugzilla.mozilla.org/show_bug.cgi?id=1878830) |
| `tabs.captureVisibleTab` present | yes (`function`) | confirmed |
| Screen capture from a real tap in the popup overlay (activeTab) | the background captured the tab and opened the capture page | confirmed; the full decode check follows in the next run |
| Camera photo (native camera app) and screenshots from other apps | implemented; the picker path is tested with real taps (P-auto, P-image, R-pick); the camera app itself is not testable on the emulator | device test G-3 to G-6 |
| Picker for `accept="image/*"` (with or without `capture`) | Firefox's chooser [Camera, Media]; without the Android camera grant, first the Android camera permission dialog | confirmed (run 46659538351); android-components `MimeType.kt` |
| Picker for an extension-only `accept` (`.png,.jpg,…`) | document picker at once, no camera, no permission dialog | confirmed (run 46665504279) |
| Picker opened from the popup overlay | the overlay survives the picker and receives the file | confirmed (run 46665504279; P-image, P-auto in run 46674737862) |

**Conclusion:**
- **On Firefox for Android the live camera is blocked by Firefox for extension pages.** The prompt
  that would grant the moz-extension origin never appears, and the request is refused.
- CTA cannot work around this without a security compromise (for example a content script on a web
  page, which would need new permissions and expose the camera stream to that page).
- **The supported Android camera route for 1.1 is the camera photo** (native camera app), plus
  screen capture of the current tab and image import.
- Owner decision needed:
  - accept this for 1.1;
  - change "automatic" on Android to start with the camera photo instead of the live camera, so
    that a Firefox refusal is not shown as the user's own refusal.

## 5. Security

- **Offline only:** jsQR is pinned (THIRD-PARTY.md). No network, no remote decoder.
- **Nothing persisted:**
  - The capture lives only in background memory. The options page takes it once; it expires after
    60 s.
  - Canvases and `ImageData` are cleared after decoding, video tracks are stopped, and object URLs
    are revoked.
  - Only non-secret preferences go to storage.
- **Messages:** the capture travels only between CTA's own background and pages. The listener
  already refuses other senders.
- **Logs and artifacts:** no console output. The tests check that no secret, capture or image
  appears in storage, logs or results.
- **The existing masked preview and explicit confirmation** are the only way to store a decoded
  account.

## 6. Owner decisions (2026-12-01)

1. **Firefox for Android camera limitation accepted.**
   - No content-script camera workaround, no broader permission, no other security compromise.
   - Native camera capture (camera app) is the supported Android fallback for 1.1, subject to the
     real-device acceptance.
   - Live scanning stays available where it works.
2. **Automatic on Firefox for Android prefers the camera app while the live camera is blocked.**
   The states are kept apart:
   - no camera (`unavailable`);
   - the user denied (`denied`, remembered, explicit retry);
   - the browser blocks (`blocked`, never shown or stored as a denial);
   - the camera app is available (`photo`).
3. **Frozen-tab capture with region selection approved; no `scripting` permission.**
   - Before the release, the real user-invoked `activeTab` workflow must be verified on Firefox
     desktop, Chrome and Edge without the test-only host permission.
   - Manual check: open a page with a synthetic QR code, click the CTA toolbar button, then
     "Scan QR code", then "Capture a screen region", select and confirm, with the shipped build.
4. Overlay inside the web page: not pursued.

## 8. Failed device acceptance of test build 1.0.0.2 and corrections

See [evidence/1.1-b3/QR-DEVICE-FINDINGS-2.md](evidence/1.1-b3/QR-DEVICE-FINDINGS-2.md).
- Android: "Scan QR code" always shows CTA's choice (Take a photo, Choose an image, Capture a
  screen region, Paste a link). A picker opens only from a card. The owner decision "Automatic
  prefers the camera app" of 2026-12-01 is reversed by the owner's correction of the same day.
- Picked images are decoded in a worker, with a wider search (`qrAttempts`) and a 25 s limit.

## 7. Real-device findings of 2026-12-01

Details, root causes and evidence: `docs/evidence/1.1-b3/QR-DEVICE-FINDINGS.md`.

- **Decoding:** a picture showing several codes (photo or screenshot of the test card) defeated
  jsQR after the downscale. `findQr()` in `src/lib/qr.js` tries the whole picture, then
  overlapping windows; used for image files and the screen capture.
- **Routes on Android:** the popup opens the picker itself (camera photo and image), decodes
  offline and hands only the otpauth link to the options page (`#scan=held`, one-time, 60 s) for
  the masked preview and the confirmation. The image input accepts file extensions only, so the
  document picker opens without the camera.
- **Flow on Android after the fix:**
  - Automatic: popup "Scan QR code" → Firefox's [Camera, Media] chooser → camera app → preview.
  - Image: popup → document picker → preview.
  - Screen region: popup → frozen capture → selection → preview (no picker).
  - Always ask: popup chooser once → the chosen route as above.
- **Browser-imposed:** Firefox's [Camera, Media] chooser before the camera app (`capture` is
  ignored), the live-camera block for extension pages, and pickers only after a user tap in the
  page that opens them.

## Repeated scans and the settings tab (1.2.2, #84)

A scan started from the popup uses an open CTA settings tab if that tab holds nothing the user could
lose; otherwise it opens a new tab, as before.

- **The page decides** (`holdsUserState()` in `src/options/options.js`). Not reusable: typed or chosen
  input outside the saved settings (manual form, QR link, password, export and import fields), an
  account being edited, an unconfirmed QR preview, an import or replacement preview, an open dialog,
  a running camera, decode, selection, import or export. When in doubt a new tab opens.
- **Protocol** (`src/lib/scan-tab.js`): the background asks the open settings pages over a
  `BroadcastChannel`, activates one free tab and tells it to start; the page checks once more. The
  messages carry the method and tab ids only. The capture keeps its rules: 60 s, handed out once
  through `scanTake`, never stored.
- **A reused tab stays open** after the scan or Escape, whatever `scanCloseCapture` says: it was not
  opened only for the scan (#85). It may be in another window, which then comes to the front. Tabs
  are never shared between private and normal windows.
- **Tests:** `test/scan-tab.test.mjs`; SR-1 to SR-7 in the Firefox and Chromium suites
  (`test/helpers/scan-reuse-checks.mjs`); SR-7 starts the scan on the popup page, opened in a tab, while
  a checked replacement preview is open. The real toolbar popup is a manual check:
  [RELEASE-CHECKLIST-1.2.2.md](RELEASE-CHECKLIST-1.2.2.md). Firefox for Android uses the same code; not tested on a device.
