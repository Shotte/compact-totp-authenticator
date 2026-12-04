# 1.1-B3 – QR scanning: real-device findings of 2026-12-01 and their fixes

**Device report (owner):**
- Samsung Galaxy S24 Ultra, Firefox Beta for Android, signed unlisted test build from `288e340`.
- Installation and extension UI: PASS. Live camera blocked by Firefox, as expected.
- QR recognition FAIL for both test codes (SHA-1 and SHA-256), for fresh camera photos and for
  images stored on the phone. Message: "Ungültige Eingabe: im Bild wurde kein QR-Code gefunden."
- "Capture a screen region" and "Choose an image" both led to Android's camera/file chooser.

Synthetic data only: the device test card `docs/acceptance/android-qr-testkarte.png`, plus images
derived from it. Results record dimensions, MIME types, file sizes, activity names, dialog labels
and page status, never image contents or secrets (Q-nolog PASS in every run).

## 1. Root causes

| # | Finding | Kind | Evidence |
|---|---|---|---|
| D1 | **Decoding:** photos and screenshots of the test card show both codes. After the downscale to the decode resolution (long edge 1600 px), jsQR combines finder patterns of the two codes and returns nothing. Each code on its own decodes at every tested size (100 % down to 35 %). The card itself is valid: at full resolution jsQR reads code A (version 7) and, cropped, code B (version 8). | CTA defect | Node, shipped jsQR: whole card at 1600/1200/1000/800 px → no result; single codes → OK. Emulator through the real picker (run 46663451282): PNG `image/png` 110382 bytes (the card, unchanged) and photo-like JPEG `image/jpeg` → "Invalid input: no QR code found in the image" |
| D2 | **"Choose an image" offered the camera:** Firefox for Android adds `ACTION_IMAGE_CAPTURE` to the picker for any accept value starting with `image/`, and asks for the Android camera permission first. CTA used `accept="image/*"` for the image input. | CTA defect (input attributes) on top of browser behaviour | Run 46659538351: "Choose an image" and "Take a photo" both → `ChooserActivity` [Camera, Media]; without the camera grant both → Android permission dialog. Source: android-components `MimeType.kt`/`FilePicker.kt` |
| D3 | **Extra CTA step:** on Android, "Scan QR code" in the popup opened the options page, where a second tap on the same kind of action was needed before a picker appeared. | CTA defect (routing) | Code path `popup.js runScan` → `options.html#scan=photo|image`; run 46665504279: the popup overlay survives the picker and receives the file, so the step is avoidable |
| D4 | **Checklist G-6a was wrong:** under "Automatic" the popup's "Scan QR code" starts the camera photo on Android (owner decision of 2026-12-01), not the screen region; the chooser with "Capture a screen region" appears only with "Always ask". Following G-6a therefore led to the camera/file chooser. | CTA defect (test instructions) | `methodOrder` (Android, camera blocked) → `["photo","screen","image"]`; emulator: "Capture a screen region" in the options page never leaves Firefox (R-screen PASS, runs 46655985371 to 46674737862); from the popup it captures the tab (S-capture PASS) |

**Not reproduced:** a CTA route that sends "Capture a screen region" to a camera or file picker.
Both the options-page action and the popup capture were checked with real taps; D4 explains the
observation.

## 2. Browser-imposed limitations (Firefox for Android), kept apart from the defects

| Limitation | Effect in CTA |
|---|---|
| `capture="environment"` is ignored; a camera request always shows Firefox's own chooser [Camera, Media] (or first Android's camera permission dialog) | "Take a photo" / Automatic: one system step before the camera app. Not controllable by a web page |
| Live camera (`getUserMedia`) is refused for extension pages (bug 1878830) | Shown as "blocked by the browser", never as a denial (unchanged) |
| A file or camera picker needs the user's tap in the page that opens it | Pickers open from the popup overlay (the tap on "Scan QR code" or a chooser card); an options page opened by the extension cannot open one by itself |
| Screen capture covers the visible area of the current tab only | Screenshots of other apps are imported as image files |

## 3. Changes

| Change | Files |
|---|---|
| `findQr()`: whole picture first, then overlapping windows (3×3, 60 % of each side) when nothing is found; window pixels are cleared after use. Used for image files and the screen capture; live frames keep the single pass | `src/lib/qr.js`, `src/options/scan-screen.js` |
| Android: the image input accepts file extensions only (`.png,.jpg,.jpeg,.webp,.gif,.bmp`), so the document picker opens without the camera. Desktop keeps `image/*` | `src/options/qr-import.js`, `src/popup/popup.html` |
| Android popup: camera photo (Automatic, camera card) and image open the picker from the overlay, decode offline and hand only a valid otpauth link to the background (one-time, 60 s, same rule as the screen capture). The options page (`#scan=held`) shows the masked preview and the explicit confirmation. Decode errors stay in the popup. Desktop unchanged | `src/popup/popup.js`, `src/background.js`, `src/options/qr-import.js`, locales (`reason_scan_expired`) |
| Device checklist G-3, G-6, G-6a describe the corrected routes | `docs/acceptance/ANDROID-GERAETETEST.md` |

No new permission. No network access. No image or secret is stored or logged.

## 4. Test evidence

**Unit tests:** 291/291. New regression test: the real test card at the production decode size;
jsQR alone finds nothing (the defect), `findQr` finds a code, and each half decodes to the expected
account (A: SHA-1/6/30, B: SHA-256/8/60).

**Android emulator** (Android 14, Firefox for Android 160.0.1, real taps through uiautomator):

| Run | Commit | Result |
|---|---|---|
| 46663451282 | `5911c6e` (probe only, product unchanged) | R-pick-png and R-pick-jpeg FAIL: "Invalid input: no QR code found in the image"; R-image FAIL: [Camera, Media] chooser |
| 46665504279 | `674c124` (D1, D2 fixed) | gate PASS, 36 PASS. "Choose an image" → document picker directly (with and without the camera grant); card PNG and JPEG decode (preview "CTA Test B", SHA-256, 8, 60); popup overlay keeps a picked file |
| 46674737862 | `bbc68c7` (D3 fixed, harness bounded) | **gate PASS, 38 PASS, 0 FAIL, 1 NOT_TESTED** (A-clipboard). P-image: one tap in the popup → document picker → preview "CTA Test B" (SHA-256/8/60, masked). P-auto: one tap → Firefox's [Camera, Media] chooser → image with code A only → preview "CTA Test A" (SHA-1/6/30, masked). S-capture, R-screen, R-image, R-pick PASS. Q-nolog PASS |

The live-camera probes (L-gum-A/B, INFO) in run 46674737862 measured a hidden tab and are not
conclusive; the earlier measurements (runs 46623742236, 46629685099) stand.

**Desktop regression** (CI 46674737848, commit `bbc68c7`): unit tests on Ubuntu, Windows and
macOS; browser suites on Firefox release, ESR 140 and ESR latest; Chrome and Edge; `qr-screen`
on Firefox, Chrome and Edge: all PASS.

**Not tested (needs the device):**
- A real camera photo of the card taken with the S24 Ultra camera app (the emulator has no camera
  scene with a QR code). The decoder path is the same as for the photo-like JPEG.
- The real `activeTab` workflow on Firefox desktop, Chrome and Edge without the test-only host
  permission (release blocker, unchanged).
