# 1.1-B3 – Android mobile UI and QR import

Status: **direction approved by the owner on 2026-11-30, with the decisions in section 8. A
first prototype is implemented on PR #55** (section 9). Product decision of the same day:
Firefox for Android gets a dedicated touch-optimized UI and QR-code provisioning. Tracking:
issue #56, PR #55, roadmap R1.1, R1.6 and R4.1.

## 1. Fixed constraints

These follow from the product decision and the roadmap rules:

- **Shared core stays as it is:**
  - the cryptographic core (`src/lib/`), the vault format and the session model;
  - the background message API;
  - the security architecture (non-extractable session key in `storage.session`, PBKDF2,
    lock rules).
  - The mobile UI is a new presentation layer over the same messages; no second code path
    touches secrets.
- **Desktop Firefox UI unchanged:** the 270 px popup, the options page and their CSS keep their
  behaviour and pixels. Desktop regression suites must stay green without changes.
- **One package:**
  - AMO serves one XPI to desktop and Android (`gecko_android` in the same manifest).
  - The mobile UI is therefore selected at runtime (`runtime.getPlatformInfo().os ===
    "android"`), not by a separate store build.
  - The `android` build target in `scripts/build-targets.mjs` exists for emulator testing only.
- **No new manifest permissions.** See section 5; every mechanism proposed here works with the
  current `storage`, `alarms`, `activeTab` and optional `idle`.
- **QR images and plaintext secrets:**
  - never logged, uploaded or persisted;
  - decoded offline in the extension page, held only in memory, released immediately after
    decoding;
  - written only as an account through the existing encrypted vault path.

## 2. How Firefox for Android shows an extension

**Known from documentation (to be confirmed on the emulator and a real device):**
- Extension Workshop, "Differences between desktop and Android extensions": there is no toolbar
  button. The action is listed under the browser menu's extensions entry. The popup opens as
  an overlay that covers the browser until it is closed.
- MDN recommends Mozilla's Acorn design system for popups that match Firefox.
- `action.openPopup()` has no effect on Fenix ([bug 1817809](https://bugzilla.mozilla.org/show_bug.cgi?id=1817809)).
- Popups may remain after an extension unloads ([bug 2015895](https://bugzilla.mozilla.org/show_bug.cgi?id=2015895)).

**Measured path to a code** (emulator, Firefox for Android 160.0.1, requirement 11): 3 taps from a
web page while unlocked, plus the unlock when locked, plus 1 tap to copy. The original
expectation was:
1. Open the browser menu.
2. Open "Extensions".
3. Tap "Compact TOTP Authenticator": the overlay opens; if locked, the unlock form shows.
4. Enter the master password and confirm (locked case only).
5. Tap the account row: the code is copied.

Assumption: 3 taps to see a code when unlocked, plus the unlock when locked, plus 1 tap to copy.

**Measurement plan:**
- An emulator run drives exactly this path with uiautomator, by visible text, and records the
  taps, the screens and the time to the first visible code.
- Ralf repeats it on a real device: the operator checklist (German) is prepared with phase 2.
- The result is recorded as evidence; the proposal is not changed to fit a better number.

## 3. Mobile UI design

**Layout:**
- One column, full overlay width, no fixed 270 px.
- System font size is respected (rem units), so text scales with Android font settings.
- Light and dark follow `prefers-color-scheme`, as on desktop.

```
Portrait                         Landscape
┌──────────────────────────┐     ┌────────────────────────────────────────────┐
│ CTA            🔒 Lock ⚙ │     │ CTA                       🔍  🔒 Lock  ⚙   │
│ 🔍 Search                │     ├─────────────────────┬──────────────────────┤
├──────────────────────────┤     │ Example Mail        │ Synthetic Bank       │
│ Example Mail             │     │ 123 456       ◔ 18s │ 654 321       ◔ 18s  │
│ 123 456          ◔ 18s   │     ├─────────────────────┼──────────────────────┤
├──────────────────────────┤     │ Git Host            │ ＋ Add account       │
│ Synthetic Bank           │     │ 987 654       ◔ 18s │                      │
│ 654 321          ◔ 18s   │     └─────────────────────┴──────────────────────┘
├──────────────────────────┤
│ ＋ Add account            │
└──────────────────────────┘
```

**Account list:**
- Each row is at least 48 × 48 dp (Material and Acorn touch target); spacing between targets is
  at least 8 dp.
- One tap on a row copies the code, with an announcement ("Code copied", `aria-live`) and a
  short visual confirmation.
- No long-press-only actions; edit and delete stay in the mobile settings.
- No search field in 1.1. The popup has none on desktop either; popup search is R3.4 (1.3).
- In landscape the list uses two columns from 600 dp width. No horizontal scrolling at 320 dp.

**Unlock:**
- A full-width password field (`autocomplete="current-password"`; `inputmode` stays default).
- A large unlock button, wrong-password feedback as on desktop.
- The field takes focus on open, so the keyboard appears.

**Settings:**
- A mobile settings page in a tab (the options page made responsive, or a separate mobile
  options document; to be decided after the launch measurement).
- Contents: auto-lock, accounts (edit, delete, order), import (QR, image, `otpauth://`, manual),
  export and recovery with the same confirmations as desktop.

**Accessibility and localization:**
- Labels on every control, focus order, contrast as on desktop (TEXT_CONTRAST rules).
- German and English strings for every new text, no removal of existing strings.

## 4. QR provisioning architecture

**Input routes**, all ending in the same validated preview:

| Route | Mechanism | Camera access |
|---|---|---|
| Scan with the camera, primary | `<input type="file" accept="image/*" capture="environment">`: Android opens the camera app, and the photo comes back as a file in memory | Only after the user taps "Scan"; the Android camera app runs in its own process; the extension never holds a camera stream |
| Live camera scan, optional | `getUserMedia({ video: { facingMode: "environment" } })` in the extension page | Only after "Scan". Risk: [bug 1878830](https://bugzilla.mozilla.org/show_bug.cgi?id=1878830) reports that the permission prompt does not appear for extension pages on Firefox for Android. Shipped only if a prototype shows it works on 160+ |
| Image or screenshot | `<input type="file" accept="image/*">` (Android photo picker) | None |
| Paste `otpauth://` URI | Text field; the user pastes with the system menu | None; no `clipboardRead` |
| Manual entry | Existing name and secret form (unchanged) | None |

**Decoding (offline):**
- Firefox has no `BarcodeDetector`, so a QR decoder must be bundled in the package. No network,
  no WebAssembly download, no remote service.
- Candidates, decision for the owner:
  - **jsQR**: Apache-2.0, pure JavaScript, about 250 KB unminified, no dependencies.
    Unmaintained since 2020 but small and widely used.
  - **ZXing-JS** (`@zxing/library`): Apache-2.0, maintained, larger.
- **Recommendation:** jsQR, vendored at a pinned version with recorded SHA-256 and licence entry,
  covered by the license audit and by fuzz and corpus tests (section 7).
- Steps:
  1. Draw the image to an `OffscreenCanvas`, downscaled to at most 1600 px on the long side.
  2. Read the pixels and decode.
  3. Clear the canvas and drop the `ImageData`, `File` and object URLs (`URL.revokeObjectURL`).
  4. On failure: "No QR code found", with nothing kept.

**Parsing `otpauth://`:** a new pure function in `src/lib/` with unit tests. It covers:
- `otpauth://totp/<label>?secret=…&issuer=…&algorithm=…&digits=…&period=…`;
- Base32 normalization through the existing `normalizeBase32`;
- limits from the existing `ALGORITHMS`, digits 6–8 and the existing period range;
- rejections: `hotp`, unknown algorithms, missing or invalid secret, oversize input (more than
  2 KB);
- `otpauth-migration://` (Google Authenticator export) is out of scope for 1.1 and belongs to
  R4.2 (placed in 1.2.0 on 2026-12-10, subject to the F0 assessment, #105).

**Preview before writing:**
- The decoded data is shown as name (editable), issuer, account, algorithm, digits and period.
  The secret is masked, with an option to show it.
- No current code in the preview. Extension pages never compute TOTP: an existing static test
  allows TOTP only in the background. The code appears in the list right after the account is
  added. (Changed from the first draft, which proposed computing the code in the page.)
- The user confirms or cancels.
- Only "Add" sends the existing `addAccount` message, so the vault write path, revision check and
  encryption are unchanged.
- Cancel discards everything.

**Never stored or logged:**
- No `console` output of URI, secret or image data, enforced by a lint rule for the new files
  and a test that scans the logs.
- No image in `storage.*`, IndexedDB, the cache or the clipboard.

## 5. Permissions and API limits

| Need | API | Manifest permission | Limitation |
|---|---|---|---|
| Copy code | `navigator.clipboard.writeText` on a tap | none, as today | Needs a user gesture; to be verified in the Android overlay (smoke A-clipboard) |
| Camera photo | file input with `capture` | none | Depends on the Android camera app; the result quality varies |
| Live camera | `getUserMedia` | none in the manifest (site permission prompt) | Bug 1878830; prototype first |
| Image import | file input | none | Android photo picker |
| `otpauth://` paste | text field | none | No automatic clipboard reading (no `clipboardRead`, by design) |
| Platform detection | `runtime.getPlatformInfo` | none | – |
| Open the popup programmatically | `action.openPopup` | – | Not supported on Fenix (bug 1817809); not used |
| Session timing | as desktop (`storage.session`, alarms) | as today | Android may stop the background earlier; the lock rules still apply (to be tested) |

No additional permission is requested. If a prototype shows that one is unavoidable, it is
brought to the owner before use.

## 6. Implementation order (owner decision)

1. **Finish the Android installation and smoke prototype:** done on the emulator.
   - Install, extension page, setup, account, TOTP check, session key, lock, unlock and
     wrong-password refusal all pass.
   - Gate PASS in runs 46490510298 and 46491294543.
   - The touch overlay and the clipboard follow in phase 2.
2. **This proposal:** review and approval by the owner, including the decoder choice.
3. **Permission and API checks on the emulator:**
   - launch-path measurement (section 2);
   - the clipboard in the overlay;
   - the `capture` file input;
   - a `getUserMedia` probe (only with a synthetic test QR shown on screen; no real secrets).
4. **Implement the approved approach:**
   - platform detection;
   - mobile popup layer;
   - responsive settings;
   - `otpauth` parser;
   - QR decoding;
   - preview.
5. **Emulator regression tests:**
   - the mobile UI in portrait and landscape (adb rotation);
   - tap targets (uiautomator bounds of at least 48 dp);
   - QR import from a synthetic image pushed to the emulator;
   - pasting a URI;
   - the preview and cancel path;
   - no image or plaintext in storage;
   - desktop suites unchanged.
6. **Real-device acceptance:** a German operator checklist for Ralf (camera scan, screenshot
   import, rotation, launch path count).

## 7. Tests planned for the new code

- **Unit:** the `otpauth` parser (valid, invalid, limits, Unicode labels, oversize), the
  preview model, and the decoder wrapper with a corpus of synthetic QR images (different
  sizes, rotations, low contrast, multiple codes, no code).
- **Fuzz:** random bytes and truncated images into the decoder wrapper. It must not throw
  uncaught errors or hang (time limit per image).
- **Security:**
  - `storage.local` and `storage.session` contain no URI, secret or image after import or
    cancel;
  - the console has no secret;
  - the account written equals the preview;
  - the vault stays encrypted.
- **Desktop:** the Firefox desktop suites and the Chromium suites must pass unchanged.

## 8. Owner decisions (2026-11-30)

1. **jsQR** is the initial decoder. It is audited, pinned, licence and source recorded, and has
   no remote runtime dependency (docs/THIRD-PARTY.md).
2. QR decoding is tested with synthetic images, malformed input, unsupported URI schemes and
   oversized files.
3. **Android image selection and camera capture** are the primary import route.
4. **Camera-based QR import is mandatory for 1.1** (owner correction 2026-12-01):
   - Camera capture (native camera app) is implemented and is the supported route; real-device
     verification is pending.
   - A **live camera scanner** is investigated and goes into 1.1 if it works reliably without
     security compromises or unjustified permissions. Otherwise the limitation is documented.
   - Only desktop QR import stays in 1.4.
5. **The existing options page is made responsive.** No separate options implementation.
6. **Desktop QR image import stays in 1.4** (R4.1). The QR section is shown only on Android.
7. The desktop UI, the vault format, the encryption and the session-key rules stay unchanged.
8. A preview and an explicit confirmation are required before a decoded account is imported.
9. No secrets or QR images in logs or CI artifacts.

## 9. Prototype status (PR #55)

| Item | Implemented | Tested |
|---|---|---|
| jsQR 1.4.0 vendored and pinned; the release audit fails on any change | yes | unit tests, release-audit negative tests |
| `otpauth://` parser | yes | unit tests: valid input, defaults, Unicode, hotp, migration, other schemes, malformed input, ranges, size |
| Offline QR decoding with file limits (10 MB, image type, 50 MP, 1600 px decode size) | yes | unit tests: synthetic, inverted, small and long codes, noise, blank, truncated; emulator Q-reject |
| Android popup touch layout (64 px rows, 48 px buttons, full width, two columns from 600 px) | yes | emulator M-popup, M-landscape, with screenshots |
| Responsive options page (48 px controls on Android only) | yes | emulator M-options |
| QR section: camera capture, image selection, paste a link; masked preview; confirm or cancel | yes | emulator Q-image, Q-confirm, Q-cancel, Q-uri, Q-reject |
| No plaintext in storage; no secret in logcat, the geckodriver log or the results | yes | emulator Q-storage, Q-nolog |
| Desktop unchanged | rules scoped to `data-platform="android"` | desktop Firefox and Chromium CI suites green |
| System picker and camera app themselves | – | not testable on the emulator; real-device acceptance |
| Launch path to the popup overlay | measured | **3 taps from a web page** to visible codes, unlocked: More options, then Extensions (expandable entry), then Compact TOTP Authenticator (A-launch, screenshot). From the home screen "Extensions" opens the add-on manager instead |
| One tap on a row of the real overlay copies | yes | emulator A-touch: the row is found by its accessible name and the page announces "Code copied"; Android's clipboard preview window appears right after the tap. The clipboard value itself is not read (A-clipboard NOT_TESTED) |
| Live camera (`getUserMedia`) | no | separate prototype later (decision 4) |

**Emulator test method:** the QR images are drawn in page memory from a module matrix and handed
to the real file input. No QR image exists as a file or an artifact.
