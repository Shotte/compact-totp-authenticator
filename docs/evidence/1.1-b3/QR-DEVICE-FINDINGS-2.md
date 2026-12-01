# 1.1-B3 – QR scanning: failed device acceptance of test build 1.0.0.2 and the corrections

**Device report (owner, 2026-12-01):**
- Device and build: Samsung Galaxy S24 Ultra, Firefox Beta, Mozilla-signed test build
  `1.0.0.2` from `304bb74`.
- Result: **device acceptance failed.**

| # | Observation on the device |
|---|---|
| F1 | Tapping the popup's QR scan icon opened the Android camera/file chooser before CTA's own method selection |
| F2 | "Kamera verwenden" in CTA led to another camera/file chooser |
| F3 | "Bild auswählen" showed an Android chooser instead of a direct, file-only picker |
| F4 | Existing images and camera photos: "Im Bild wurde kein QR-Code gefunden" |
| F5 | After repeated attempts, parts of the method selection appeared unavailable or unusable |
| F6 | Only the web-page capture with region selection improved; it captures the real page content |
| F7 | Options page screenshot: the live camera is described as blocked, while a separate "Foto mit der Kamera-App aufnehmen" button sits next to it |

**Data used:** synthetic data only. The sources are the device test card
(`docs/acceptance/android-qr-testkarte.png`) and pictures derived from it. Results record
activity names, dialog labels, dimensions, file types and sizes, timings and page status, never
image contents or secrets. Q-nolog passed in every run.

## 1. Causes

| # | Cause | Kind | Evidence |
|---|---|---|---|
| F1 | The popup's "Automatic" route on Android went straight to the camera photo (owner decision of 2026-12-01). The tap on the scan icon itself therefore opened Firefox's file request, and with it a system chooser | CTA defect (flow), now reversed | Code path `popup.js startScan` → `methodOrder` (Android: photo first) → `pickHere`. Fixed: P-entry PASS (160.0.1) |
| F2 | On Android, the popup card "Kamera verwenden" was wired to the camera photo. The label promised the live camera; the tap produced Firefox's [Camera, Media] chooser | CTA defect (label and wiring) on top of browser behaviour | `popup.js`: camera card → `photo` on Android. Firefox shows [Camera, Media] for every camera request (see §2). Fixed: an explicit "Take a photo" card; no live-camera card on Android |
| F3 | The extension-only `accept` makes Firefox send a single `ACTION_GET_CONTENT` (`*/*`) request **without** a camera intent. Firefox always wraps that request in Android's chooser. On the emulator one app (DocumentsUI) handles it, so DocumentsUI opens directly. On a phone with several file apps (Gallery, My Files, Photos, Drive…), Android lists them | Browser/Android-imposed; not reproducible in the emulator | Firefox 162 Beta source (`FilePicker.kt`, `MimeType.kt`): `Image.matches` needs an `image/…` token; the `Wildcard` intent is `ACTION_GET_CONTENT`, and `showChooser` always calls `Intent.createChooser`. Emulator with camera permission on 160.0.1 and 162.0b4: DocumentsUI directly, no camera (R-image-cam, P-image). **Open:** whether the file-only picker on the S24 Ultra opens without a camera. It has not yet been tested on the device |
| F4 | **The decoder search was too narrow.** Every picture was reduced to 1600 px on its long side, and jsQR ran once on the whole picture, then on nine 60 % windows. On phone screenshots (1080 × 2340), a card shown at about 35–60 % of the screen width ends up at about 3–4 px per module, below what jsQR reads reliably. Photos with small or two codes fail the same way | CTA defect | Node, shipped jsQR, reproducible tool `test/qr-envelope.mjs`: previous pass **29/40** (seed 987) and **28/40** (seed 4242) synthetic device-like scenes found. Unit regression: a 1080 × 2340 screenshot with the card at half width is not found by the previous pass. Firefox 162 Beta in the emulator decodes the card PNG and a photo-like JPEG (R-pick, run 46733844571), so no browser regression was found. **Not reproduced with the owner's own pictures** (not available) |
| F5 | **The decoder ran on the page's main thread.** A picture took 0.6–5 s on a desktop CPU in Node. A busy 1600 px picture took up to 35 s per jsQR call in a worst-case benchmark, and a phone is slower. During that time the choice did not react; taps queued up; there was no way to cancel. A cancelled picker also gave no feedback | CTA defect (most probable explanation; the device behaviour is not reproduced in the emulator) | Node timings above; code path `popup.js scanFile` → `decodeQrFile` on the main thread. Fixed: worker, time limit, disabled cards while decoding, Back cancels, message after a cancelled picker. P-repeat and R-repeat PASS |
| F6 | – | working, unchanged | S-capture PASS on 160.0.1 (real tap, capture, decode, masked preview) |
| F7 | The options page showed the live-camera card (state "blocked") and a separate camera-app button | CTA defect (UI) | Owner screenshot. Fixed: Q-cards PASS |

### Real-device chooser screenshot (owner, 2026-12-01)

What the screenshot shows on the Galaxy S24 Ultra, Firefox Beta, build `1.0.0.2`:
- the Android dialog **"Aktion auswählen"** with the two options **"Kamera"** and **"Dateien"**;
- behind it, CTA's popup with the scan, lock and settings icons.

What the owner clarified:
- The dialog appeared **right after the tap on the scan icon in CTA's popup**.
- Neither "Bild auswählen" nor "Foto aufnehmen" had been chosen.

Assessment:
- **Attribution:** this belongs to finding F1, the entry-point routing of build `1.0.0.2`. Under
  "Automatic", that route went straight to the camera photo input (`accept="image/*"`).
- **Consistent with Firefox's request:** a camera intent plus the file request. Samsung shows them
  as "Kamera" and "Dateien".
- **Not evidence** that the file-only picker offers a camera.
- **Current PR #55:** the first tap shows CTA's four cards and opens no system dialog. P-entry
  passes on Firefox 160.0.1 (run 46745211615) and 162.0b4 Beta (run 46745209707).
- **Still open:** the file-only picker ("Bild auswählen", extension-only `accept`) on the device.

The screenshot is not committed. It would be kept as evidence only with the owner's approval.

## 2. Limitations imposed by Firefox for Android (kept apart from the defects)

| Limitation | Evidence | Effect in CTA |
|---|---|---|
| `capture="environment"` is ignored. A camera request with `accept="image/*"` always shows Firefox's own chooser [Camera, Media]; without the Android camera permission, Android's permission dialog comes first | Emulator 160.0.1 and 162.0b4 with the camera granted: `ChooserActivity` [Camera, Media] (runs 46659538351, 46733844571). Source: `shouldCapture` needs a capture mode, and Gecko passes none (evidence by behaviour) | "Take a photo" needs one Firefox step before the camera app. The card text says so |
| File requests always go through `Intent.createChooser`. With several file apps installed, Android shows its app chooser | Source `FilePicker.kt showChooser` | "Choose an image" may show Android's app list on a phone. CTA cannot pick the app |
| Android's photo picker is used only after the user refused Firefox's camera or media permission | Source `onPermissionsDenied` → `launchAndroidPhotoPicker` | Not controllable by CTA |
| The live camera (`getUserMedia`) is refused for extension pages (bug 1878830) | Runs 46623742236, 46629685099 | Not offered on Android |
| A picker opens only after a user tap in the page that opens it | Earlier runs | Pickers open from cards, never automatically |
| The screen capture covers the visible area of the current tab only | `tabs.captureVisibleTab` | Screenshots of other apps are imported as images |

**Not claimed:** that any system chooser can be bypassed. Only one thing is shown: no CTA route
opens a picker before the user picked a method.

## 3. Changes

| Change | Files |
|---|---|
| Android popup: "Scan QR code" always shows CTA's choice: Take a photo, Choose an image, Capture a screen region, Paste a link. No live-camera card. A picker opens only from a card. Cards are disabled while decoding, Back cancels, and a cancelled picker shows "No picture selected". Desktop flow unchanged | `src/popup/popup.js`, `popup.html`, `popup.css` |
| Android options page: one card per working route. "Take a photo" replaces the blocked live camera and the separate camera-app button. No screen card (the capture starts from the popup). The method preference is replaced by a note | `src/options/qr-import.js`, `options.html`, `options.css` |
| Picked images are decoded in a module worker (`decodeInWorker`, `src/lib/qr-worker.js`) with a 25 s limit and the new reason `qr-timeout`. The search: whole picture first (inverted too), then windows at the same scale, then finer windows for small codes; the first hit wins (`qrAttempts`). Pixels are cleared after each attempt. The screen-capture path is unchanged | `src/lib/qr.js`, `src/lib/qr-worker.js` |
| Locales en/de: `scanUsePhoto`, `scanUsePhotoSub`, `scanPickCancelled`, `scanMethodAndroidNote`, `reason_qr_timeout`; `scanPhotoTap` and `scanMethodNote` adjusted | `src/_locales/*/messages.json` |
| Android CI: manual runs can pick the Firefox for Android version (Beta). The harness checks the new popup and options workflows and handles the Beta menu | `.github/workflows/android.yml`, `test/android/*` |

No new permission. No network access. No image or secret is stored or logged. Production CTA
1.0.0, the signed test packages and the production vault are untouched.

## 4. Evidence

**Unit tests:** 296/296. New tests:
- `qrAttempts` structure;
- the phone screenshot regression (the previous pass fails, the attempts find a code);
- `decodeQrFile` control flow with canvas stand-ins: no code → `qr-none` after all attempts, the
  pixels are cleared, the bitmap is closed; the time limit gives `qr-timeout`; the first hit wins.

**Decoder envelope** (`node test/qr-envelope.mjs 40 <seed>`, about 5 min):

| Seed | Previous pass | Attempts |
|---|---|---|
| 987 | 29/40 | 37/40 |
| 4242 | 28/40 | 39/40 |

The remaining misses are scenes in which jsQR finds no code in any window. Typical jsQR time
when a code is found: 0.6–5 s on a desktop CPU; failures take longer, and the 25 s limit applies.

**Android emulator** (Android 14, real taps through uiautomator):

| Run | Firefox | Result |
|---|---|---|
| 46733844571 | 162.0b4 Beta, product `27deecc` (unchanged) | Baseline. The card PNG and the photo-like JPEG decode through the real picker. "Take a photo" with the camera granted → [Camera, Media]. "Choose an image" → DocumentsUI directly |
| 46745211615 | 160.0.1, `1da0783` | **Gate PASS, 41 PASS, 0 FAIL, 2 NOT_TESTED.** PASS: P-entry, P-repeat, P-image, R-repeat (with and without the camera grant), R-pick-png, R-pick-jpeg, R-pick-shot, Q-cards, Q-camera-blocked, S-capture, A-touch, M-options, Q-nolog |
| 46745209707 | **162.0b4 Beta**, `1da0783` | **Gate PASS, 41 PASS, 0 FAIL, 2 NOT_TESTED.** The same checks as on 160.0.1 pass |

Details of the popup checks:
- **P-entry:** after the tap the top activity is still Firefox and the choice shows four cards,
  without "Use the camera".
- **P-repeat:** "Take a photo" twice → `ChooserActivity` [Camera, Media]; "Choose an image" twice →
  DocumentsUI. After each Back, the choice is shown again and usable.
- **P-image:** the card PNG with both codes decodes; the preview is masked.

NOT_TESTED in both runs:
- P-photo: decode after "Take a photo". The scan button was not found when the overlay was reopened
  after P-image. The camera route is shown up to the Firefox chooser (P-repeat).
- A-clipboard.

The timings in R-pick are not decode latencies: the harness waits in the picker after tapping the
file. The decode latency has to be measured on the device.
Earlier runs on the way: 46742524890 and 46742528106 (harness fixes for the Beta menu).

**Desktop regression:** CI 46745211902 success, covering:
- unit tests on Ubuntu, Windows and macOS;
- Firefox release, ESR 140 and ESR latest;
- Chrome and Edge;
- `qr-screen` on Firefox, Chrome and Edge.

## 5. Not tested or open

- **The owner's own failing pictures:** not available. The device failure F4 is explained by the
  envelope, not reproduced with those pictures. They show only synthetic test codes; with the
  owner's consent, one or two of them would allow a direct check.
- **The S24 Ultra chooser for "Choose an image":** which apps Android lists (F3), and whether
  "Kamera" is among them.
- **A real camera-app photo and the decode time on the S24 Ultra:** device test.
- **A stronger decoder:** comparing ZXing (pure JavaScript, no CSP change) on the same scenes was
  not run. Running a downloaded third-party package was blocked by the session's safety check. It
  needs the owner's decision.
- **The real `activeTab` workflow on desktop Firefox, Chrome and Edge** without the test-only host
  permission: release blocker, unchanged.
