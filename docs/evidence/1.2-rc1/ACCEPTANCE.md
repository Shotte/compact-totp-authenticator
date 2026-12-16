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
| U-S2, U-S3 real key events | NOT_TESTED | need a visible browser on Windows |
| RC1-import baseline export from 1.1.0 read by 1.1.90: preview with export password, all 3 shown as already present, replace restores the recorded order | PASS | rows `duplicate` ×3 |
| U-8 replace and previous-copy handling on the updated install | PASS | |
| U-signed signed update with signature checks on, U-1…U-7 PASS | PASS | |

**1-U: PASS. 1-R: PASS.** 14 PASS, 2 NOT_TESTED, 0 FAIL.

Two harness corrections during the run, both in the local variant, none in the product: the
baseline import first ran before the restart and raised the vault revision that U-7 compares
(moved after the restart); the idle permission was first stored without notifying the running
extension (now granted through the running extension, as a prompt would).

Not covered automatically (owner, optional): the about:addons install dialog and the Firefox
permission prompt for `idle` as clicked UI; U-S2/U-S3 with real key presses.
