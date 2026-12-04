# 1.1-B3 – Android prototype evidence (emulator)

QR scanning after the real-device test of 2026-12-01: `QR-DEVICE-FINDINGS.md`.
Failed device acceptance of test build 1.0.0.2 and the corrections: `QR-DEVICE-FINDINGS-2.md`.
QR recognition root-cause status and the controlled ZXing evaluation: `QR-DECODER-EVALUATION.md`.
Device test of signed test build 1.0.0.3, the code B photo (moiré), the account-row proposal and the capture view: `QR-DEVICE-FINDINGS-3.md`.
Adaptive image enhancement (evaluation only, not integrated): `QR-ENHANCEMENT-EVALUATION.md`.
Device test of signed test build 1.0.0.4: screen selections (code A), duplicate accounts, screen region on the options page: `QR-DEVICE-FINDINGS-4.md`.
Can "Take a photo" open the camera directly? (investigation, 1.0.0.5): `CAMERA-DIRECT-OPEN.md`.
**Consolidated Android acceptance summary and remaining 1.1.0 work: `ANDROID-ACCEPTANCE-SUMMARY.md`.**
R-cam emulator hang, targeted diagnostics without CTA: `RCAM-DIAGNOSTICS.md`.

Latest run: GitHub Actions 46531039396 (informational Android workflow), commit `77393e7`.
Device: Android 14 (API 34) emulator, image `UE1A.230829.050`, Firefox for Android 160.0.1,
geckodriver 0.37.1.

Result: **gate PASS, 28 PASS, 0 FAIL, 1 NOT_TESTED** (A-clipboard: the clipboard value is not read).
The desktop PBKDF2 job in the same workflow: 2 PASS.

Synthetic data only. The key in the QR preview is masked, and no QR image exists as a file.

**Visual review:**
- Visual approval by the owner on 2026-11-30, subject to three refinements, which are
  implemented below.
- Review sheet: `android-ui-review.png`.

| Screenshot | Shows |
|---|---|
| `screens/popup-portrait.png` | Popup on Android, portrait: 64 px rows, 48 px buttons; a long name is truncated |
| `screens/overlay-long-press.png` | **Real Firefox overlay** after an adb long press on the long name: the row shows the full name, nothing copied (A-longpress) |
| `screens/overlay-after-launch-path.png` | Real overlay after 3 taps from a web page (A-launch) |
| `screens/options-groups.png` | Options page: account blocks (name on full width, buttons in one line), "Import QR code" open, "Add account manually" collapsed |
| `screens/qr-preview-masked.png` | Preview after decoding a synthetic QR image (key masked, nothing written yet) |
| `screens/options-german.png` | German labels with both sections open (M-german-narrow) |
| `screens/options-long-name.png` | Long German name in the account table, wrapped at words (M-table) |
| `screens/popup-landscape.png` | Landscape: two columns from 600 CSS px |

**Checks in the run:**
- **Smoke:** A-install, A-ui, A-setup, A-totp, A-key, A-lock, A-wrong, A-popup.
- **Mobile UI:** M-popup, M-landscape, M-height, M-longname, M-options, M-table, M-german-narrow.
- **QR import:** Q-image, Q-preview-kept, Q-confirm, Q-cancel, Q-uri, Q-reject, Q-sections,
  Q-storage, Q-nolog.
- **Unlock investigation:** K-derive, K-store (critical), K-cache and K-timing (info).
- **Overlay:** A-longpress, A-touch.
- **Info:** A-pbkdf2, A-launch, A-clipboard-write.

**Refinements (owner request 2026-11-30):**
1. **Popup height:**
   - CTA sets no minimum height (M-height): the document ends with its content at 381 px, and
     the rest of the 782 px overlay belongs to Firefox.
   - Nothing was removed because nothing CTA-caused was found.
2. **Long names:**
   - A long press (550 ms; Firefox reports it as contextmenu) expands the row to the full name
     and announces it; it never copies.
   - A normal tap still copies at once. Keyboard and desktop are unchanged, and screen readers
     already get the full name in the row's accessible name.
3. **Sections:** "Import QR code" (open) and "Add account manually" (collapsed), on Android only.
   Editing an account opens the manual section, and collapsing keeps typed values and an active
   QR preview.

**Found during the review and fixed:**
- The options account table wrapped long names letter by letter. On Android each account is now a
  block: the name on full width, the buttons in one line.

**Not covered on the emulator:**
- The 320 CSS px width: Firefox refuses `setViewport` for extension pages. German labels were
  checked at 414 px.
- The system photo picker, the camera app, the clipboard value and a real device.
