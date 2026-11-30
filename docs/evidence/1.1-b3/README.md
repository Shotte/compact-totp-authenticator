# 1.1-B3 – Android prototype evidence (emulator)

Run: GitHub Actions run 46507288112 (informational Android workflow), commit `15055b9`.
Device: Android 14 (API 34) emulator, image `UE1A.230829.050`, Firefox for Android 160.0.1,
geckodriver 0.37.1. Result: **gate PASS, 19 PASS, 0 FAIL, 1 NOT_TESTED** (A-clipboard: the
clipboard value is not read). Synthetic data only. The secret in the QR preview is masked, and no
QR image exists as a file.

| Screenshot | Shows |
|---|---|
| `screens/popup-portrait.png` | Popup document on Android, portrait: 64 px rows, 48 px buttons, full width (M-popup) |
| `screens/popup-landscape.png` | Landscape: two columns from 600 CSS px (M-landscape) |
| `screens/options-qr-section.png` | Responsive options page with the Android-only QR section (M-options) |
| `screens/qr-preview-masked.png` | Preview after decoding a synthetic QR image: editable name, issuer, account, parameters, masked key; nothing written yet (Q-image) |
| `screens/overlay-after-launch-path.png` | The real popup overlay after 3 taps from a web page: More options, then Extensions, then Compact TOTP Authenticator (A-launch) |

**Checks in the run:**
- **Smoke:** A-install, A-ui, A-setup, A-totp, A-key, A-lock, A-wrong, A-popup.
- **Mobile UI:** M-popup, M-landscape, M-options.
- **QR import:** Q-image, Q-confirm, Q-cancel, Q-uri, Q-reject, Q-storage, Q-nolog.
- **Overlay:** A-touch (one real tap on an overlay row; the page announces "Code copied"; Android's
  clipboard preview window appears).
- **Info:** A-pbkdf2, A-launch, A-clipboard-write.

**Not covered on the emulator:** the system photo picker and the camera app themselves, the
clipboard value, a real device. These go to the real-device acceptance.
