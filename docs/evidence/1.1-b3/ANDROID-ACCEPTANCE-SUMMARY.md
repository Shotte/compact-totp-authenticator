# CTA 1.1 – Firefox for Android: consolidated acceptance summary (as of 2026-12-03)

Scope: the signed Android test builds on the owner's Samsung Galaxy S24 Ultra with Firefox Beta,
and the emulator CI. This is not a release decision.
- Production CTA 1.0.0 and the signed test build 1.0.0.5 are unchanged.
- PR #55 stays a draft.

## 1. Physical-device acceptance (owner)

| Build (commit) | Result | Details |
|---|---|---|
| 1.0.0.2 (`304bb74`) | **FAILED** | System picker before CTA's choice, QR not recognized (`QR-DEVICE-FINDINGS-2.md`) |
| 1.0.0.3 (`c55ac2a`) | **Partly PASS** | PASS: G-1a (four cards first); G-6c (the original failing JPEG); camera photo of code A. Findings, fixed in 1.0.0.4: a photo of code B failed (moiré); account names truncated; screen region unreachable at the bottom (`QR-DEVICE-FINDINGS-3.md`) |
| 1.0.0.4 (`f4d82f4`) | **Partly PASS** | PASS: installation; one-finger selection; two-finger pan and zoom; SHA-256 code B. Findings, fixed in 1.0.0.5: code A in screen selections; duplicate accounts; screen card missing on the options page (`QR-DEVICE-FINDINGS-4.md`) |
| 1.0.0.5 (`7777dcd`) | **PASS for all reported steps** | See the table below |

**Device steps confirmed on 1.0.0.5:**

| Step | Content | Result |
|---|---|---|
| G-6g | Repeated screen captures A → B → A, also from the options page | PASS |
| G-6h | Visible feedback when the selection holds no QR code | PASS |
| G-6i | No duplicate accounts | PASS |
| G-6j A | Source tab navigated to `https://example.com`: recapture refused with an understandable message, no capture | **PASS (2026-12-03)** |
| G-6j B | Source tab closed: recapture refused, no unrelated tab captured | **PASS (2026-12-03)** |
| Gestures | One-finger selection; two-finger pan and pinch-zoom | PASS |
| SHA-256 | Code B recognized | PASS |

**Accepted browser limitation:** "Foto aufnehmen" shows Firefox's Camera/Files chooser.
`CAMERA-DIRECT-OPEN.md` shows that no variant opens the camera directly; the owner decided to keep
it.

**Not explicitly reported on a device** (no anomaly was reported, but that is not a PASS):
- G-21 and G-13: compact account rows, also at the largest font;
- the rest of guide section D for 1.0.0.5: G-0 to G-20 apart from those listed above, including
  the PBKDF2 times (G-20), the lock checks (G-16 to G-19) and the clipboard (G-10).

## 2. Emulator CI (latest)

| Commit | Run | Result |
|---|---|---|
| `7777dcd` (the 1.0.0.5 candidate) | Android 160.0.1, 46983242697 | gate PASS, 50 PASS |
| `7777dcd` | Android 162.0b4, 46985481981 | gate PASS, 50 PASS |
| `7777dcd` | Desktop CI, 46983242527 | success |
| `a263430` (UX refinements) | Android 160.0.1 attempt 2; 162.0b4 | gate PASS |
| `a263430` | Desktop | Green on attempt 2. Attempt 1 failed with an Android SDK download error and a one-off Windows C3-1 failure, both recorded |
| `da3208d` | Desktop; 162.0b4 | green |
| `da3208d` | Android 160.0.1 | R-cam ERROR (the open emulator hang, `QR-DEVICE-FINDINGS-3.md` §6.2) |

## 3. Remaining work before 1.1.0 can be release-ready

**Android-specific:**
1. **Remaining device steps:** G-21 and G-13 (account rows), plus the rest of guide section D on the
   final candidate. Alternatively, an owner decision on which of these the earlier builds already
   cover.
2. **R-cam emulator hang:** reproduced **without CTA** in two modes (`RCAM-DIAGNOSTICS.md`):
   - the emulator process vanishes (cause open; the exit code is now recorded);
   - Firefox frozen by Android after a blind BACK in the harness.

   This is a test-environment failure, not a product defect. The Android gate must still become
   reliable (R1.11).
3. **Release packaging:**
   - production build target `android` (production ID, `gecko_android`);
   - the production version 1.1.0;
   - the AMO listing marked compatible with Android;
   - signing by the owner.

   None of this has started.
4. **Review and merge decision for PR #55** (draft), and the owner's code review.

**Version-wide 1.1.0 scope** (`docs/ROADMAP.md`):

| Item | State |
|---|---|
| R1.2–R1.5 Chromium (Chrome, Edge, shared codebase; #22, PR #54 draft) | Open until reviewed and merged |
| **Manual desktop check** of the screen-region capture (activeTab) on Firefox, Chrome and Edge | Open release blocker |
| R1.7 additional languages (fr, es, it, pt-BR, nl, pl) | Not started; only de and en exist. The next priority after the Android device test (owner decision 2026-12-01) |
| R1.8–R1.10 language detection, manual selection, localized store descriptions | Open |
| R1.11 cross-browser test matrix | Open, including #31 and the C3-1 observation |
| Documentation | USER-GUIDE (Android, QR import, duplicate notice, recapture), SECURITY.md (duplicate rule, recapture source records in `storage.session`), AMO listing texts, release notes |

**Not part of 1.1.0:** biometric access (R5; S0 technical feasibility PASS on the S24 Ultra, including the RP ID `compact-totp-auth.github.io` and a phone reboot, `S0-DEVICE-FINDINGS-1.md` §8, §9, §9.1; not production-ready) and synchronization (1.2.0).
