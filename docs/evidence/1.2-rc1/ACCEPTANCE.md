# CTA 1.2.0 RC1 — acceptance results

Packages: the AMO-unlisted-signed RC1 builds verified in [BUILD.md](BUILD.md) ("Signed packages").
Checklist: [`docs/acceptance/RC-1.2.0-ABNAHME.md`](../../acceptance/RC-1.2.0-ABNAHME.md).
Owner-reported results are marked as such; they are manual evidence, not automated results.
Synthetic data only.

## Section 3 — Firefox for Android, Galaxy S24 Ultra (owner-reported, 2026-12-16)

Package: Android test `1.1.0.8`, XPI SHA-256
`14dccfa8cf508589f7ad6cd498362649c679c395f0629a6420c25176a3fd895f`, isolated test ID
`{51e386f1-3428-4a4a-9485-4ce1605e9c78}`.

| Check | Result | Covers |
|---|---|---|
| Installation of the signed XPI, biometric enrolment | PASS | S3, #61 |
| 3-1 D-2: lock only, no automatic prompt | PASS | S3 D-2 (first signed build with `2bacdc5`), #61 |
| 3-2 D-1, D-6, D-6b, D-9, D-9b (Firefox Beta) | PASS | #61 |
| 3-3 D-12: D-1, D-6, D-9 in Firefox Release | PASS | #61 |
| 3-4 D-10, D-10a: biometric-only session restrictions | PASS | #61 |
| 3-5 F-1 and 3-6: maximum Android font and display size, CTA font size small/normal/large, favorites | PASS | #100 criterion 5, #101, #60 (favorites on Android) |
| 3-7 H: data retention | PASS | S3 H, #61 |
| 3-8 backup reminder B-1, B-2 | PASS | #106 (B-1, B-2 only) |
| 3-9 cleanup: test build removed, passkey deleted | PASS (done) | S3 G |

## 1-U and 1-R — Firefox desktop update 1.1.0 → 1.1.90 and restart (automated, 2026-12-16)

Run locally on Windows, Firefox 162.0.1 (release), headless, fresh throwaway profile, signature
checks on. Tool: `test/browser/update-test.mjs --via-file --old <1.1.0 XPI> --new <1.1.90 XPI>`,
run as a local variant for the RC1 parameters; the exact changes against the committed tool are
in [rc1-update-variant.diff](rc1-update-variant.diff) (not committed as a test). Result file:
[update-results-1.1.0-1.1.90-via-file.json](update-results-1.1.0-1.1.90-via-file.json).

| Package | SHA-256 |
|---|---|
| CTA 1.1.0, AMO listed (published, `docs/evidence/1.1.0/`) | `b74ab3a470de73b31cd941e1ed30b4ad595b207f7a8d0c7278d2e3b868c6f778` |
| CTA 1.1.90, AMO unlisted (RC1) | `152291420f8d0bc0a0aa4cdc551b8a7bb34a30c0596001904a481bc49f226e2e` |

Variant parameters: three synthetic accounts in a non-default order; auto-lock 10 minutes; idle
lock on, with the optional `idle` permission granted to the running 1.1.0 extension (the effect
of the permission prompt; the prompt itself is not exercised); encrypted baseline export on
1.1.0 before the update.

| Check | Result | Evidence |
|---|---|---|
| RC1-pre: start version exactly 1.1.0, signed; 3 accounts, order recorded; 10 min; idle lock + permission; baseline export | PASS | version `1.1.0`, signedState 2 |
| U-1 1.1.0 permanently installed, signed, active | PASS | |
| U-2 1.1.90 installed over it from the file (as about:addons → Install Add-on From File), signed | PASS | signedState 2 |
| U-3 same extension ID and moz-extension UUID | PASS | |
| U-4 storage unchanged by the update (vault, backup, settings byte-identical) | PASS | |
| U-5 wrong password refused, same master password unlocks; accounts, order, revision unchanged | PASS | |
| U-6 TOTP codes equal RFC 6238 reference codes | PASS | |
| U-9 settings page after the update: unlock form while locked, accounts in stored order after unlock | PASS | |
| RC1-lock effective lock policy after the update: 10 min, idle lock on, idle permission kept | PASS | session deadline 10 min; policy from the 1.1 settings (no `vault.security` yet), as specified in S2 |
| U-7 (1-R) restart: 1.1.90 active, vault locked, no key in `storage.session`, unlock works, data and settings intact | PASS | |
| U-S1 popup shortcut default kept (`Ctrl+Shift+2`) | PASS | |
| U-S2 real key event `Ctrl+Shift+2` (German and US layout) opens the popup and nothing else | PASS (visible rerun 2026-12-17, see below) | native key event through Firefox's OS key path (`sendNativeKeyEvent`), not a physical keyboard |
| U-S3 replaced shortcuts no longer open the popup | NOT_TESTED (not applicable) | 1.1.0 and 1.2 have the same default; nothing was replaced |
| RC1-import baseline export from 1.1.0 read by 1.1.90: preview with export password, all 3 shown as already present, replace restores the recorded order | PASS | rows `duplicate` ×3 |
| U-8 replace and previous-copy handling on the updated install | PASS | |
| U-signed signed update with signature checks on, U-1…U-7 PASS | PASS | |

**1-U: PASS. 1-R: PASS.** Headless run: 14 PASS, 2 NOT_TESTED, 0 FAIL. Visible rerun with the same
packages and tool (2026-12-17, [local-runs/update-results-visible.json](local-runs/update-results-visible.json)):
15 PASS, 1 NOT_TESTED (U-S3, not applicable), 0 FAIL.

Two harness corrections during the run, both in the local variant, none in the product: the
baseline import first ran before the restart and raised the vault revision that U-7 compares
(moved after the restart); the idle permission was first stored without notifying the running
extension (now granted through the running extension, as a prompt would).

Not covered automatically (owner, optional): the about:addons install dialog and the Firefox
permission prompt for `idle` as clicked UI.

## Remaining RC1 checks — sections 1, 2 and 4 (automated, 2026-12-16/17)

Local runs on Windows 11, Firefox 162.0.1, Chrome (stable), Edge 159.0.4402.55, throwaway
profiles, synthetic data. Result files and the local scripts (not committed as tests; run from
`test/browser/` or `test/chromium/`) are in [local-runs/](local-runs/). CI references: main CI
49740954592 on `f49b00f` (`src/` tree `ae6e65b8…`, identical to the RC1 source `4ca1fd7`) and
PR #134 CI 49919799515 (attempt 2, 15/15).

Packages:
- Firefox: the signed RC1 XPI `1.1.90` (`152291420f8d…6e2e`), installed permanently with
  signature checks on, unless a row says otherwise.
- Chrome and Edge: the reviewed unpacked RC1 package `dist/targets/chromium` of
  `C:\Workspace\_cta-1.2-rc1-a` (`chromium.zip` `0f6d9aff…dd26`; a rebuild from `main` is
  byte-identical, `diff -r` empty).
- N4 (`native-dialogs.mjs`) and the visible Firefox suite load `src/` of this worktree as a
  temporary add-on (same `src/` tree as the RC1 source); the signature path is covered by 1-U.

"Real" input below means: real Windows mouse input through `os-input.ps1` (acts only on the test
Firefox), or native key events through Firefox's OS key path (`sendNativeKeyEvent`). BiDi
`input.performActions` and CDP `Input.dispatch*` are browser-level synthetic input and are named
as such.

### Section 1 — Firefox desktop

| Item | Result | Evidence |
|---|---|---|
| 1-1 five tabs, 2FA-Einträge complete | PASS | `rc1-ui-checks-*.json` 1-1-tabs, 1-1-entries (signed 1.1.90); visible suite T-1 |
| 1-2 favorites and order | PASS | `rc1-ui-checks-*.json` 1-2: star only in 2FA-Einträge, favorite first in the popup without star or separator, arrows inside the group |
| 1-3 popup width 270–360 px | PASS | main CI `popup-width` (Windows, Ubuntu, macOS); visible suite B3-real-1 (real toolbar popup, 25 accounts, within 800×600) |
| 1-4 search and arrow keys (B, C) | PASS (BiDi key input in a visible window) | visible suite B8-4, B8-5, B8-6, B8-7; main CI on Windows, Ubuntu, macOS (headless). Arrow/Tab keys were BiDi input, not OS keys (see #46 below) |
| 1-5 screen reader (NVDA) | NOT_TESTED | NVDA is not installed on this machine; tracked separately under #46. Accessible names and roles are checked automatically (B8-6, T-1), which is not screen-reader evidence |
| 1-6 import and restore B-1 to B-9 | PASS | `rc1-ui-checks-visible.json` (signed 1.1.90) |
| 1-6 B-10 keyboard order | PASS | Tab order: Alle auswählen, the boxes, Ausgewählte hinzufügen, Abbrechen, the replace link |
| 1-6 B-10 Space toggles a box | NOT_TESTED | neither BiDi Space nor a native Space key event toggled the box in the harness. CTA has no key handler on these native checkboxes (only the tab list handles keys), so a harness limit is likely, not proven. Needs a real key press |
| 1-6 B-11 (Android layout) | NOT_TESTED | not part of the owner's section 3 report |
| 1-7 link list A-4, A-5, round trip | PASS | `rc1-signed-checks.json` 1-7-export, 1-7-roundtrip (3/3 accounts, codes = RFC 6238); `rc1-ui-checks-*.json` 1-7-A4, 1-7-A5 |
| 1-7B F2 part B, third-party apps | OPEN | fixture ready; no app verified (see below) |
| 1-8 backup reminder A-1 to A-10 | PASS | `rc1-ui-checks-*.json` A-1…A-10, A-5a…A-5e, C-4 |
| 1-9 real toolbar scan, setting on | PASS | `rc1-sdreal-firefox.json`: real click on the toolbar button and on the popup's scan icon (default method opens the screen region directly, no chooser), region selected, "Konto hinzufügen": scan tab closed, test card in front, account stored |
| 1-10 setting off | PASS | scan tab stays with "Gespeichert", account stored |
| 1-11 Escape during the selection, setting on and off | PASS | scan tab closed, test card in front, nothing stored (Escape as BiDi key) |
| 1-12 empty name | PASS | error, tab stays, nothing stored |
| 1-13 eight languages | PASS | `locale-layout-win32.json`: no finding beyond German; the German deltas against RC4 are tool artefacts (fixed 300 px viewport vs. the U2 width, scrollbar in options-360-security) |
| 1-14 Windows dialogs N1–N5 | PASS | `native-dialogs-windows.json` (visible Firefox, UI Automation) |
| 1-U, 1-R | PASS | above |
| Visible suite with real mouse (`--os-input`) | 123/125 PASS, 1 MANUAL (C4-8 = N1–N3 above), 1 NOT_TESTED, 0 FAIL | `firefox-suite-visible-os-input.json`: B3-real-1…7, B8-real, C6-1, C6-2 (native key, German and US layout) PASS. T-2: tab selection and focus movement PASS, focus ring NOT_TESTED (the test window was not the active window at that moment) |

### Section 2 — Chrome and Edge

| Item | Chrome | Edge | Evidence |
|---|---|---|---|
| 2-1 popup width, list, copy | PASS | PASS | main CI Chromium suite: B3-real-1, B3-real-3, B3-real-4 (CDP input) |
| 2-2 search and arrow keys | PASS | PASS | main CI B8-4, B8-6, B8-7 (CDP key input) |
| 2-3 five tabs, favorites | PASS | PASS | `rc1-chromium-{chrome,edge}.json` 2-3: tab order, one star set, favorite first in the real popup, no star in the popup |
| 2-4 encrypted export and link list into a fresh profile | PASS | PASS | 2-4: each into a new profile, 3/3 accounts identical, favorite kept (encrypted), codes = RFC 6238; main CI C4-1, C4-6, C5-1 |
| 2-5 real toolbar scan | NOT_TESTED | NOT_TESTED | the real-click tool works only for Firefox windows; Chrome and Edge show a new extension only in the extensions menu by default. The capture flow itself: main CI qr-screen SC-1…SC-4 PASS (test build with host permission) |
| 2-6 no biometric switch | PASS | PASS | 2-6: `#bioSetting` hidden, no visible `#bioEnabled` |
| 2-7 Edge popup rapid open/close | – | NOT_TESTED | needs real clicks; #115 keeps the automated counts (CI PR #134 attempt 1: one genuine FAIL in B8-7, see #115) |

Local Edge note: `Extensions.loadUnpacked` over the DevTools pipe did not answer within 90 s with
Edge 159 on this machine (twice); the script then loaded the package with `--load-extension` and
identified it by its manifest. Harness setup only; the package and all checks were the same.

### Section 4 — cross-platform

| Item | Result | Evidence |
|---|---|---|
| 4-1 biometric-only session: no administration | PASS | S24 3-4 (owner-reported); no biometrics on the desktop (2-6, Firefox desktop shows no switch) |
| 4-2 1.1.0 backup read by 1.2 | PASS | 1-U RC1-import (backup made by signed 1.1.0, read by signed 1.1.90) |
| 4-3 backup with favorite in 1.1.0 | PASS | `rc1-signed-checks.json` 4-3: signed 1.1.0 refuses it and writes nothing; without favorite it restores 3/3 |

### #46 keyboard — what the evidence is

| Platform | Evidence | Kind of input |
|---|---|---|
| Windows | visible suite B8-4/5/6/7, T-2 (movement) PASS | BiDi key input in a visible window |
| Windows | C6-2, U-S2: the popup shortcut | native OS key path |
| Linux | main CI ubuntu B8-4/5/6/7 PASS | BiDi key input, headless |
| Linux, real keys | NOT_TESTED | the local WSL Ubuntu has no Firefox and no input tool; installing them was not part of this task |
| Screen reader | NOT_TESTED | no NVDA here (separate track) |

### #135 (open)

C3-4 failed once on Windows Firefox in PR #134 CI (attempt 1, job 153855058529:
`granted true, saved false`); the rerun passed, and 40 local rounds (`c34-race*.json`) did not
reproduce it. Cause unknown; tracked as a release-relevant open finding, not as flaky.

Windows check on request (2026-12-17), signed `1.1.90`, Firefox 162.0.1, fresh throwaway
profile, visible, synthetic vault:

| Check | Result | Evidence |
|---|---|---|
| Real mouse click on "Leerlauf-Sperre", minutes 1, Settings closed and reopened: status "Gespeichert", `idle` granted, form and enforced values `idleLock: true`, `idleLockMinutes: 1` | PASS 4/4 | [c135-real-run2.json](local-runs/c135-real-run2.json) (3 rounds), [c135-real-run3.json](local-runs/c135-real-run3.json) (1 round); a round in a first run was not delivered (a Remote Desktop window was in the foreground, the click tool refused) |
| Firefox permission prompt for `idle` | not shown | the real click granted `idle` directly in every round; Firefox prompts only for optional permissions that carry a permission warning |
| Lock on genuine Windows idle, owner's local check 1 (profile `cta-rc1-upd`, signed `1.1.90`, empty unlocked vault) | inconclusive | after 2 untouched minutes the vault was still unlocked; Firefox idle state and Windows idle time were not recorded, so it is unknown whether Firefox reported `idle`. The idle-lock path has no account-count condition |
| **Release check: lock on genuine Windows idle**, owner's local repeat with passive logging (same profile, idle lock 1 min, timed auto-lock 10 min, permission and enforced values verified before the wait) | **PASS** | Windows idle rose steadily to 62 s; Firefox delivered `idle` to the extension at 61 s, `queryState(60)` was `idle` and the vault was locked at the next sample (63 s), far before the 10-min deadline; session storage empty afterwards. Unlock was detected between 22:07:05 and 22:07:32 UTC, the lock by 22:08:36 at the latest: at most 91 s after unlocking, at least 8 min 29 s before the earliest possible timed auto-lock. Owner confirmed on screen: the logging page showed `Fertig: PASS. Firefox bleibt offen.` and the popup asked for the master password again ([c135-local.json](local-runs/c135-local.json), [script](local-runs/scripts/c135-local-scratch.mjs)) |
| Lock on genuine Windows idle, earlier automated waits | NOT_TESTED | three passive waits (4, 8 and 10 min), no input from the test: Windows idle time never exceeded 16 s (`GetLastInputInfo`), `browser.idle.queryState(60)` was `active` throughout, so no idle lock was due. No other Windows session is available on this machine |
| Timed auto-lock 10 min (same passive run, idle lock 1 min) | PASS | locked at 607 s with Firefox still `active`: the timed lock, not the idle lock ([c135-passive.json](local-runs/c135-passive.json)) |

The original CI failure (`saved false`) did not recur; its cause is still unexplained.

### F2 part B (#105) — prepared, not run

Fixture: `test/fixtures/otpauth-links-f2-synthetic.txt` (3 accounts: SHA-1/6/30, SHA-256/8/30,
SHA-1/6/60 without issuer). Procedure: `docs/acceptance/F2-LINKLISTE-1.2.md`, part B. Candidates
for the owner's choice, none verified:

1. **Aegis Authenticator (Android)**, import "Plain text" (otpauth URIs). Covers the non-default
   parameters of entries 2 and 3; runs on the S24.
2. **Authenticator browser extension (authenticator.cc)**, import "otpauth URLs" in a throwaway
   browser profile; desktop alternative.

A compatibility entry is made only after a real import and a 3/3 code comparison with CTA at
the same time.

## Outcome (2026-12-20)

RC1 shipped as 1.2.0. All remaining checks and decisions of the handover below were completed or assigned; final results, artifact hashes and the real AMO update test: [../1.2.0/RELEASE-1.2.0.md](../1.2.0/RELEASE-1.2.0.md).

## Release handover (RC1, as of 2026-12-19)

Nothing is published or tagged, and no issue is closed. Each of these steps needs separate owner approval.

**Open findings:**

| Issue | Status | Release disposition |
|---|---|---|
| #135 | Lock on genuine Windows idle: PASS (owner's logged repeat, see above). The original C3-4 CI failure (`granted true, saved false`, job 153855058529) is unexplained. | open; a recurrence of failed saving or enforcement blocks publication |
| #138 | F1-1 failed once in CI (PR #137, run 50170640107, job 154719741701: in the auto theme with a light scheme, the appearance preview showed the theme colors instead of the custom colors; the options page and popup were correct). The rerun (job 155223760477) passed, 114/121 and 0 failed. The cause is unresolved and the failure is not classified as flaky. | open; **non-blocking** (owner, preview-only mismatch). Re-assess if the popup or the saved settings are affected |

**Remaining owner checks (usability judgment):**
- Overall impression;
- Appearance tab: spacing, and the dark-to-light transition (#138);
- 1-5 NVDA (optional);
- choice of the app for 1-7B.

**Remaining technical checks (can be run by the agent on request):**
- B-10 Space;
- 2-5 in Chrome and Edge;
- 2-7 in Edge;
- B-11 on Android;
- 1-7B once the app is chosen.

**Open issue decisions (owner):**
1. Milestone of #100 (and #84, #86, #93, #94).
2. #60, criterion A-U3 (arrows or drag and drop).
3. #61, desktop biometrics: a follow-up issue, or recorded as deferred.
4. #46: Linux and real-key evidence.
5. Closing criterion of #105.
6. #130 to the backlog.
