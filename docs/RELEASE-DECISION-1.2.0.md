# CTA 1.2.0: release-gate audit and decision memo (2026-12-19)

**Status: historical. 1.2.0 was released on 2026-12-20; the outcome is in [evidence/1.2.0/RELEASE-1.2.0.md](evidence/1.2.0/RELEASE-1.2.0.md).** The text below is the pre-release decision memo, unchanged.

No issue is closed by this document, and no decision is recorded as taken unless the owner has
documented it. Each merge, signing, tag, publication and store submission needs its own explicit
owner approval (AGENTS.md).

Related documents:
- acceptance evidence: [evidence/1.2-rc1/ACCEPTANCE.md](evidence/1.2-rc1/ACCEPTANCE.md), including the "Release handover (RC1)" section;
- owner checklist: [acceptance/RC-1.2.0-ABNAHME.md](acceptance/RC-1.2.0-ABNAHME.md), "Ergebnis" table;
- build evidence: [evidence/1.2-rc1/BUILD.md](evidence/1.2-rc1/BUILD.md);
- artifact verification plan: [RELEASE-VERIFY-1.2.0.md](RELEASE-VERIFY-1.2.0.md);
- criteria: [PLAN-1.2-1.3.md](PLAN-1.2-1.3.md) §2.1 and §2.2.

## 1. Candidate identity

| Item | Value | How verified |
|---|---|---|
| RC1 source | `4ca1fd7`, `src/` tree `ae6e65b833f41cdad54f575c518f54b2e047e25a` | `git rev-parse 4ca1fd7:src` |
| `main` | `8aefbed` (merge of #139); `src/` tree identical to RC1 | `git rev-parse origin/main:src` |
| Firefox RC1 | AMO-unlisted signed `1.1.90`, SHA-256 `152291420f8d0bc0a0aa4cdc551b8a7bb34a30c0596001904a481bc49f226e2e`; `verify-signed` 6/6 | BUILD.md "Signed packages" |
| Chromium RC1 | `chromium.zip` SHA-256 `0f6d9aff…dd26` (unpacked package carries version 1.1.0) | ACCEPTANCE.md, BUILD.md |
| Android test | signed `1.1.0.8`, test ID, XPI SHA-256 `14dccfa8…895f` | BUILD.md |
| Rule for 1.2.0 | the final package may differ from RC1 only in the version number, checked with `scripts/compare-release.mjs` as for 1.1.0 | RELEASE-VERIFY-1.2.0.md step 3 |

## 2. Release-gate matrix

| Gate | Evidence | Status |
|---|---|---|
| Tests and CI on `main` | Main CI [50525421884](https://github.com/Shotte/compact-totp-authenticator/actions/runs/50525421884) on `8aefbed`: 13/13 success. Same `src/` tree as RC1 | PASS |
| `check:release` | RC1 signing source 30/30, Chromium 33/33 (BUILD.md "Checks"). Dry run on the 1.2.0 source 30/30 (RELEASE-VERIFY-1.2.0.md, before merge, uncommitted tree) | PASS (RC1); final run after merge OPEN |
| RC1 acceptance §1 Firefox desktop | ACCEPTANCE.md §1: 1-1 to 1-4, 1-6 B-1 to B-9 and B-10 order, 1-7, 1-8, 1-9 to 1-14 PASS. Open: B-10 Space (real key), B-11 (Android layout), 1-5 NVDA (optional), 1-7B | OPEN |
| RC1 acceptance §2 Chrome and Edge | 2-1 to 2-4, 2-6 PASS (`rc1-chromium-{chrome,edge}.json`). Open: 2-5 real toolbar scan (both), 2-7 Edge rapid open/close | OPEN (pending "Desktop frei") |
| RC1 acceptance §3 Android (S24) | 3-1 to 3-9 PASS, owner-reported 2026-12-16, signed 1.1.0.8 | PASS (manual evidence) |
| RC1 acceptance §4 cross-platform | 4-1, 4-2, 4-3 PASS | PASS |
| Update 1-U and restart 1-R | 1.1.0 (AMO listed) → signed 1.1.90 via file, signature checks on: headless 14 PASS, 2 NOT_TESTED; visible rerun 15 PASS, 1 NOT_TESTED (U-S3, not applicable), 0 FAIL ([update-results-1.1.0-1.1.90-via-file.json](evidence/1.2-rc1/update-results-1.1.0-1.1.90-via-file.json), [local-runs/update-results-visible.json](evidence/1.2-rc1/local-runs/update-results-visible.json)) | PASS |
| #135 lock on genuine Windows idle | Owner's logged repeat 2026-12-17: `idle` delivered at 61 s, vault locked by the 63 s sample, at least 8 min 29 s before the earliest timed lock ([local-runs/c135-local.json](evidence/1.2-rc1/local-runs/c135-local.json), PR [#137](https://github.com/Shotte/compact-totp-authenticator/pull/137)). Original C3-4 CI failure unexplained ([#135](https://github.com/Shotte/compact-totp-authenticator/issues/135)) | PASS (check); issue open |
| Native dialogs N1–N5 | 1-14 [local-runs/native-dialogs-windows.json](evidence/1.2-rc1/local-runs/native-dialogs-windows.json) (visible Firefox, UI Automation) | PASS |
| Package equivalence 1.2.0 vs RC1 | Dry run: Firefox source EQUIVALENT (56 files, only the manifest version), Chromium EQUIVALENT (60 files) (RELEASE-VERIFY-1.2.0.md). Only the run from merged `main` counts | OPEN (final run after merge) |
| Signing and verification | RC1: `verify-signed` 6/6, signer chain `root-ca-production-amo` (BUILD.md). 1.2.0: not signed | PASS (RC1); 1.2.0 OPEN (owner approval) |
| Permissions | storage, alarms, activeTab; optional `idle`. Against 1.1.0 the only addition is the **optional** host permission `https://compact-totp-auth.github.io/*` for biometric enrolment (approved S2 design, PR [#102](https://github.com/Shotte/compact-totp-authenticator/pull/102)); no required or host permission added (BUILD.md manifests; `git diff b961368 origin/main -- src/manifest.json`) | PASS (against the approved 1.2 design) |
| Licensing | `check-release` checks `LICENSE` (MIT, both notices) and pins the hashes of `vendor/zxing/LICENSE*`; `LICENSE`, `src/LICENSE` and `src/vendor/` unchanged since the 1.1.0 release commit `b961368` | PASS |
| Version PR, release notes, privacy, AMO texts | PR #142 (version-only); [RELEASE-NOTES-1.2.0.md](RELEASE-NOTES-1.2.0.md), [PRIVACY.md](PRIVACY.md) (checked against the source 2026-12-19), [AMO-LISTING-1.2.0.md](AMO-LISTING-1.2.0.md): drafts for owner approval (decisions 16, 17) | OPEN |
| Owner usability review | overall impression; Appearance spacing; #138 dark → light transition with Auto theme and custom colors (preview and popup separately) | OPEN |
| Android emulator CI (informational) | not a required check; intermittent failures tracked in [#128](https://github.com/Shotte/compact-totp-authenticator/issues/128); device acceptance §3 PASS | informational |
| Chrome Web Store, Edge Add-ons | separate decisions ([#97](https://github.com/Shotte/compact-totp-authenticator/issues/97), [#98](https://github.com/Shotte/compact-totp-authenticator/issues/98)); not part of the AMO release | not in scope |

## 3. Issue dispositions

Merged 1.2.0 work (merge commits on `main`): #101 `9c80168`, #102 `ee3e49a`, #103 `7b67d2b`,
#104 `8793d12`, #108 `881b238`, #109 `b3fcead`, #110 `ce8be21`, #111 `05ab281`, #113 `07a3b67`,
#114 `755b205`, #119 `a060ee2`, #120 `7ffcea0`, #121 `9bcdba8`, #122 `c66efe9`, #123 `3a267d8`,
#129 `4ca1fd7`; test and evidence PRs #116, #117, #124, #125, #127, #131–#134, #136, #137, #139.

All dispositions below are **proposals**. Closing needs the owner's approval.

| Issue | Delivered | Criteria met | Unmet or open | Remaining check or decision | Proposed disposition |
|---|---|---|---|---|---|
| [#17](https://github.com/Shotte/compact-totp-authenticator/issues/17) selective import | #123 | unit tests (`test/br1-import.test.mjs`), CI browser flow; RC1 B-1 to B-9, B-10 order; Chrome/Edge 2-4 | B-10 Space, B-11 | agent: B-10 Space (real key); owner: B-11 on the S24 | close after B-10 and B-11 PASS and approval |
| [#46](https://github.com/Shotte/compact-totp-authenticator/issues/46) arrow keys | #103 | browser checks in CI (Windows, Linux, macOS); Windows visible run with BiDi keys; shortcut with native OS keys | real OS arrow/Tab keys; Linux real keys; NVDA, TalkBack (A-U6) | decision 4 | keep open or narrow the criterion (owner) |
| [#60](https://github.com/Shotte/compact-totp-authenticator/issues/60) search, favorites, ordering, sizing | #104, #120, #121 | A-U1, A-U2 (1-2, 1-4, 2-2, 2-3, 3-6, 4-3); A-U4 automatic width 270–360 px (1-3, 2-1) per owner choice U2 (2026-12-14) | A-U3 drag and drop not implemented; adjustable height not implemented (follow-up #140); visual review | decision 2; owner visual review | close after decision 2 and visual review |
| [#61](https://github.com/Shotte/compact-totp-authenticator/issues/61) biometric unlock | #102, #108, #110, #113, #114 | S2 approved, S3 R-1 to R-9, S4 device D-1 to D-12, F, H PASS (§3); desktop/Chromium hide the option (2-6) | S1 desktop Windows Hello, deferred by owner | decision 3 | close after decision 3 and approval |
| [#105](https://github.com/Shotte/compact-totp-authenticator/issues/105) formats | #109, #122 | F0 approved; F1 import and F2 link-list export; append-only, no permission, no network; CTA round trip 1-7, 2-4 | F2 part B: no third-party app verified | decision 5; owner chooses the app; compatibility recorded only after a real import and 3/3 matching codes | close per decision 5 |
| [#106](https://github.com/Shotte/compact-totp-authenticator/issues/106) backup reminders | #111 | unit tests; desktop A-1 to A-10, A-5a to A-5e, C-4; Android B-1, B-2; 1-U | Android B-3 not recorded separately (the RC checklist 3-8 names B-1, B-2) | none, unless the owner wants B-3 | close after approval |
| [#100](https://github.com/Shotte/compact-totp-authenticator/issues/100) Android font size (milestone 1.1.1) | #101 | criteria 1–4 in CI; criterion 5 on the S24 (3-5, 3-6) | – | decision 1 | move to 1.2.0 and close after approval |
| [#115](https://github.com/Shotte/compact-totp-authenticator/issues/115) Edge popup pending (CI) | #116, #117, #124 | – | cause open; one genuine FAIL in PR #134 attempt 1; 20 green runs after a fix | agent: 2-7 Edge rapid open/close | keep open, non-blocking test reliability; move off 1.2.0 (owner) |
| [#126](https://github.com/Shotte/compact-totp-authenticator/issues/126) B7 `toHex` (CI) | #127 diagnostics | – | cause unknown; not reproduced in 40 Firefox jobs | none for release | keep open, non-blocking; move off 1.2.0 (owner) |
| [#128](https://github.com/Shotte/compact-totp-authenticator/issues/128) Android emulator job (CI) | – | device acceptance covers the paths manually | cause open (latest: #136 run 50112617141) | none for release (informational job) | keep open, non-blocking; move off 1.2.0 (owner) |
| [#135](https://github.com/Shotte/compact-totp-authenticator/issues/135) C3-4 idle lock not saved (CI, once) | evidence #136, #137 | genuine Windows idle lock PASS; 40 local rounds and 4 real-click rounds as intended | original `granted true, saved false` unexplained | owner go/no-go with #135 open | keep open (owner decision): a recurrence of failed saving or enforcement blocks publication |
| [#138](https://github.com/Shotte/compact-totp-authenticator/issues/138) F1-1 preview colors (CI, once) | evidence #139 | rerun job 155223760477 PASS; options page and popup correct in the failing run | cause unresolved; closing criteria not met | owner visual review: dark → light, preview and popup separately | keep open, **non-blocking** (owner disposition); reassess if the popup or saved settings are affected |
| [#140](https://github.com/Shotte/compact-totp-authenticator/issues/140) popup size preferences | draft PR [#141](https://github.com/Shotte/compact-totp-authenticator/pull/141) (prototype, not merged) | – | real-mouse drag test in Firefox, Chrome, Edge; owner usability review | owner: confirm not in 1.2.0 | follow-up release, off the 1.2.0 critical path |

Other open issues, unchanged by this release: #84, #86, #93, #94 (milestone 1.1.1, decision 1);
#130 (decision 6); #75, #31 (CI reliability, no milestone); #97, #98 (store submissions);
#22, #56 (milestone 1.1.0, not reviewed here); #24 (1.3.0).

## 4. Remaining checks before the decision

**Agent (technical), after the owner says "Desktop frei":** B-10 Space with a real key;
2-5 real toolbar scan in Chrome and Edge; 2-7 Edge rapid popup open and close.

**Owner, one S24 session (synthetic fixture only):**
- B-11, #17: largest font; import table check boxes and the replace link are usable.
- B-3, #106: popup with a due reminder stays compact, no notice.
- A-B11, #61: wrong fingerprint is refused; device PIN fallback; cancel leaves the vault locked.
  **An unlock without successful device verification blocks the release.**
- Optional F2 part B with Aegis (#105): compatible only after a real import with 3/3 matching codes.

Existing PASS results are carried forward and not repeated (RC1 ACCEPTANCE, S3-BIOMETRIE-ABNAHME).

**Owner (desktop):** visual review (overall impression, Appearance spacing, #138 transition);
optional 1-5 NVDA.

## 5. Decisions needed for release

**Applied by the owner on 2026-12-19 (decisions 1–6 and 10):**
- Closed with linked evidence: #22, #100, #56 (remaining Android coverage → #145).
- Milestone 1.2.1: #84, #86, #93, #94. Off milestone, still open: #115, #126, #128. #130: backlog.
- Follow-ups: #143 account drag-and-drop (from #60), #144 desktop biometrics (from #61),
  #145 Android device coverage (from #56), #146 Aegis/2FAS import (from #105).
- Still open with their remaining check: #17 (B-10, B-11), #60 (visual review), #61 (A-B11 on the
  S24), #106 (B-3), #46 (Linux and real-key evidence), #105 (third-party import), #135, #138.
- The desktop resize grip stays in #140 / draft PR #141, outside 1.2.0.

The original list follows for reference.

Issue decisions (carried over from the RC1 handover):
1. Milestone of #100, and of #84, #86, #93, #94 (1.1.1 or 1.2.0).
2. #60 criterion A-U3: do the arrows within favorite groups meet it, or does drag and drop move to a later milestone?
3. #61 desktop biometrics (S1, Windows Hello): a follow-up issue, or recorded as deferred in #61.
4. #46: add Linux and real-key evidence, or reduce the criterion to the evidence that exists.
5. #105 closing criterion: PASS of part B with one app, or 1.2.0 ships without a verified third-party app.
6. #130 to the backlog.

Release-level decisions:
7. Go or no-go for 1.2.0 with #135 open (stop condition: a recurrence of failed saving or enforcement).
8. Confirm #138 as non-blocking after the visual review.
9. Confirm #140 is not in 1.2.0.
10. Milestone of the CI-reliability issues #115, #126, #128 (proposal: off 1.2.0, open).
11. Merge of the 1.2.0 version PR #142: version-only; `src/` otherwise identical to RC1. Merging publishes nothing.
12. **Public release authorization: the listed AMO submission of 1.2.0** ([RELEASE-VERIFY-1.2.0.md](RELEASE-VERIFY-1.2.0.md) part B).
    - Before it: the pre-submission checks of part A.
    - `1.2.0` is reserved for this submission. It is never signed unlisted; a pre-submission fix becomes a new candidate.
13. After AMO approval: download the AMO-signed XPI, `verify-signed`, installed check (part C). After publication: the listed update test from AMO 1.1.0 (part D). No approval needed; any failure is a stop condition.
14. Tag `v1.2.0` and the GitHub release with the verified XPI (part E). Separate approval.
15. Chrome Web Store submission (#97) and Edge Add-ons submission (#98), each a separate approval.
16. Release-note wording ([RELEASE-NOTES-1.2.0.md](RELEASE-NOTES-1.2.0.md)):
    - Name the Google Authenticator export import, marked "tested with synthetic data only", or leave it unnamed.
    - Keep or remove the sentence that the six further languages are drafts. No native-speaker review is recorded.
17. Approve [PRIVACY.md](PRIVACY.md), updated for 1.2.0 and checked against the source on 2026-12-19, and [AMO-LISTING-1.2.0.md](AMO-LISTING-1.2.0.md). Both cover the optional Firefox host permission for biometric enrolment. Network statements are limited to CTA's own behaviour. The AMO version metadata (platforms, release and reviewer notes) is submitted with the version from [amo-metadata-1.2.0.json](amo-metadata-1.2.0.json).
