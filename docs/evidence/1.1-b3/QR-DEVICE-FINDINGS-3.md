# 1.1-B3 – Device test of signed test build 1.0.0.3: results, code B photo, account rows, capture view

Status: findings and proposal on draft PR #55. No new test build, signing, merge or release.
Synthetic test codes only. The owner's photos are **not** in the repository. They are identified
below by size and SHA-256 and were read only, never re-encoded.

## 1. Device results (owner, Samsung Galaxy S24 Ultra, Firefox Beta, build 1.0.0.3)

| Step | Result | Note |
|---|---|---|
| G-1a: "Scan QR code" opens CTA's four cards, no system chooser | **PASS** | |
| G-6c: the JPEG that failed in 1.0.0.2 | **PASS** | No perceptible delay |
| Camera photo of code A (SHA-1) | **PASS** | |
| Camera photo of code B (SHA-256), first photo | **FAIL** | "Im Bild wurde kein QR-Code gefunden." |
| Camera photo of code B, second photo of the same card | **PASS** | SHA-256 recognised on real hardware |
| "Foto aufnehmen" | Firefox shows "Kamera" / "Dateien" | Known Firefox limitation, see below |
| G-6a: screen region | **Works, usability issue** | Code B near the bottom of the capture could not be reached (section 5) |

The chooser after "Foto aufnehmen" matches the analysis in `QR-DEVICE-FINDINGS-2.md`:
- Firefox for Android adds a camera intent for every `image/*` accept token.
- Firefox ignores the `capture` attribute.

No workaround is proposed. None is known to improve the behaviour without a risk.

The first code B photo stays a negative and regression case (section 2).

## 2. Code B photo: root cause

**Files** (owner's originals, unchanged, EXIF intact):

| Photo | Bytes | SHA-256 | Size |
|---|---|---|---|
| A, code A (G-6c) | 6,265,216 | `27cca46e…5a71` | 4000 × 3000, EXIF orientation 6 |
| B, code B (failing) | 5,953,123 | `aa07b0a8…08c6` | 4000 × 3000, EXIF orientation 6 |

ChatGPT's OpenCV check reported 1536 × 2048. That size belongs to a reduced copy, not to these
originals.

**Reproduction.** `test/browser/qr-regression.mjs` runs the production worker path in desktop
Firefox 161.
- Photo B gives `qr-none` after all 36 attempts.
- Photo A is found at attempt 1.

The failure is therefore not specific to Android.

**Independent reference.** OpenCV 4.13 `QRCodeDetector` on the same photo B, area-downscaled:
- Decoded at 2048, 1600, 1200 and 800 px: QR version 8 (49 modules), `SHA256`, 8 digits, 60 s.
- At full size: not decoded (photo A neither).

**Stage of the failure.** ZXing's grid dimension per scale, from the wrapped
`QRCodeVersion.getProvisionalVersionForDimension`, luminance from `shrinkLuminance`:

| Long edge | HybridBinarizer | Result |
|---|---|---|
| 2000 | dimension 385 | FormatException |
| 1600 | dimension 197 | FormatException |
| 1400 / 1200 / 1000 | dimension 245 / 357 / 201 | FormatException |
| 800 / 600 | dimension 49 | NotFoundException |
| 700 / 500 / 400 | dimension 49 | **decoded** (SHA-256, 8, 60) |

What this shows:
- The failure is in **localisation**, not in decoding or otpauth parsing.
- From 1000 px upwards, ZXing's finder-pattern search takes the photographed screen's pixel grid
  (screen door and subpixel moiré, clearly visible in the white modules) for finder patterns.
  It then computes an impossible module grid (197–385 instead of 49).
- A coarse area average removes that grid.

**Scale sweep** with the production reader, whole picture, steps of 25 px:

| Photo | Reliably read | Read irregularly | Not read |
|---|---|---|---|
| B | 325–450 px | 500–850 px | above 850 px |
| A | 325–450 px | 475–1600 px (1600 among the hits) | — |

Photo A succeeded at 1600 by chance: 1550 and 1575 fail. Its G-6c pass was therefore not robust.

Other checks:
- **Module size:** about 20 px per module at 1600 px.
- **Quiet zone:** more than 4 modules.
- **Perspective:** slight keystone.

None of these is limiting: OpenCV reads the code at the same scales.

## 3. Fix (on PR #55): one coarse whole-picture attempt

`qrAttempts` adds one attempt, the whole picture at 400 px, as attempt 3 (after 1600 and 800).
The search grows from 36 to 37 attempts. One attempt at 400 px costs a few milliseconds.

**Real photos, production worker path** (desktop Firefox 161, `qr-regression.mjs`):

| Image | Before | After |
|---|---|---|
| Photo B | `qr-none`, 36 attempts | **CTA Test B, SHA-256, 8, 60**, attempt 3, 482 ms |
| Photo A (G-6c) | attempt 1 | attempt 1, 432 ms (unchanged) |
| Synthetic moiré JPEGs (p3, EXIF 6, 48 MP), test card PNG | found | found (attempts 1, 4, 2, 1) |

**Synthetic benchmarks** (scratch evaluation outside the repository, production functions
`shrinkLuminance`, `qrReader`, `qrAttempts`):

| Scene set | Before | After |
|---|---|---|
| 113-scene set of `QR-DECODER-EVALUATION.md` + 42 mild screen photos | 152/155, 0 false hits, median 60 ms | **154/155**, 0 false hits, median 61 ms |
| 36 harsh screen photos (hard screen door, 53-module code, 3 sizes, 6 screen pitches, 2 rotations) | 10/36, total 16.3 s | **23/36**, total 9.6 s |

Why only one extra scale:
- For the 13 harsh scenes still missed, every other single scale between 250 and 700 px reads at
  most 6, scattered (beat patterns between the screen grid and the averaging box).
- More scales would be guessing, not a targeted fix.

**Unit test.** `test/otpauth-qr.test.mjs` "photographed screen (moire) …":
- A synthetic screen photo that the 1600 and 800 px attempts miss is read at attempt 3.
- It decodes to SHA-256, 8 digits, 60 s.

**Residual limit.** Some photos of a screen remain unreadable: about a third of the harsh synthetic
set. Retaking the photo (other distance or angle) or importing a screenshot on the device that
shows the code avoids the screen grid. The owner's second photo of code B was recognised that way.

## 4. Account rows in the Android popup (proposal on PR #55)

**Finding.** On the device the name was cut to about "CTA Test A (ge…". The 6-digit code and the
copy icon took most of the row width.

**Data model.** CTA stores one `name` per account (maximum 100 characters). There are no separate
issuer and account fields: the QR import composes the name as `Issuer (account)`. Showing issuer
and account on separate lines would mean either:
- splitting the name by guessing, which the request rules out ("do not infer"); or
- storing new fields, which changes the vault and the export formats and needs a separate owner
  decision.

**Implemented proposal (CSS only, Android only, `src/popup/mobile.css`).** A two-line row:
- **Line 1:** the stored name over the full row width, on up to two lines, ending with "…".
- **Line 2:** the complete code.
- **Copy icon:** on the right, spanning both lines.

Tap-to-copy, long press for the full name and the accessible name are unchanged. The desktop
popup (270 px) is unaffected: every rule is scoped to `data-platform="android"`. At large text
sizes on narrow screens the code shrinks just enough to fit.

**Local render** (desktop Firefox with the real CSS, rows built like `popup.js`):

| Viewport | Row height | Code |
|---|---|---|
| 360 px, 100 % | 72 px (93 px for a two-line name) | complete in every row |
| 320 / 360 / 412 px at 100 / 130 / 200 % text size | grows with the text size | complete in every row, after the size limit |

- At 360 px, 100 %, "CTA Test A (geraetetest@example.test)" fits on one line.
- "Example Mail (alice@…)" and "Example Mail (robert.mustermann…" are distinguishable.
- There was no horizontal scrolling in any of the 9 combinations.

**Automated check on the emulator.** M-rows (`test/android/mobile-qr.mjs`) checks, for 7 accounts
including two of the same service:
- the full code ends before the copy icon;
- the name takes at most two lines;
- the rows are at most 110 px high;
- the two same-service names ("Example Mail (alice@…)", "Example Mail (bob@…)") are shown in full;
- there is no horizontal scrolling;
- the same holds at 200 % text size.

Screenshots: `mobile-popup-rows.png` and `mobile-popup-rows-200.png` in the run artifacts.
M-longname now also detects a name cut over two lines.
A very long address is cut at the end of line 2 by design; the long press shows it in full. The
first emulator runs (46926132060, 46926347424 on `fe7ee62`) failed M-rows because the check also
required the 56-character name "Example Mail (robert.mustermann.buchhaltung@example.test)" to fit
in full at 414 px. The rows stayed distinguishable, so the check was corrected to two ordinary
addresses; long names stay covered by M-longname.

**Open owner decision:** whether separate issuer and account fields should be stored in future.
This would affect the data model and the exports, and it is not part of this proposal.

## 5. Capture view on Android (G-6a)

**Finding.** The capture view shows the current page and a selection works. Code A was fully
visible. Code B near the bottom was cut off, and the capture could not be scrolled or moved.
Large instructions and three buttons took much of the upper screen.

**Captured or clipped?** The content was **captured but clipped by the view**, not missing from the
capture. Three facts show this:
- `captureVisibleTab` returns the whole visible area of the tab.
- The view scaled the capture to the full width, which made it taller than the space below the
  toolbar on a portrait phone.
- The stage could scroll, but the image has `touch-action: none` so that a touch drag draws the
  selection. Every swipe therefore started a rectangle instead of scrolling.

Local reproduction with the previous CSS, 360 × 740 CSS px:
- The toolbar was 252 px high.
- The capture extended below the viewport.

**Solution (owner's gesture mapping of 2026-12-02; no Pan/Select mode switch).**
- **One-finger drag:** draws or adjusts the selection rectangle.
- **Two-finger translation:** pans the captured image.
- **Two-finger pinch:** zooms it, between the fitted size and 8×.
- **"Ansicht zurücksetzen":** restores the fitted view. The button appears on the image only
  after zooming or panning.

Technical details (`src/options/scan-screen.js`, view arithmetic `pinchView`/`clampView` in
`src/lib/scan.js`):
- **Pointer handling:** Pointer Events with pointer IDs. A second finger drops an unfinished
  selection and restores the previous one. It never scans, and no selection starts again until
  every finger is up.
- **Selection coordinates:** the selection is kept in capture pixels, so the crop is independent of
  zoom, pan, CSS scaling and device pixel ratio. The selection stays in place while panning,
  zooming and rotating.
- **Browser gestures:** `touch-action: none` on the stage and the overlay, so neither page
  scrolling nor browser pinch-zoom interferes.
- **Image in view:** the image cannot leave the view. Zoomed beyond the stage, it covers the stage
  edge to edge; smaller, it stays inside.
- **Start view:** on Android the capture is fitted to the free area, so it is complete without any
  gesture. A rotation fits it again.
- **Toolbar:** compact, with one small hint line and three buttons.
- **Hint:** "1 Finger: Rahmen ziehen. 2 Finger: verschieben, zoomen. Nur der sichtbare
  Seitenbereich ist aufgenommen." (en and de). The gestures move the capture, never the web page.
  Only captured pixels exist.
- **Desktop:** mouse selection on the image, Escape, Enter and "Ganze Aufnahme scannen" are
  unchanged. The mouse path ignores the touch logic, and the fitted layout and compact toolbar
  apply to Android only.

**Local check** (desktop Firefox 161):
- Setup: real `options.html` overlay markup, `options.css`, `scan-screen.js` and decoder; the test
  card as a phone-shaped capture of 1500 × 2286 px; synthetic touch pointer events with separate
  pointer IDs.
- Every viewport passed every check:
  - fitted start view, completely visible;
  - a second finger during a selection: rectangle dropped, nothing scanned, view still open;
  - pinch ×2 with the Reset button shown;
  - a pan far past the edge keeps the image in view;
  - Reset returns exactly to the fitted view;
  - rotation keeps the selection;
  - after zooming in, a one-finger selection around code B reads **CTA Test B**.

| Viewport | Toolbar before (first version) | Toolbar now |
|---|---|---|
| 360 × 740, 100 % | 252 px | 110 px |
| 412 × 870, 100 % | 229 px | 94 px |
| 320 × 640, 130 % | 308 px | 156 px |
| 360 × 740, 200 % | 252 px (capture not visible) | 356 px |
| 740 × 360, landscape | 126 px | 78 px |

**Emulator checks** (`test/android/screen-scan.mjs`, real capture from the overlay tap):
- **S-fit:** the whole capture is visible below the toolbar, the touch hint is shown, there is no
  horizontal scrolling, and the toolbar takes at most a quarter of the height.
- **S-gesture:** the second-finger cancel, pinch, Reset and `touch-action: none`.
- **S-capture:** "scan entire capture" still works.

The view arithmetic has a unit test (`test/scan.test.mjs`): zoom about the midpoint, pan, limits
and the in-view clamp.

**Limitations:**
- Only the visible area of the tab is captured. Content outside it needs scrolling the web page
  before starting the capture.
- At 200 % text size the toolbar is 356 px high at 360 × 740. The capture then starts small (184 px
  wide) but is complete and can be zoomed.
- The gestures are tested with synthetic pointer events (desktop Firefox and the Firefox for
  Android emulator), not with real multi-touch. The owner's device test is the acceptance: select
  with one finger while navigating with two, without a mode change and without an unintended
  selection.
- The desktop mouse selection is covered by the desktop CI suites (`qr-screen-desktop.mjs`,
  `qr-screen-chromium.mjs`), not by a separate local run.

## 6. Verification of `bfc6d8c` (owner request of 2026-12-02, before a fourth test build)

**Scope.** No new test build, signing or merge. Production `src/manifest.json` is identical to
`v1.0.0`. The signed test packages 1.0.0, 1.0.0.2 and 1.0.0.3 are untouched.

**Evidence categories:**
- **Confirmed** means measured with the production code: unit tests, local Firefox, emulator.
- **Physical device** means still open until the owner's next device test.

### 6.1 CI runs (commit `bfc6d8cf`)

| Run | Firefox | Trigger | Result |
|---|---|---|---|
| 46939102783 | Android 160.0.1 | pull_request | gate PASS, 44 PASS, 0 FAIL, 2 NOT_TESTED (P-photo, A-clipboard) |
| 46946708633 | Android 160.0.1 | manual repeat | gate PASS, 44 PASS, 0 FAIL, 2 NOT_TESTED |
| 46944325568 | Android 162.0b4 Beta | manual | gate PASS, 44 PASS, 0 FAIL, 2 NOT_TESTED |
| 46935502575 | Android 160.0.1 | manual | **gate FAIL**: R-cam ERROR (section 6.2), otherwise 36 PASS |
| 46939102749 | Desktop (Firefox, ESR, Chrome, Edge, screen capture) | pull_request | success |

Requested checks:

| Check | 46939102783 | 46946708633 | 46944325568 (Beta) | 46935502575 |
|---|---|---|---|---|
| S-fit | PASS (toolbar 98 px, whole capture visible) | PASS | PASS (94 px) | PASS |
| S-capture | PASS | PASS | PASS | PASS |
| S-gesture | PASS | PASS | PASS (zoom 2.0, reset back, `touch-action: none`) | PASS |
| M-rows | PASS | PASS | PASS | PASS |
| M-longname | PASS | PASS | PASS | PASS |
| Camera-permission route phase ("R-cam") | all PASS | all PASS | all PASS | **ERROR** |
| QR from the real picker (R-pick-png/jpeg/shot, P-image, Q-image) | PASS | PASS | PASS | not reached |
| Repeated cancel (P-repeat, R-repeat-nocam/-cam, Q-cancel) | PASS | PASS | PASS | R-repeat-nocam and Q-cancel PASS; the rest not reached |

The camera-permission route phase consists of R-image-cam, R-repeat-cam, R-pick-*, P-entry,
P-repeat and P-image. "R-cam" is the error record the harness writes when that phase throws.

### 6.2 Open CI item: adb/WebDriver stop answering (R-cam ERROR)

**Observed.** In 2 of 6 Android runs on the new commits, the first WebDriver call after the
live-camera probe got no answer for 90 s:
- 46926132060 on `fe7ee62`, already during probe A;
- 46935502575 on `bfc6d8c`, right after probe A.

As a result, the whole camera-permission route phase was missing in those runs. The same commits
passed this phase in 4 other runs. In the 25 Android runs before `431aee6` this never happened.

**Evidence of where it breaks:**
- In both failed runs, `adb logcat -d` at the end returned nothing, while the passing runs collected
  about 5,300 lines.
- No screenshot was taken after the hang.
- WebDriver BiDi runs over an adb port forward. So the adb channel between runner and emulator
  stopped answering.
- The same symptom was recorded once before (run 46672466858, caused by a uiautomator dump, fixed in
  `bbc68c7`).

**Not established:** the cause.
- It follows the live-camera probe. That probe leaves a `getUserMedia` request pending in every
  run, because the browser blocks the live camera for extension pages on Android.
- The product does not offer the live camera on Android, and that path is unchanged.
- Today's runs also fell into a GitHub Actions incident ("Webhooks and Actions", major outage from
  17:42 UTC); this is not shown to be the cause either.

The item is therefore **not** classified as an infrastructure failure. It stays open until it is
reproduced or explained. Run 46939102783 and repeat 46946708633 on the same commit and Firefox
version passed the full phase.

**Later occurrences (monitoring, owner decision B4):** run 47165418791 (Firefox 160.0.1, commit
`da3208d`, 2026-12-03). It has the same signature:
- probe A hung (`getTree` no answer within 90 s);
- `adb logcat -d` was empty afterwards;
- no screenshot was taken after the hang.

All product checks before it passed, including S-navigated and S-duplicate. That makes 3 of about
14 Android runs since `431aee6`, always at the live-camera probe. Separately, run 47157320703
(`a263430`) failed before any test with an Android SDK download error ("Premature EOF" in
`sdkmanager`); its re-run passed.

An earlier statement in this session's report, "R-cam passed in the second run", was wrong. The
pull_request run did not contain the error record because the phase did not throw.

### 6.3 Local verification (desktop Firefox 161, production code at `bfc6d8c`)

**QR recognition** (`test/browser/qr-regression.mjs`, worker path):

| Image | Result |
|---|---|
| Photo A = original G-6c JPEG (6,265,216 bytes, EXIF 6) | CTA Test A, SHA-1/6/30, attempt 1, 432 ms |
| Photo B (5,953,123 bytes) | **CTA Test B, SHA-256/8/60, attempt 3** (the 400 px attempt), 517 ms |
| Synthetic moiré JPEGs, test card PNG | unchanged (attempts 1, 4, 2, 1) |

The 400 px attempt is one entry of the same bounded attempt list (37 attempts). It is subject to
the 25 s limit and to cancellation by terminating the worker, and its buffer is cleared like every
attempt. The unit tests check the 37 attempts with clearing, the time limit and first-hit stop.

**Benchmarks** (section 3): 113 + 42 scenes without regressions or false hits; harsh screen photos
10 → 23 of 36.

**Unit tests:** 300 of 300. **Release check:** 29 of 29.

**Account rows** (real CSS, 6 rows with 6- and 8-digit codes, 320/360/412 px × 100/130/200 %):
- In all 9 combinations every code is complete before the copy icon, every name takes at most two
  lines, and there is no horizontal scrolling.
- "Example Mail (alice@…)" and "Example Mail (bob@…)" are shown in full on the emulator (M-rows).
- Long names end after two lines; the long press shows them in full (M-longname).
- The 8-digit code at 320 px and 200 % fits after the size limit; before that fix it was cut.

**Capture gestures** (real `scan-screen.js`, synthetic touch pointer events, 5 viewports including
200 % and landscape). Every viewport passed:
- one-finger selection;
- a second finger drops an unfinished selection without scanning;
- two-finger pinch ×2 and pan, with the image kept in view;
- Reset returns exactly to the fitted view;
- rotation keeps the selection;
- after zooming, a one-finger selection around code B at the bottom of the capture reads
  **CTA Test B** (crop in capture pixels).

### 6.4 Still open for the physical device (owner)

- **Real multi-touch on the S24 Ultra:** one finger selects while two fingers navigate, without a
  mode change or an unintended selection. Only synthetic pointer events were tested.
- **Account rows:** at the device's real font and display size settings.
- **Camera photo through "Foto aufnehmen":** P-photo is not testable in the emulator. The Firefox
  chooser "Kamera" / "Dateien" remains.
- **The retake of code B:** not available here (`not_tested`).
