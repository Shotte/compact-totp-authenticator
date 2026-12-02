# 1.1-B3 – Device test of signed test build 1.0.0.3: results, code B photo, account rows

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
- the two same-service names are shown in full;
- there is no horizontal scrolling;
- the same holds at 200 % text size.

Screenshots: `mobile-popup-rows.png` and `mobile-popup-rows-200.png` in the run artifacts.
M-longname now also detects a name cut over two lines.

**Open owner decision:** whether separate issuer and account fields should be stored in future.
This would affect the data model and the exports, and it is not part of this proposal.
