# Roadmap 1.1–1.3

Status: **approved planning targets** (owner approval 2026-11-29). Version assignments are
targets, not release promises. Each version still needs its own analysis, review and release
approval (RELEASE.md). The published 1.0.0 (tag `v1.0.0`, AMO listed) stays unchanged.
**Release structure after 1.1.0 consolidated on 2026-12-04** (owner decision): 1.2.0 usability and
biometric unlocking, 1.3.0 encrypted backup and automatic synchronization; see below.
**Scope expansion on 2026-12-10** (owner decision "CTA 1.2.0 — Owner Scope Expansion"): every
remaining local feature, usability improvement and standalone backup/recovery item goes into 1.2.0;
1.3.0 is reserved for automatic encrypted synchronization and the central WebDAV/Nextcloud vault
infrastructure; see "Scope expansion for 1.2.0" below.

Analysis and implementation packages for 1.1: [PLAN-1.1-CROSS-PLATFORM.md](PLAN-1.1-CROSS-PLATFORM.md).

## Requirements that apply to every version

- Firefox users keep their encrypted vault, settings and extension ID across updates.
- The compact popup stays the default.
- No plaintext TOTP secret, master password or derived key leaves the device.
- No new network access, permission or telemetry without the owner's explicit approval.
- Accessibility (keyboard, focus, contrast) and the de/en localization are not reduced.
- From 1.2.0: the UX principles and the UX acceptance gate (owner decision 2026-12-10,
  `DEVELOPMENT.md`). A compact popup, progressive disclosure, automatic behaviour over options, and
  no unexpected UI change after an update.

## 1.1.0 — Cross-platform and multilingual support

Status 2026-12-09: implemented and accepted as RC3 `1.0.92` (owner acceptance B, C, E, A2, D PASS) and RC4 `1.0.93` (14 corrected messages; signed, verified, owner retest G PASS); release PR prepared, publication pending the owner decision ([RELEASE-DECISION-1.1.0.md](RELEASE-DECISION-1.1.0.md)). Deferred UX findings: #84, #85, #86 (1.1.1).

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

## Release structure after 1.1.0 (owner decision 2026-12-04)

The owner consolidated the releases after 1.1.0 into two. This **supersedes** the earlier
four-release split: 1.2 synchronization, 1.3 user experience, 1.4 import, export and backups, plus
biometrics as a separately planned item.

| Release | Theme | Requirements (2026-12-04) | Requirements after the 2026-12-10 expansion |
|---|---|---|---|
| **1.2.0** | Usability and biometric unlocking | R3.1–R3.7, R5.1–R5.10 | R3.1–R3.8, R5.1–R5.10, **R4.2–R4.5** |
| **1.3.0** | Encrypted backup and automatic cross-device synchronization | R2.1–R2.14, R4.4, R4.5 | R2.1–R2.14 |

**What the decision fixes:**
- Biometric unlocking is a **core 1.2.0 requirement**, not an optional follow-up.
- Automatic synchronization is **mandatory for 1.3.0**. Manual file export and import alone does
  not meet it. The intended experience is a one-time setup, then automatic synchronization without
  moving files between devices.
- Each release is split into internally testable packages. Each is still published as **one**
  release.

Requirement IDs stay as they were for traceability; only their release changes.
- **Acceptance criteria, packages and open architecture decisions:**
  [PLAN-1.2-1.3.md](PLAN-1.2-1.3.md).
- **Kept unchanged:** the 1.1.0 release plan ([PLAN-1.1-RELEASE.md](PLAN-1.1-RELEASE.md)). Its
  mentions of "sync, 1.2" and "the 1.3 UX items" describe the earlier structure.

## Scope expansion for 1.2.0 (owner decision 2026-12-10)

Decision "CTA 1.2.0 — Owner Scope Expansion". It **extends** the 2026-12-04 structure; it does not
replace it. Requirement IDs and earlier decisions stay; moves are marked in the tables.

- **1.2.0** receives every remaining local feature, usability improvement and standalone backup and
  recovery item:
  - all existing usability and biometric requirements, including the S2 revision 2 architecture
    (`docs/S2-ARCHITECTURE-1.2.md`, PR #102; owner approved all six §11 decisions on 2026-12-10 and
    authorized the S3 implementation);
  - **R4.4** backup reminders and **R4.5** improved recovery, including selective import into an
    existing vault, **moved from 1.3.0**;
  - **R4.2** and **R4.3** additional import and export formats, **placed in 1.2.0** subject to a
    security and interoperability assessment (package F0, PLAN-1.2-1.3 §2.4);
  - all remaining local UX: favorites, ordering (R3.6 is confirmed), popup sizing, keyboard and
    screen-reader accessibility, Android font scaling, QR workflow refinements and the outstanding
    1.1.x usability defects (new R3.8). The defects are planned for the focused 1.1.1 maintenance
    release (confirmed 2026-12-10); 1.2.0 takes only what has not shipped.
- Existing features stay unchanged unless a focused improvement is needed.
- **1.3.0** is reserved for automatic encrypted cross-device and cross-browser synchronization and
  the central WebDAV/Nextcloud vault infrastructure: sync, central storage, WebDAV transport, device
  enrolment and revocation, distributed conflict management and cross-device key rotation
  (R2.1–R2.14).
- Packages, gates and the security decisions that block the new 1.2.0 work:
  [PLAN-1.2-1.3.md](PLAN-1.2-1.3.md) §0, §2.

## 1.2.0 — Usability, biometric unlocking, local backup and recovery, import and export

### Usability

| # | Requirement | Related |
|---|---|---|
| R3.1 | Configurable popup width and height (compact UI and popup sizing) | – |
| R3.2 | Investigate mouse-based resizing | – |
| R3.3 | Arrow-key navigation | #46 |
| R3.4 | Popup search | #60 |
| R3.5 | Favorites | #60 |
| R3.6 | Drag-and-drop ordering | #60; not named in the 2026-12-04 decision; **ordering confirmed for 1.2.0 by the owner on 2026-12-10** (PLAN-1.2-1.3 D-U3) |
| R3.7 | Improved screen-reader and keyboard accessibility | #46; 1.0 limitation "screen-reader output not verified" |
| R3.8 | **New 2026-12-10:** outstanding 1.1.x usability defects and QR workflow refinements. Planned for the separate 1.1.1 maintenance release (confirmed 2026-12-10); 1.2.0 takes only what has not shipped | #84, #85, #86, #93, #94, #100 (milestone `1.1.1`); PLAN-1.2-1.3 package M1 |

### Local backup, recovery and formats (moved or placed 2026-12-10)

| # | Requirement | Related |
|---|---|---|
| R4.2 | Additional authenticator import formats | **Placed in 1.2.0 on 2026-12-10** (before: backlog, D-S9). Subject to the F0 assessment; owner decisions D-F1–D-F4 approved 2026-12-10 (PLAN-1.2-1.3 §2.4). #105 |
| R4.3 | Additional export formats | Same as R4.2; #105 |
| R4.4 | Backup reminders (robust encrypted backup) | **Moved from 1.3.0 on 2026-12-10.** Local only: no new permission, no network. #106 |
| R4.5 | Improved recovery workflows | **Moved from 1.3.0 on 2026-12-10.** #17 (selective import of an encrypted export into a non-empty vault), milestone `1.2.0` |

### Biometric access to TOTP codes

Security concept, compatibility and incompatibilities: `docs/PROPOSAL-BIOMETRIC-UNLOCK.md`. The S0
feasibility evidence stays as recorded (`docs/evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md`).
Development continues through the gates S1–S4 of the proposal (§8).

**Owner decision 2026-12-03:**
- Biometrics are only for everyday access to TOTP codes.
- Vault management always requires the vault password; there is no biometric bypass.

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
| R5.10 | **Core release requirement (owner decision 2026-12-04):** 1.2.0 ships biometric or screen-lock unlocking of the code view; it is not an optional follow-up | Primary target: Firefox for Android (S0 PASS on the S24 Ultra). The desktop Firefox, Chrome and Edge scope depends on the S1 matrix (PLAN-1.2-1.3 D-B8). Tracking: #61 |

## 1.3.0 — Automatic encrypted synchronization and central vault infrastructure

Theme narrowed on 2026-12-10: automatic encrypted cross-device and cross-browser synchronization and
the central WebDAV/Nextcloud vault infrastructure. The standalone backup and recovery items R4.4 and
R4.5 moved to 1.2.0.

| # | Requirement | Related |
|---|---|---|
| R2.1 | End-to-end encrypted vault synchronization | #24 |
| R2.2 | Nextcloud/WebDAV as the preferred initial backend | #24. **Decided** (owner decision 2026-12-04 confirms the roadmap): WebDAV first; Firefox Sync stays documented as a possible later backend (`docs/PROPOSAL-24-WEBDAV.md`) |
| R2.3 | Multiple devices, across the supported desktop and Android browsers | #24 |
| R2.4 | Conflict detection and resolution | #24 (revision and conflict model) |
| R2.5 | Previous-state recovery | builds on the 1.0 previous-vault copy (#25 V2) |
| R2.6 | Device management and revocation | #24 |
| R2.7 | Full offline operation | #24 |
| R2.8 | No transmission of master passwords or plaintext secrets | #24 security requirements |
| R2.9 | Routine background sync without repeated password entry | owner decision 2026-12-03; design: ciphertext-only transport with a per-device credential, merges at the next password session (`docs/PROPOSAL-BIOMETRIC-UNLOCK.md` §6). Interaction with the 1.3.0 automatic-sync requirement: PLAN-1.2-1.3 D-S2 |
| R2.10 | Explicit authorization when enrolling a new sync device | owner decision 2026-12-03; design: vault password on the new device plus approval on an enrolled device (§6) |
| R2.11 | **Automatic synchronization is mandatory (owner decision 2026-12-04):** one-time setup per device, then synchronization without manual file transfer; eventual consistency after offline periods | #24 |
| R2.12 | Deletion propagation: a deleted account stays deleted on every device and cannot be resurrected by an offline device or a rolled-back server | #24 |
| R2.13 | Secure cross-device key provisioning and key management (enrolment keys, rotation after a revocation or password change) | #24; PLAN-1.2-1.3 D-S3, D-S5 |
| R2.14 | Backend credentials (for example a WebDAV app password) protected as a new secret class; the server is untrusted (rollback, replay and fork detection) | #24; PLAN-1.2-1.3 D-S4, D-S6 |
| ~~R4.4~~ | Backup reminders | **Moved to 1.2.0 on 2026-12-10** (was here from 2026-12-04) |
| ~~R4.5~~ | Improved recovery workflows | **Moved to 1.2.0 on 2026-12-10** (was here from 2026-12-04); #17 |

Synchronization is the first feature that needs network access. It needs a separate
permission, privacy and threat-model approval before implementation.

## After 1.3.0 — Standalone apps for Android and iOS (owner decision 2026-12-27)

A **separate project** with its own releases; it does not delay or extend 1.3.0. It supersedes the
condition in RF.1. Nothing has started. Tracked in #185, milestone `Mobile apps`.

| # | Requirement | Note |
|---|---|---|
| R6.1 | **First milestone, prototype with synthetic accounts:** open the existing shared vault (file format and rules of SECURITY.md §18), show the codes offline, and sync one edit in both directions with the extension | Basis for every further decision (technology, stores, security model of the local storage) |
| R6.2 | **Long-term goal:** broader feature parity with the extension | Scope decided after the prototype |

## After 1.3.0 — Shared vault, deferred parts (no version assigned)

1.3.0 shipped the optional shared vault over WebDAV/Nextcloud in Firefox desktop and Firefox for Android (#24).
These agreed parts were not included:

| # | Requirement | Tracked in |
|---|---|---|
| R2.3 (open part) | Shared vault in Chrome and Edge | #193 |
| R2.6, R2.10, R2.13 (revocation) | Device management: list, approval of a new device, removal | #192 |
| R2.16 | OneDrive as second backend, after WebDAV | #191 |

Firefox Sync (R2.2) stays a documented option, not an agreed item.

## After 1.3.0 — Recovery key (confirmed by the owner on 2026-12-27, no version assigned)

| # | Requirement | Note |
|---|---|---|
| R2.15 | Emergency backup with a separately printable recovery key: works after losing all devices or forgetting the master password | #24, revision 2, section 8 (proposal, not approved in detail). Needs its own security review and design approval before implementation. Not part of 1.3.0 |

## Not scheduled after the consolidation (historical placements)

| # | Requirement | Note |
|---|---|---|
| R4.1 | QR-code import | **Moved to 1.1 for every platform** (owner decision 2026-12-01; supersedes "desktop in 1.4"): unified scan entry, live camera, screen region of the current tab, camera photo, image, otpauth link; see R1.1-g to R1.1-n and docs/QR-SCAN-1.1.md. The historical 1.4 placement is kept here for traceability |
| R4.2 | Additional authenticator import formats | Was 1.4. Not named in the 2026-12-04 decision; backlog until the owner places it (PLAN-1.2-1.3 D-S9). **Placed in 1.2.0 on 2026-12-10** |
| R4.3 | Additional export formats | Same as R4.2 |

## Fallback

| # | Requirement |
|---|---|
| RF.1 | Investigate a standalone Android application only if Firefox for Android proves inadequate (decision after the 1.1-B Android prototype). **Superseded on 2026-12-27** by R6.1 |

## Status (updated 2026-11-30, evening; post-1.1 rows 2026-12-04)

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
| R3.1–R3.7 Usability | **1.2.0**, in progress (2026-12-10): U3 arrow keys and U1 search in open PRs | #46 (R3.3, R3.7), #60 (R3.1, R3.2, R3.4–R3.6) | #103 (U3), #104 (U1 search, stacked on #103) | acceptance criteria PLAN-1.2-1.3 §2.1; favorites, ordering and popup sizing not started |
| R3.8 1.1.x defects | milestone `1.1.1` (focused maintenance release); 1.2.0 package M1 only for anything not shipped | #84, #85, #86, #93, #94, #100 | #101 (#100) | PLAN-1.2-1.3 §2.2 M1 |
| R5.1–R5.10 Biometric unlocking | **1.2.0**; S0 feasibility PASS (Android); S1 matrix and S2 architecture in PR #102, **S2 §11 approved and S3 authorized by the owner on 2026-12-10**; S3, S4 not started | #61 | #102 | S0 evidence `docs/evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md`; S3 gates G-S3-1..6 (`S2-ARCHITECTURE-1.2.md` §12) |
| R2.1–R2.14 Synchronization | shared vault over WebDAV/Nextcloud **shipped in 1.3.0** on 2026-12-28 (Firefox desktop and Android). **Not included:** Chrome and Edge (R2.3), device list, approval and revocation (R2.6, R2.10, part of R2.13) | #24; open: #193, #192 | #182 | [record](evidence/1.3.0/RELEASE-1.3.0.md) |
| R4.4–R4.5 Backup and recovery | **1.2.0** since 2026-12-10 (was 1.3.0), not started; decisions D-I1, D-I2, D-K1, D-K2, D-P1 approved 2026-12-10, so BR1–BR3 are unblocked (UX gates apply) | #17 (R4.5), #106 (R4.4) | – | packages BR0–BR3 |
| R4.2–R4.3 Further formats | **1.2.0** since 2026-12-10 (was not scheduled), not started; D-F1–D-F4 approved 2026-12-10; F1/F2 follow the F0 assessment | #105 | – | packages F0–F2 |
| RF.1 Android app (fallback) | depends on the R1.1 result | – | – | – |

## Existing issues, checked 2026-11-29; milestones updated 2026-12-09

| Issue | Actual subject | Placement |
|---|---|---|
| #17 | Import an encrypted cta-export into a non-empty vault (preview, selective, no overwrite) | 1.2.0 (R4.5), milestone `1.2.0` since 2026-12-10 (was `1.3.0`) |
| #22 | Chromium support (Chrome, Edge): feasibility study, target 1.1.0 | 1.1 (R1.2–R1.5), milestone `1.1.0` (moved from `post-1.0` on 2026-12-09); development requirements met, open until the 1.1.0 release; store publication is separate (D-4) |
| #24 | Encrypted synchronization: evaluate Firefox Sync, keep Android provider-independent | 1.3.0 (R2.1–R2.14), milestone `1.3.0`; WebDAV first (R2.2) |
| #31 | Browser check C4-6: intermittent seeding conflict on Windows CI | 1.1 test matrix (R1.11); not a feature; no milestone (infrastructure, monitored) |
| #46 | Arrow-key navigation in the TOTP popup | 1.2.0 (R3.3, R3.7), milestone `1.2.0` |
| #56 | Firefox for Android support | 1.1 (R1.1, R1.6), milestone `1.1.0`; open until 1.1.0 is published on AMO for Android |
| #60 | 1.2.0 usability: search, favorites, ordering, popup sizing | 1.2.0 (R3.1, R3.2, R3.4–R3.6), milestone `1.2.0` |
| #61 | 1.2.0 biometric (passkey PRF) unlocking of the code view | 1.2.0 (R5.1–R5.10), milestone `1.2.0` |
| #75 | CI reliability: intermittent Windows browser-job failures | R1.11 test matrix; no milestone (infrastructure); C4-3 part resolved by #81 |
| #84, #85, #86 | UX findings from the RC3 owner acceptance (tab reuse, Escape navigation, settings page right after the upgrade) | milestone `1.1.1` (new, 2026-12-09); not part of 1.1.0; R3.8 |
| #93, #94, #100 | Language-switch preview reset, AI linguistic QA wording, Android font scale (PR #101) | milestone `1.1.1`; R3.8 |
| #105 | Additional authenticator import and export formats (R4.2, R4.3) | milestone `1.2.0` (created 2026-12-10) |
| #106 | Backup reminders (R4.4) | milestone `1.2.0` (created 2026-12-10) |

Milestones `1.1.0` and `1.1.1` were created on 2026-12-09 to mirror this plan (1.1.0 = R1.x release; 1.1.1 = follow-up of the RC3 acceptance). No requirement moved between versions.
On 2026-12-10 #17 moved from milestone `1.3.0` to `1.2.0` (R4.5), and the milestone descriptions of
`1.2.0` and `1.3.0` were updated to the expanded scope. The `1.1.1` issues keep their milestone.
**Release organization (confirmed by the owner 2026-12-10):**
- 1.1.1 is a focused maintenance release (#84, #85, #86, #93, #94, #100);
- 1.2.0 is the consolidated release for local functionality;
- 1.3.0 is automatic multi-device synchronization.

## Tracking

All requirements (R1.1–RF.1) stay tracked. The owner confirmed this on 2026-11-29; it
replaces the earlier reference to "24 previously discussed requirements".
- Count: 32 at the 2026-11-29 approval.
- Added since: R2.9 and R2.10 (2026-12-03), R5.1–R5.9 (2026-12-03), R5.10 and R2.11–R2.14
  (2026-12-04), R3.8 (2026-12-10),
  R2.15 and R6.1–R6.2 (2026-12-27), R2.16 (2026-12-31, agreed in #24 on 2026-12-22).
- Total now: **53**. None was removed.
