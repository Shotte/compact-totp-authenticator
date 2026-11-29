# CTA 1.0.0 release-readiness assessment

Status: read-only assessment, 2026-11-23. **Not a release authorization.** A green CI does not
authorize a release. Signing and the listed AMO submission each need the operator's explicit
approval (RELEASE.md §4, SIGNING.md §8).

**Verdict (updated 2026-11-29): 1.0.0 released on AMO (listed), signed XPI verified. Tag and
GitHub release: approved, created after this record (tag `v1.0.0` on `4de603d`).** Details, hashes and the owner's remaining actions:
[RC-1.0.0.md](RC-1.0.0.md). Sections 1–9 are the original assessment from 2026-11-23.

## 0. Status update after the approvals

| Gate | State | Evidence |
|---|---|---|
| PRs #39–#45, #47 | **merged** | `main` = `29c18df`, CI run 45678207682 8/8 green |
| #6 toolbar placement and shortcut | **closed (completed)** | operator acceptance on Windows (Ctrl+Shift+2, text field, no conflict, Alt+Shift+A inactive, survives the signed update, custom Ctrl+Shift+9 kept) plus U-S1–U-S3; comment on #6. macOS and Linux keyboards are not tested |
| Milestone 1.0.0 | 5 closed, 0 open | #2, #3, #6, #21, #25 |
| Android | **decided and merged: desktop only** (PR #43, no `gecko_android`) | PR #43 |
| Signed 0.9.6 test build | **signed (unlisted) and accepted on Windows**, 2026-11-24, Firefox 160.0.1. Source `d297a47`, SHA-256 `c7000043e886da55e43f347f0a4af3bd724ae8908fb80cba1d223b6d6e8cd48f`, `verify:signed` 6/6 | automated: [signed-update-0.9.6](signed-update-0.9.6/README.md) (update 11 PASS + 1 NOT_TESTED by design, 12/12 with a custom shortcut; suite de/en 110 PASS, 0 FAIL each). Operator: [ABNAHME-0.9.6.md](ABNAHME-0.9.6.md), all executed checks PASS; screenshots reviewed in chat, not committed |
| Debian 13, ESR 153 and ESR 140, by hand | **done with 0.9.6** (operator): ESR 153.7.0 L-1–L-28 PASS, ESR 140.17.0 E-1–E-16 PASS; real keyboard, Ctrl+Shift+2, Tab navigation, clipboard. A temporary focus anomaly under ESR 140 did not reproduce after reopening the popup. Not repeated with the 1.0.0 source; automated ESR 140 checks for 1.0.0 passed | [ABNAHME-LINUX-ESR.md](ABNAHME-LINUX-ESR.md) |
| AMO material | **final, for approval**: screenshots from the 1.0.0 source, privacy text, permission reasons, reviewer notes, platforms, release notes | [AMO-LISTING.md](../../AMO-LISTING.md), CHANGELOG |
| 1.0.0 release candidate | **prepared**: version 1.0.0, development notice removed, signing source `SHA256SUMS` `720557c2…` from `ea9f976`, re-prepared identically from `main` `4de603d` | [RC-1.0.0.md](RC-1.0.0.md) |
| **1.0.0 signed listed, approved by Mozilla** | signed by the owner from `4de603d`. Mozilla approved it for public distribution (owner report, 2026-11-29). `b6d63835a4834f55a37a-1.0.0.xpi`, SHA-256 `9e966e681bb0b5df58a4c901de89d1b5343da44a3d5dba72fef08443a21f5178`, `verify:signed` 6/6. GitHub release (tag `v1.0.0` on `4de603d`) approved, separate from the AMO publication | [RC-1.0.0.md](RC-1.0.0.md) §9 |
| **Icons (mandatory for 1.0.0)** | **done and visually accepted** (PR #47): shield with theme variants, gear. The release candidate lightens the light-theme glyph to `#7a7a85` because Firefox 161 uses it in the dark extensions menu | [icons-1.0.0](icons-1.0.0/README.md) |
| Arrow-key navigation in the popup | enhancement for a later version, **not a 1.0.0 blocker**, not in the 1.0.0 milestone | #46 (operator suggestion from the 0.9.6 acceptance) |

Still not tested by hand: screen-reader speech, real key events on macOS. The Linux and ESR 140
manual acceptance was done with 0.9.6, not with the 1.0.0 source. §3 below is the original
assessment from 2026-11-23 and predates it.

Remaining owner actions: [RC-1.0.0.md](RC-1.0.0.md) §8.

## 1. Release blockers and open issues

| Issue | Milestone | Status | Assessment |
|---|---|---|---|
| #2 popup appearance | 1.0.0 | closed (operator acceptance 0.9.3) | done |
| #3 keyboard-only popup | 1.0.0 | closed (operator acceptance 0.9.3) | done |
| #19 signed update test | – | closed | done; repeated for 0.9.3 → 0.9.4 and 0.9.4 → 0.9.5 |
| #21 options tabs | 1.0.0 | closed | done |
| #25 replace/restore from an encrypted backup | 1.0.0 | **closed 2026-11-23** (operator acceptance of signed 0.9.5) | done; one unreproduced observation documented (PR #40), not a confirmed defect |
| **#6 toolbar placement and shortcut** | 1.0.0 | **open, `release-blocker`** | see below |
| #31 C4-6 intermittent seeding conflict on Windows CI | – | open, not a blocker | test-harness flake, not reproduced since the harness change; classified in the issue |
| #17, #22, #24 | post-1.0 | open | out of scope for 1.0.0 |

**#6 in detail.**
- Placement in the navbar: satisfied (operator screenshots, C6-1).
- The issue title still names Alt+Shift+A. Since 0.9.4 the default is **Ctrl+Shift+2** (F3-2,
  PR #34). The signed update tests verify it on Windows with real key events, and the custom
  shortcut survives the update.
- Missing: the operator's explicit confirmation, on the target setup, that Ctrl+Shift+2 opens
  the popup and that no other add-on or OS tool takes it (ABNAHME-0.9.4 part 1, or 0.9.5
  point 0.2).
- Closing it needs that statement plus an acceptance comment. The title or a comment should
  record the changed default.

Milestone 1.0.0: 4 closed, 1 open (#6).

## 2. Open pull requests (before any release build)

| PR | Content | State |
|---|---|---|
| #39 | 0.9.5 acceptance checklist and signed-update evidence (docs only) | ready, waiting for approval |
| #40 | 0.9.4 backup compatibility regression test, documentation of the unresolved observation | waiting for approval |
| #41 | UX polish after the 0.9.5 acceptance (verified message, neutral delete button, 30-day reminder) | waiting for approval; **changes the UI**, see §8 |

## 3. Outstanding MANUAL and NOT_TESTED checks

| Item | Status | Release relevance |
|---|---|---|
| Ctrl+Shift+2 on the operator's setup, conflicts with other add-ons and OS tools | MANUAL | **blocker (#6)** |
| Manual test on **Firefox ESR 140** (RELEASE.md §5) | not done by hand; CI runs ESR 140 and ESR latest headless on Linux | checklist item open: decide whether CI evidence suffices or do a short manual pass |
| Screen-reader speech (NVDA etc.) | MANUAL, never verified; roles, labels and names are checked in the DOM | known limitation, document in the listing or README |
| B3-real-4 real popup click-to-copy | MANUAL in the default suite; available with `--os-input` on Windows | low; operator acceptance 0.9.3 covered the popup |
| C4-8 native save dialog | MANUAL in the suite; covered by N1–N5 on Windows | accepted (#5, CTA-001) |
| T-2 focus ring of the options tabs | NOT_TESTED when the window is not active (local runs); selection and focus movement PASS | low |
| Real key events on macOS and Linux | NOT_TESTED (Windows only) | known limitation |
| Native file dialogs on macOS and Linux | not verified (RELEASE.md §5) | known limitation |
| Clicking a custom shortcut in about:addons | NOT_TESTED (API-level `commands.update` is tested) | low |
| 0.9.x unlisted → listed 1.0.0 transition | MANUAL_REVIEW, not needed (SIGNING.md §2: test builds stay in throwaway profiles) | none |
| Android | not tested, no support claimed (DEVELOPMENT.md) | **see §5: manifest inconsistency** |

## 4. Signed test-build evidence

| Build | Source | Evidence |
|---|---|---|
| 0.9.0 – 0.9.3 | see `docs/evidence/phase-d/signed-update*/` | signed update tests, operator acceptance 0.9.3 (#2, #3, #21) |
| 0.9.4 | `68407dd` | `signed-update-0.9.4/`: 12/12 + 12/12; acceptance of #25 F3-3 failed and led to V2 |
| 0.9.5 | `9637b12` (PRs #37, #38) | `signed-update-0.9.5/` (PR #39): `verify:signed` 6/6, 11 PASS + 1 NOT_TESTED by design, 12/12 with custom shortcut; operator acceptance of #25 on 2026-11-23 |

All signed XPIs stay unchanged; version numbers 0.9.0–0.9.5 are used and must not be reused.

## 5. Firefox compatibility

- `strict_min_version` 140.0 on desktop.
- CI on every PR: Firefox release on Windows, macOS and Linux, ESR latest and ESR 140 on
  Linux, all headless. Local runs use Firefox 160.0.1 on Windows with a visible window.
- Checks needing chrome-scope access (theme override, real zoom) report NOT_TESTED on ESR 140,
  never PASS.
- **Android inconsistency:** the manifest declares `gecko_android` with `strict_min_version`
  142.0, but Android is untested and DEVELOPMENT.md claims no support. AMO derives platform
  compatibility from the manifest, so a listed 1.0.0 would probably be offered on Android.
  **Decision needed:** remove `gecko_android` before 1.0.0, or test Android and state support.

## 6. Known limitations to state publicly

- macOS and Linux: native file dialogs and real key events are not verified; the headless
  suite passes there.
- Screen readers: semantics checked, speech not verified.
- Custom colours: error and success colours are guaranteed 3:1 against a custom background;
  4.5:1 applies to the built-in themes.
- A forgotten master password cannot be recovered; only a previous encrypted export helps
  (USER-GUIDE §5).
- No sync, no Chromium (post-1.0: #22, #24); no import of an encrypted export into a
  non-empty vault without replacing it (#17).

## 7. Security, privacy and source

- **Documentation.** SECURITY.md covers the threat model, crypto and KDF, session, storage,
  recovery, and replacement V2 (§13.4a, with an explicit security review). Permissions:
  `storage`, `alarms`, `activeTab`; optional `idle`. `data_collection_permissions: none`.
  No network access and no third-party runtime code.
- **Privacy declaration for AMO:** it must match "no data collection" (RELEASE.md §4b). The
  text still needs writing in the listing.
- **License:** MIT, `LICENSE` in the package, attribution to Rayquaza01 kept.
  `check:release` 26/26 on `main`.
- **Reproducibility:**
  - No build step: the package is `src/` at the release commit.
  - `release:source` copies it and records `SHA256SUMS`.
  - `verify:signed` proves byte identity of the signed XPI against that source.
  - The only dev dependency is `web-ext` 10.8.0, pinned with `package-lock.json`.
  - Reviewers can rebuild by checkout; no separate source upload is needed (unminified).

## 8. AMO submission requirements (listed)

- Listing texts de/en: draft in AMO-LISTING.md; needs a final review against the 1.0
  behaviour (V2 replacement, previous vault, Ctrl+Shift+2).
- Screenshots: **still to create** with synthetic data (AMO-LISTING.md lists four).
- Privacy policy / data declaration: see §7.
- Reviewer notes: present, need an update for the V2 replacement.
- Source link to the public repository. Category, support contact and homepage are AMO form
  fields for the operator.
- Package: 1.x without `update_url` and without the development notice; `check:release`
  enforces both.

## 9. Remaining steps before signing and publication (proposal)

1. Operator: confirm Ctrl+Shift+2 and the absence of conflicts on the target setup, then close
   #6 with an acceptance comment.
2. Decide on Android (`gecko_android`): remove it or test it (§5).
3. Review and merge #39, #40, #41.
4. Because #41 changes the UI after the last signed acceptance, **a signed 0.9.6 test build is
   recommended**:
   - signed update 0.9.5 → 0.9.6;
   - a short operator check of the three UX changes;
   - optionally the manual ESR 140 pass.
   A 1.0.0 cannot serve as a test build: listed versions are public, and version numbers
   cannot be reused.
5. 1.0.0 pull request:
   - version 1.0.0;
   - remove the development notice;
   - final listing texts, screenshots, privacy text and reviewer notes;
   - CI green, `check:release` OK.
6. `npm run release:source -- --version 1.0.0 --no-update-url`, verify `SHA256SUMS`.
7. Operator's **explicit release approval**, then the listed submission (`web-ext sign --channel
   listed` or the Developer Hub), done by the operator with private credentials.
8. After Mozilla's approval: tag `v1.0.0`, GitHub release with the signed XPI and checksums,
   and a check that the AMO listing and the update path work.
