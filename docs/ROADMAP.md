# Roadmap 1.1–1.4

Status: **approved planning targets** (owner approval 2026-11-29). Version assignments are
targets, not release promises. Each version still needs its own analysis, review and release
approval (RELEASE.md). The published 1.0.0 (tag `v1.0.0`, AMO listed) stays unchanged.

Analysis and implementation packages for 1.1: [PLAN-1.1-CROSS-PLATFORM.md](PLAN-1.1-CROSS-PLATFORM.md).

## Requirements that apply to every version

- Firefox users keep their encrypted vault, settings and extension ID across updates.
- The compact popup stays the default.
- No plaintext TOTP secret, master password or derived key leaves the device.
- No new network access, permission or telemetry without the owner's explicit approval.
- Accessibility (keyboard, focus, contrast) and the de/en localization are not reduced.

## 1.1.0 — Cross-platform and multilingual support

| # | Requirement | Related |
|---|---|---|
| R1.1 | Firefox for Android | #56; scope below (owner decision 2026-11-30) |
| R1.2 | Google Chrome | #22 (Chromium feasibility study, Chrome and Edge) |
| R1.3 | Microsoft Edge | #22 |
| R1.4 | Brave, Vivaldi and Opera compatibility | #22 ("other Chromium-based browsers where compatible") |
| R1.5 | Shared browser-independent codebase | #22 |
| R1.6 | Touch optimization | #56; dedicated mobile UI for Android, scope below |
| R1.7 | Additional languages: French, Spanish, Italian, Brazilian Portuguese, Dutch, Polish | Priority right after the Android real-device test (owner decision 2026-12-01); localization rule in DEVELOPMENT.md |
| R1.8 | Automatic browser-language detection | – |
| R1.9 | Optional manual language selection | – |
| R1.10 | Localized store descriptions | – |
| R1.11 | Cross-browser and cross-platform test matrix | #31 (Windows CI flake in the browser suite) is to be resolved or re-classified as part of the new matrix; **R-cam emulator hang (2026-12-03):** reproduced without CTA in two modes: emulator process vanishes (cause open; exit code and kernel log now recorded in every Android run) and Firefox frozen by Android's cached-apps freezer after a blind BACK (harness fix proposed); `evidence/1.1-b3/RCAM-DIAGNOSTICS.md` |

### Android scope of R1.1 and R1.6 (owner decision 2026-11-30)

These are sub-items of R1.1 and R1.6, not new top-level requirements; the total stays 32.
Proposal: [ANDROID-MOBILE-UI-QR.md](ANDROID-MOBILE-UI-QR.md). Status as of 2026-11-30.

| # | Sub-item | Status |
|---|---|---|
| R1.1-a | Installation and smoke prototype on the emulator (install, setup, account, TOTP, lock/unlock) | implemented and tested on the emulator: gate PASS, latest run 46506261807 with 19 PASS (smoke, mobile UI, QR, overlay touch). Firefox for Android 160.0.1, Android 14. Clipboard value not read (NOT_TESTED). CI stays informational |
| R1.1-b | Shared cryptographic core, vault format and security architecture unchanged | constraint; held: one PBKDF2 600,000 per unlock (K-derive, D-derive); nothing decrypted is stored after a lock (K-store). Browser-side PBKDF2 result cache documented in SECURITY.md §11.5/§11.7 and docs/evidence/1.1-b3/UNLOCK-TIMING.md; investigation closed (owner decision 2026-12-01), no crypto, salt or format change |
| R1.1-c | Desktop Firefox UI unchanged | constraint; no UI change so far |
| R1.1-d | Measure the real launch path (interactions until a TOTP code is visible) | measured on the emulator: 3 taps from a web page to visible codes (unlocked), 1 more tap copies (A-launch, A-touch). Real device: acceptance pending |
| R1.1-e | Mozilla mobile extension UX recommendations followed | planned (proposal section 2) |
| R1.1-f | Permissions and browser API limits identified | partly tested: test automation needs geckodriver `--allow-system-access` (automation only). Rest proposed (proposal section 5); emulator checks planned |
| R1.1-g | **Mandatory for 1.1:** camera-based QR import. The user opens the phone camera, captures the QR code, it is decoded offline, the account is reviewed and the import confirmed; the camera is used only after the user starts it | **Device acceptance of test build 1.0.0.2 FAILED (2026-12-01).** Corrected: on Android "Scan QR code" shows CTA's choice first; "Take a photo" opens Firefox's camera/media chooser (browser-imposed, `capture` ignored), then the camera app; decoding in a worker with a wider search. Emulator 160.0.1 and 162.0b4 Beta: P-entry, P-repeat PASS (runs 46745211615, 46745209707). A real camera photo on the device is still open; no new signing request until the owner approves (evidence/1.1-b3/QR-DEVICE-FINDINGS-2.md) **Update 2026-12-02:** ZXing decoder and JavaScript area averaging (the owner's failing JPEG recognised in Firefox Beta 162 by QR Pixel Check); candidate test build `1.0.0.3` from `c55ac2a` prepared (guide section B, fingerprint 41 files `3c80541b…711c`); emulator gate PASS on 160.0.1 and 162.0b4 Beta (runs 46776369586, 46776370406). Signing and device test by the owner pending **Device test 1.0.0.3 (2026-12-02):** G-1a PASS; camera photos of code A and B recognised on the S24 Ultra; one photo of code B failed (screen moiré; ZXing localisation), fixed by a 400 px whole-picture attempt on PR #55; "Take a photo" still shows Firefox's Kamera/Dateien chooser (known limitation, no workaround) (evidence/1.1-b3/QR-DEVICE-FINDINGS-3.md) **B4 (2026-12-02, owner approval for a device test only):** candidate test build `1.0.0.4` from `f4d82f4` prepared (guide section B, 41 files, fingerprint `5f95cad8…c16b`, reproduced in two clean worktrees); mandatory S24 Ultra tests G-1a, G-3, G-3b, G-6c, G-6e, G-6f, G-21, G-6d. Open risk accepted by the owner: intermittent emulator adb/WebDriver hang (R-cam ERROR, 2 of 6 runs, cause unknown). Signing and device test by the owner pending **B5 (2026-12-02):** device test of 1.0.0.4 (installation, gestures, SHA-256 PASS; code A in screen selections, duplicates, missing screen card fixed on PR #55); candidate test build `1.0.0.5` from `7777dcd` prepared (42 files, fingerprint `b0b766b1…f26a`) with the owner's source-tab safety check (address fingerprint, S-navigated, S-closed). Signing and device test G-6g to G-6j by the owner pending **Device test 1.0.0.5 (2026-12-03): PASS** for G-6g, G-6h, G-6i, G-6j A/B, gestures and SHA-256. **Camera direct-open investigation closed** (owner decision 2026-12-03): no variant opens the camera directly on Firefox 160/162 (`evidence/1.1-b3/CAMERA-DIRECT-OPEN.md`); the Firefox chooser stays, no custom camera UI |
| R1.1-g2 | Live camera QR scanner (getUserMedia) | **decided:** live scanning stays available where it works (desktop browsers); on Firefox for Android the confirmed Firefox limitation (bug 1878830) is accepted. No content-script workaround, no broader permission. States kept apart: no camera, user denial, browser block (shown as blocked, never as a denial), camera app available (Q-camera-blocked, unit tests) |
| R1.1-m | Unified "Scan QR code" entry, preference (automatic, camera, screen, image, always ask), capability layer and fallback chain on all platforms | implemented: popup chooser, src/lib/scan.js (unit tests). Android since the failed device acceptance of 1.0.0.2: the choice always comes first (no preference, no live-camera card); options page with one card per working route (Q-cards); a cancelled picker leaves the choice usable (P-repeat, R-repeat). Desktop unchanged |
| R1.1-n | Screen-region QR capture of the current tab (snipping-tool style, frozen capture, Escape cancels) on Firefox desktop, Chrome, Edge and Firefox for Android; activeTab only, no new permission | implemented and approved (frozen capture with region selection; no scripting permission). E2E PASS on Firefox, Chrome and Edge with a test-only host-permission build, and on Firefox for Android from a real overlay tap. **Release blocker:** verify the real user-invoked activeTab workflow on Firefox desktop, Chrome and Edge without the test-only host permission **Device test 1.0.0.3 (2026-12-02):** G-6a works, but code B near the bottom of the capture was out of reach (captured, clipped by the view); on Android the capture starts fitted below a compact toolbar; one finger selects, two fingers pan and pinch-zoom, "Reset view" (PR #55, S-fit, S-gesture) (evidence/1.1-b3/QR-DEVICE-FINDINGS-3.md §5) **B5:** screen region again from the Android options page (same web page only, address checked; navigated or closed tab never captured); selections read at several scales; every scan click answers in the view **1.0.0.5 device PASS** (G-6g, G-6h, G-6j A/B: navigated or closed source tab never captured). Owner decisions 2026-12-03: hint asks for the whole code with a little margin; no automatic crop padding |
| R1.1-o | "QR Scanner" settings tab (entries, appearance, scanner, general): preferred method, camera, capabilities with retry, behaviour | implemented; browser suite QS-1..3, T-1/T-2/T-5 |
| R1.1-h | QR import from an existing image or screenshot | **Device acceptance of 1.0.0.2 FAILED** ("no QR code found" for stored images). Cause: the decoder search was too narrow (synthetic envelope 29/40 and 28/40 previously). Now `qrAttempts` in a worker: 37/40 and 39/40 (`test/qr-envelope.mjs`); phone-screenshot regression test; R-pick-png/jpeg/shot and P-image PASS on 160.0.1 and 162.0b4 Beta. Device re-test open **Update 2026-12-02:** ZXing decoder and JavaScript area averaging (the owner's failing JPEG recognised in Firefox Beta 162 by QR Pixel Check); candidate test build `1.0.0.3` from `c55ac2a` prepared (guide section B, fingerprint 41 files `3c80541b…711c`); emulator gate PASS on 160.0.1 and 162.0b4 Beta (runs 46776369586, 46776370406). Signing and device test by the owner pending **Device test 1.0.0.3 (2026-12-02):** G-6c PASS (the previously failing JPEG, no perceptible delay) (evidence/1.1-b3/QR-DEVICE-FINDINGS-3.md) |
| R1.1-i | Manual secret entry kept; paste an `otpauth://` URI | implemented and tested (Q-uri, unit tests); manual entry unchanged |
| R1.1-j | Offline decoding; QR images and plaintext secrets never logged, uploaded or persisted | implemented: pinned jsQR, no network; tested (Q-storage, Q-nolog, unit tests) |
| R1.1-k | Validated preview before writing to the encrypted vault | implemented and tested (Q-image, Q-confirm, Q-cancel) |
| R1.1-l | Emulator regression tests and real-device acceptance | emulator regression tests: gate PASS, 28 PASS. Signing and device-test guide ready for the owner (docs/acceptance/ANDROID-GERAETETEST.md: build, checks, checksums, unlisted signing by the owner, signed-XPI verification against the unsigned build, installation, 21 device steps, clean-up). Waiting for the owner's signing and device results **Device test 1.0.0.3 (2026-12-02):** G-1a, G-6c PASS; findings: code B photo, account-row truncation (two-line rows proposed on PR #55, M-rows), capture view (S-fit). No new test build requested yet **B4:** candidate `1.0.0.4` (`f4d82f4`) prepared; R-cam emulator hang open (accepted risk, monitored in future runs); adaptive image enhancement stays experimental and out of the build **B5:** candidate `1.0.0.5` (`7777dcd`); duplicate accounts refused for every creation path (effective TOTP configuration) **Consolidated status:** `evidence/1.1-b3/ANDROID-ACCEPTANCE-SUMMARY.md` (device results 1.0.0.2–1.0.0.5; G-21/G-13 rows and the rest of guide section D not explicitly reported; remaining 1.1.0 work) |
| R1.6-a | Compact mobile account list, touch targets of at least 48 dp, one-tap copy | implemented and tested on the emulator (M-popup, M-height, M-longname, A-longpress); visually approved 2026-11-30 with refinements, which are implemented: long press shows the full name without copying |
| R1.6-b | Portrait and landscape | implemented and tested on the emulator (M-landscape) |
| R1.6-c | Mobile-friendly settings and unlock | implemented and tested: responsive options page with "Import QR code" (open) and "Add account manually" (collapsed) sections (Q-sections, Q-preview-kept), account blocks for long names (M-table), German labels (M-german-narrow at 414 px; 320 px not settable on the emulator) |

No new permission, merge, signing, store submission or release without the owner's approval.

## 1.2.0 — Secure synchronization

| # | Requirement | Related |
|---|---|---|
| R2.1 | End-to-end encrypted vault synchronization | #24 (research: Firefox Sync first, provider-independent for Android) |
| R2.2 | Nextcloud/WebDAV as the preferred initial backend | #24 lists WebDAV as a provider-independent option. **Changes #24's first priority** (Firefox Sync); #24 is to be updated after the 1.2 analysis |
| R2.3 | Multiple devices | #24 |
| R2.4 | Conflict detection and resolution | #24 (revision and conflict model) |
| R2.5 | Previous-state recovery | builds on the 1.0 previous-vault copy (#25 V2) |
| R2.6 | Device management and revocation | – |
| R2.7 | Full offline operation | – |
| R2.8 | No transmission of master passwords or plaintext secrets | #24 security requirements |
| R2.9 | Routine background sync without repeated password entry | owner decision 2026-12-03; design: ciphertext-only transport with a per-device credential, merges at the next password session (`docs/PROPOSAL-BIOMETRIC-UNLOCK.md` §6) |
| R2.10 | Explicit authorization when enrolling a new sync device | owner decision 2026-12-03; design: vault password on the new device plus approval on an enrolled device (§6) |

Synchronization is the first feature that needs network access. It needs a separate
permission, privacy and threat-model approval before implementation.

## 1.3.0 — User experience

| # | Requirement | Related |
|---|---|---|
| R3.1 | Configurable popup width and height | – |
| R3.2 | Investigate mouse-based resizing | – |
| R3.3 | Arrow-key navigation | #46 |
| R3.4 | Popup search | – |
| R3.5 | Favorites | – |
| R3.6 | Drag-and-drop ordering | – |
| R3.7 | Improved screen-reader and keyboard accessibility | #46; 1.0 limitation "screen-reader output not verified" |

## 1.4.0 — Import, export and backups

| # | Requirement | Related |
|---|---|---|
| R4.1 | QR-code import | **Moved to 1.1 for every platform** (owner decision 2026-12-01; supersedes "desktop in 1.4"): unified scan entry, live camera, screen region of the current tab, camera photo, image, otpauth link; see R1.1-g to R1.1-n and docs/QR-SCAN-1.1.md. The historical 1.4 placement is kept here for traceability |
| R4.2 | Additional authenticator import formats | – |
| R4.3 | Additional export formats | – |
| R4.4 | Backup reminders | – |
| R4.5 | Improved recovery workflows | #17 (import an encrypted export into a non-empty vault) |

## Planned — Biometric access to TOTP codes (high priority, owner requests 2026-12-03)

Roadmap and architecture only; no implementation, no change to the production vault format or the
Android test builds. **Not part of CTA 1.1.0.** Security concept, compatibility and incompatibilities:
`docs/PROPOSAL-BIOMETRIC-UNLOCK.md`.

**Owner decision 2026-12-03:** biometrics are only for everyday access to TOTP codes; vault
management always requires the vault password, with no biometric bypass.

| ID | Requirement | Status |
|---|---|---|
| R5.1 | OS-managed biometrics only; CTA never collects or stores fingerprints | design: WebAuthn platform authenticator with user verification (§4). The platform may accept the device PIN or pattern; no fingerprint-only promise (§4a.3) |
| R5.2 | Biometrics unlock only the read-only code view (show and copy codes) | design: separate code-view store under its own key K_cv (§3) |
| R5.3 | Vault password required to add, change, delete, import or export accounts and to change sensitive security settings | design: administration only in a password session; step-up from the code view (§3) |
| R5.4 | Biometrics never authorize vault administration | design: the biometric session holds no vault key; security review (proposal §7a): vault confidentiality and integrity are cryptographic; the code-view store must be signed (ECDSA, private key inside the vault) and settings authenticated (MAC under K_pw); storage availability against code inside the extension cannot be guaranteed by any extension design |
| R5.5 | Secrets encrypted at rest; no cosmetic lock | design: code-view store AES-GCM under random K_cv, wrapped only under the password key or the PRF-derived key (§3, §4) |
| R5.6 | Cryptographically protected, device-bound biometric mechanism without storing the vault password | design: WebAuthn PRF (user-verified secret) → HKDF → K_bio. **Binding is to the extension profile plus the passkey, not to the physical device** (synced passkeys); security does not rely on salt secrecy; assertion origin validation and key separation required (§4a). Future test matrix: reboot, repeated unlock, cancel, alternative authenticators, Firefox Release (§4a.5). Owner decisions open: §11; **phase S0 authorized 2026-12-03:** disposable spike `spikes/s0-webauthn-prf/` (own test ID, synthetic data, host permission only there), S24 Ultra procedure `docs/acceptance/S0-BIOMETRIE-SPIKE.md`; desktop Firefox 161 locally: `extension:prf` true, own origin and uncovered RP ID rejected with SecurityError; **S0 on the S24 Ultra (Android 17, Firefox Beta 162, Samsung Pass) 2026-12-03: technical feasibility PASS.** WebAuthn from the extension page; PRF on `get()`; output stable across unlocks and a Firefox restart; another salt refused (`docs/evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md` §8). Not tested: phone reboot, cancel, wrong finger, Google Password Manager, Firefox 160 release. **Open reliability risk:** the first attempt failed with "no passkeys available" for a just-registered passkey, cause unknown, not fixed. The passkey is synchronized (BE/BS set), so binding is to the profile plus the passkey (proposal §4). Feasibility only, not production readiness; prerequisites in proposal §10 |
| R5.7 | Safe password-based recovery when biometrics are unavailable | design (§7) |
| R5.8 | Evaluate feasibility, security boundaries and vault-format impact before implementation | done for planning: vault record v1 unchanged, three new storage records and two session levels (§5.4, §5.5) |
| R5.9 | No unnecessary new permissions | **conflict:** Firefox allows WebAuthn from extension pages only with an RP ID in `host_permissions` (bug 1956484); needs an owner decision. **Device test PASS 2026-12-04 (S24 Ultra, Beta 162, Samsung Pass): `compact-totp-auth.github.io` is the preferred candidate RP ID** (`docs/evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md` §9, §9.1; **phone reboot PASS 2026-12-04**; cancel, PIN fallback, other providers and Firefox Release open; technical feasibility, not production readiness; the first-attempt "no passkeys" incident with the old RP ID stays an open reliability observation). **Owner decision 2026-12-03:** candidate permanent RP ID `compact-totp-auth.github.io` (organization `compact-totp-auth`, static Pages site without scripts), host permission requested only when the user enables passkey unlock; device test package `docs/acceptance/S0-RPID-MIGRATION.md` (new test ID, not signed yet). **Free neutral RP ID proposed (2026-12-03):** a dedicated GitHub organization, RP ID `<org>.github.io` (a registrable domain under the public suffix `github.io`), no Pages site, no server; device check without a site first (`docs/PROPOSAL-WEBAUTHN-RP-ID.md`) |

## Fallback

| # | Requirement |
|---|---|
| RF.1 | Investigate a standalone Android application only if Firefox for Android proves inadequate (decision after the 1.1-B Android prototype) |

## Status (updated 2026-11-30, evening)

Evidence lives in the linked PRs and in `docs/evidence/`. "Done" needs evidence; no requirement
is closed without it.

| # | Status | Issue | PR | Evidence / remaining |
|---|---|---|---|---|
| R1.1 Firefox for Android | in progress (B3, separate draft PR) | #56 | #55 (draft) | Emulator (Android 14, Firefox for Android 160.0.1): smoke test plus mobile UI and QR checks, gate PASS (e.g. run 46499053847, 18 PASS). QR import prototype: pinned jsQR, image and camera capture, otpauth link, masked preview and confirmation. Open: popup overlay, clipboard, launch-path count, live camera, real device |
| R1.2 Chrome | **in progress** | #22 | #53 (merged), #54 (draft) | B1: session key A+, 12/12 real-popup checks, owner acceptance 8/8. B2: functional suite 43 PASS (42 Firefox IDs ported, 64 not yet, 37 of them the appearance matrix) |
| R1.3 Edge | **in progress** | #22 | #53 (merged), #54 (draft) | required CI check since 2026-11-30 after 3 consecutive complete runs (12/12, 34 PASS on the previous suite version) |
| R1.4 Brave, Vivaldi, Opera | in progress (compatibility-tested, not officially supported) | #22 | #54 (draft) | Opera: manual on the owner's PC. Vivaldi 8.3.4191.47 standalone on the test VM: install and extension load PASS; session and functional checks NOT_TESTED because Vivaldi needs an interactive desktop (VIVALDI-VM.md). The interactive run is postponed until after the Android UI review; the preferred route is a temporary RDP right set by the owner. Brave deferred. No CI jobs in 1.1 |
| R1.5 Shared codebase | **implemented and tested** | #22 | #53 (merged) | platform adapter, `build-targets`, reproducible builds; unit, build and static tests |
| R1.6 Touch optimization | prototype (dedicated Android layout, owner decision 2026-11-30) | #56 | #55 (draft) | Popup touch layout (portrait and landscape) and responsive options page; tested on the emulator (M-popup, M-landscape, M-options); desktop unchanged |
| R1.7 Six languages | not started (1.1-C) | – | #53 (prerequisite) | locale completeness test covers every locale directory |
| R1.8 Browser-language detection | unchanged since 1.0 (`browser.i18n`) | – | – | applies to the new languages in 1.1-C |
| R1.9 Manual language selection | not started (1.1-C) | – | – | – |
| R1.10 Localized store descriptions | draft en/de | – | #54 (draft) | docs/store/CHROMIUM-LISTING.md; translations in 1.1-C |
| R1.11 Test matrix | **in progress** | #31 | #53 (merged), #54 (draft) | 10 required checks on `main` (Firefox ×5, Chrome, Edge, unit ×2, test) incl. the update test from `v1.0.0`; #31: 33/33 clean Windows runs, still open |
| R2.1–R2.8 Synchronization | planned for 1.2, not started | #24 | – | WebDAV proposal (docs/PROPOSAL-24-WEBDAV.md), #24 unchanged until the owner decides |
| R3.1–R3.7 User experience | planned for 1.3, not started | #46 (R3.3) | – | – |
| R4.1–R4.5 Import, export, backups | planned for 1.4, not started | #17 (R4.5) | – | – |
| RF.1 Android app (fallback) | depends on the R1.1 result | – | – | – |

## Existing issues, checked 2026-11-29

| Issue | Actual subject | Placement |
|---|---|---|
| #17 | Import an encrypted cta-export into a non-empty vault (preview, selective, no overwrite) | 1.4 (R4.5) |
| #22 | Chromium support (Chrome, Edge): feasibility study, target 1.1.0 | 1.1 (R1.2–R1.5); the analysis in PLAN-1.1 answers its study questions |
| #24 | Encrypted synchronization: evaluate Firefox Sync, keep Android provider-independent | 1.2 (R2.1–R2.8); its backend priority needs updating (R2.2) |
| #31 | Browser check C4-6: intermittent seeding conflict on Windows CI | 1.1 test matrix (R1.11); not a feature |
| #46 | Arrow-key navigation in the TOTP popup | 1.3 (R3.3) |

## Tracking

All 32 requirements (R1.1–RF.1) stay tracked. The owner confirmed this on 2026-11-29; it
replaces the earlier reference to "24 previously discussed requirements".
