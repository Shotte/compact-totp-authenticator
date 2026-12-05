# CTA 1.1.0: release plan and blocker register (2026-12-04)

Status: **plan for owner review.** No implementation has started.
- Production 1.0.0, Android-Test 1.0.0.5, the S0 evidence and the signed S0 packages are
  unchanged.
- PR #54 and PR #55 stay drafts.
- No merge, signing, publication or release without explicit owner approval.
- Biometric unlock (R5) and synchronization (R2) are **not part of 1.1.0**.

## 1. Current state (evidence)

| Item | State |
|---|---|
| `main` | `48c4944`: 1.0.0 line plus #53 (Chromium platform layer, B1) and #57 (CI concurrency) |
| **PR #54**, B2 Chromium integration | Draft. 19 commits on `dea50cf`. CI green on `c3ef0b3` (run 46521594900: Firefox release, ESR and ESR 140 on three OSes, Chrome and Edge on Windows, unit). Mergeable. Brave, Opera and Vivaldi: standalone smoke, and the Vivaldi interactive run postponed by owner decision |
| **PR #55**, B3 Firefox for Android | Draft. 109 commits on the **same base** `dea50cf`, so #54 and #55 are siblings. It does not contain #57. The desktop, QR-screen and KDF jobs are green. Android gate: see §2, C-1 and C-2 |
| Overlap #54 ↔ #55 | 7 files changed on both branches: `.github/workflows/ci.yml`, `docs/ROADMAP.md`, `package.json`, `scripts/build-targets.mjs`, `scripts/check-release.mjs`, `test/build-targets.test.mjs`, `test/static.test.mjs` |
| Android device acceptance | 1.0.0.5: every reported step PASS (G-6g to G-6j, gestures, SHA-256). **G-21 and G-13 not reported**, nor the rest of guide section D (`docs/evidence/1.1-b3/ANDROID-ACCEPTANCE-SUMMARY.md`) |
| Locales | `de` and `en` only. 329 keys on #55 (223 on #54) |
| Open issues | #56 (Android), #22 (Chromium), #31 (Windows CI flake), #46 and #17 (later versions), #24 (sync, 1.2) |

## 2. Blocker register

### A. Actual release blockers (code, integration, packaging)

| ID | Blocker | Done when |
|---|---|---|
| A-1 | **Integration of #54 and #55.** They are siblings with 7 overlapping files | Both are in `main`, with the full CI green on the merge result (§3) |
| A-2 | **Update path from 1.0.0** (requirement: "Firefox users keep vault, settings and ID"). `test/browser/update-test.mjs` exists; the 1.1 plan makes it a release gate | Signed or unsigned update test 1.0.0 → 1.1.0 candidate PASS: same ID `{f587432b-…}`, vault and settings kept |
| A-3 | **Release packaging:** Firefox production manifest for desktop **and** Android (`gecko_android`, production ID, version 1.1.0), Chromium package (B2 reproducible ZIP), `check-release` for every target | `npm run release:source` and the Chromium packager produce verified packages; package audits PASS |
| A-4 | **R1.7 languages** fr, es, it, pt_BR, nl, pl: 329 keys each, never removing de/en strings | Static locale-completeness test PASS for 8 locales. Every UI is checked at 414 px and on the desktop popup for overflow (German and Polish are the longest). Owner sign-off on translation quality (decision D-3) |
| A-5 | **R1.8 language detection:** the WebExtension `i18n` API already follows the browser UI language, with fallback `default_locale: en` | Test: each of the 8 locales is shown when the browser language matches; an unknown language falls back to English |
| A-6 | **R1.9 manual language selection:** `browser.i18n` cannot switch at run time. It needs a small own message lookup over the bundled `_locales` files, used by every `getMessage` and `data-i18n` call site | Setting "Language: automatic / list"; unit and browser tests; no network; default "automatic". **Scope decision D-4** |
| A-7 | **R1.10 store descriptions:** AMO listing (desktop and Android), Chrome Web Store and Edge Add-ons, in the 8 languages | Texts reviewed by the owner; no claims beyond the evidence |

### B. Physical-device and manual tests (owner)

| ID | Test | Needed for |
|---|---|---|
| B-1 | **Android G-21 and G-13** (account rows, largest font and display size) on a build that contains the final UI | A-1 result; required step of the device guide |
| B-2 | **Android guide section D** (G-0 to G-20) on the **release candidate**: PBKDF2 times, lock, clipboard, QR routes | Final candidate |
| B-3 | **Manual desktop check of the screen-region capture** (activeTab) on Firefox, Chrome and Edge | Listed as an open release blocker since B2 |
| B-4 | Desktop manual acceptance of the release candidate (Firefox; Chrome and Edge popup, unlock, copy, export and import) | Final candidate |
| B-5 | Language spot check on a device and desktop (de plus two of the new locales; longest strings) | A-4 to A-6 |
| B-6 | Optional, decision D-5: Brave, Opera and Vivaldi interactive runs | R1.4 "where compatible" |

### C. CI infrastructure and test stability

| ID | Item | Evidence | Proposed handling |
|---|---|---|---|
| C-1 | **R-cam emulator hang, mode A** (emulator process vanishes) | Reproduced without CTA (`RCAM-DIAGNOSTICS.md`). Exit code and kernel log recorded since `b05efa6`; no new occurrence evaluated yet | Evaluate the next occurrence with the artifacts. Not a product defect |
| C-2 | **R-cam mode B** (Firefox frozen after a blind BACK) | Run 47184912954; the probe contains the same blind BACK | Harness fix in WP-1 |
| C-3 | **Q-confirm FAIL in run 47188369408** (`c985dd8`): `codeMatches:false`; account written, preview closed, inputs cleared. PASS in the runs before and after | The test reads the stored code via `getCodes` and computes the expected code with a **separate** `Date.now()` afterwards. A 30 s period boundary between the two gives a mismatch. *Likely harness race; not proven* | WP-1: compare against the codes of the time step the response was computed for, or accept the adjacent step |
| C-4 | #31 Windows seeding conflict (C4-6), the one-off C3-1 Windows failure, the SDK "Premature EOF" | Recorded; not reproduced | Re-classify inside the R1.11 matrix; no product change without reproduction |
| C-5 | #55 does not contain #57 (per-PR concurrency); new pushes cancel running PR jobs | Cancelled runs 47227814913 and 47227215874 | Solved by A-1 (merging `main`) |

### D. Documentation and localization tasks

| ID | Task |
|---|---|
| D-1 | `USER-GUIDE.md`: Android, QR import (all routes), screen recapture, duplicate notice, Chromium installation, language selection |
| D-2 | `SECURITY.md`: duplicate rule, recapture source records in `storage.session`, Chromium session model (from B1/B2), Android differences |
| D-3 | `PRIVACY.md` (B2 draft), `THIRD-PARTY.md` (jsQR, ZXing), `PLATFORMS.md` |
| D-4 | Release notes 1.1.0 (en and de, then the 6 locales for the store texts) |
| D-5 | ROADMAP status per requirement; close or re-target #22, #56 and #31 at release |

### E. Deferred, not part of 1.1.0

Biometric/passkey unlock (R5, S0 completed, RP ID candidate `compact-totp-auth.github.io`),
synchronization (R2, #24), #17, #46, the 1.3 UX items.

## 3. Integration order (Chromium and Android)

1. **#54 first.** It is smaller (19 commits), green, and the Chromium platform layer it builds on
   is already in `main`. Before the merge it needs `main` (#57) merged in and a CI re-run. The
   owner merges.
2. **Then bring `main` into #55** with a merge commit, not a rebase of 109 published commits.
   Resolve the 7 overlapping files:
   - `ci.yml`: union of the jobs;
   - `build-targets`: both targets;
   - `check-release`, `static.test` and `build-targets.test`: union of the checks;
   - `ROADMAP.md`: newest status per row;
   - `package.json`: union of scripts and devDependencies.
3. **Full CI on the merge result:**
   - desktop Firefox matrix, Chrome and Edge;
   - QR-screen, KDF and unit jobs;
   - the Android gate on 160 and 162.
4. **#55 leaves draft only after** this, plus WP-1 (§4) and B-1. The owner merges.
5. **After both are in `main`:** languages (A-4 to A-6), store texts, documentation, packaging,
   then the release candidate.

Languages after the merge, so that the 329 keys (#55) plus any B2 keys are translated once on the
combined set.

## 4. Work packages (smallest executable, in order)

| WP | Content | PASS gate | FAIL handling | Depends on |
|---|---|---|---|---|
| **WP-1** | **Android harness stabilization**, test code only: Q-confirm time-step comparison (C-3); BACK only when a dialog or overlay is detected, and Firefox brought to the foreground before BiDi phases (C-2) | Unit check of the time-step helper; one Android run each on 160.0.1 and 162 with gate PASS; any R-cam ERROR evaluated with `emulator-exit.txt` and `host-dmesg.txt` before judging | A FAIL that is not explained by artifacts stops the package. No product change | none (only `test/android/`, no overlap with #54) |
| WP-2 | `main` into #54, CI re-run, owner review | Full CI green | Fix only what the merge breaks | owner |
| — | **Owner merges #54** | — | — | WP-2 |
| WP-3 | `main` into #55, resolve the 7 files | Full CI green including the Android gate | Resolve or revert the conflicting hunks, never weaken a check | #54 merged, WP-1 |
| WP-4 | Signed Android test build 1.0.0.6 from the WP-3 result for **B-1** (G-21, G-13), only if the owner wants it before the RC | Owner device PASS | Back to WP-3 | WP-3, owner signing |
| — | **Owner merges #55** | — | — | WP-3, B-1 or decision D-1 |
| WP-5 | R1.8 and R1.9: language detection test and manual language selection (decision D-4) | Unit and browser tests; no network; the de and en UI unchanged | — | merged `main` |
| WP-6 | R1.7: six locales, all keys, static completeness test extended to 8 | 8 × N keys; overflow checks at 414 px and in the desktop popup | Shorten the strings, never remove a locale key | WP-5 (keys final) |
| WP-7 | R1.10 store texts and documentation D-1 to D-4 | Owner review | — | WP-6 |
| WP-8 | Release candidate 1.1.0: packages (A-3), update test (A-2), package audits | All automated gates PASS | — | WP-5 to WP-7 |
| WP-9 | Owner acceptance B-2 to B-5 on the RC, then the release decision | Owner PASS | Fix in a new RC | WP-8 |

## 5. Compatibility and regression matrix for 1.1.0

| Platform | Automated (CI) | Manual / device |
|---|---|---|
| Firefox desktop release, ESR, ESR 140 (Linux, Windows, macOS) | Browser suite, unit, KDF, QR-screen, update test 1.0.0 → 1.1 | B-3, B-4 |
| Firefox for Android 160 release and 162 beta (emulator, Android 14) | Android gate (smoke, mobile UI, QR, screen scan, R-cam informational) | S24 Ultra: B-1, B-2 |
| Chrome (Windows) | Chromium functional suite, QR-screen | B-3, B-4 |
| Edge (Windows) | Chromium functional suite (required), QR-screen | B-3, B-4 |
| Brave, Opera, Vivaldi | Standalone smoke evidence (B2) | B-6 (decision D-5) |
| Locales de, en plus 6 | Static completeness; rendering spot checks | B-5 |

## 6. Owner decisions needed

| ID | Decision |
|---|---|
| D-1 | Does B-1 (G-21, G-13) need a new signed Android test build before the RC (WP-4)? Or is it tested only on the RC? |
| D-2 | Approval to start WP-1 (test code only) |
| D-3 | **Translation source and review** for the six languages: drafts by Claude plus owner or native review, or external translators. Wording changes after review are expected |
| D-4 | **R1.9 manual language selection**: keep it in 1.1.0 (WP-5, an own message lookup) or move it to a later version. R1.8 (automatic) works without it |
| D-5 | R1.4 Brave, Opera and Vivaldi: is the standalone smoke enough for "where compatible", or are the interactive runs required? |
| D-6 | Chrome Web Store: the developer registration has a one-time fee. Edge Add-ons and AMO are free. Publish to Chrome in 1.1.0 or later? **2026-12-05: the owner completed the registration (fee paid, dashboard 0 items, limit 0/2). Publication stays pending the 1.1.0 acceptance and a separate approval (D-4); account checks: `store/CHROMIUM-LISTING.md` §1** |
