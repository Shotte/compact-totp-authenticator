# 1.2.1 candidate verification (`1.2.0.90`)

Status: **candidate verified on 2026-12-21; released as 1.2.1 ([../1.2.1/RELEASE-1.2.1.md](../1.2.1/RELEASE-1.2.1.md)).** Firefox 162.0.1 on Windows, throwaway profiles,
synthetic data only.

## Candidate

| Item | Value |
|---|---|
| Source | `main` merge commit `da14bd2d66130bed619a3d31d1621a9ff86a77f5` (PR #153), clean checkout `C:\Workspace\_cta-121-rc-a`; `npm test` 478/478 |
| Prepared source | `release:source --version 1.2.0.90 --no-update-url --channel unlisted` (#157): 56 files, lint 0/0/0, `check-release --unlisted-candidate` 30/30; the default audit refuses the four-part version (29/30) as intended. A second build gave a byte-identical `SHA256SUMS` (SHA-256 `ba8fe20b93086885ebc5243e4236e0822b8dc9efce57f515cdc3774bdcd8718c`) |
| Signed XPI | AMO unlisted, signed by the owner: `compact_totp_authenticator-1.2.0.90.xpi`, 348,588 bytes, SHA-256 `9838bdbc6037767c0c12e73e6defedb669f49c6726852f7a32143b118cdd3341` |
| `verify-signed` | 6/6: every prepared file byte-identical, only AMO signature files added, ID `{f587432b-b553-483e-b08d-4feac6378113}`, version 1.2.0.90, no `update_url`. Signer certificate CN is the extension ID, issued by the Mozilla AMO Production Signing Service |

## Signed update 1.2.0 → 1.2.0.90 (#86)

`test/browser/update-test.mjs --old <AMO-listed 1.2.0> --new <signed 1.2.0.90> --via-file`, headless,
signature checks on. Old file: the AMO-listed 1.2.0 (`c9269ea6…0421`). Results:
[update-results-1.2.0-1.2.0.90-via-file.json](update-results-1.2.0-1.2.0.90-via-file.json).

- U-1…U-8, U-S1: PASS. **U-9: PASS** (settings page right after the update: locked view with the unlock form, never the account table or the setup form; after unlocking 18 rows in the stored order). **U-signed: PASS.**
- U-S2, U-S3: NOT_TESTED (native key events need a visible browser).
- The initial-load fix (#154) is covered by E-UX-01-init / -load-error / -resume in CI. The historical symptom of #86 was not reproduced; its cause remains unknown.

## Revised strings in the candidate UI (#94)

[scripts/l10n94-check.mjs](scripts/l10n94-check.mjs) installs the signed candidate, applies each of
the 8 locales and reads the real UI. Results: [l10n94-candidate.json](l10n94-candidate.json).

| String | Result |
|---|---|
| `changePreviousText` (Security tab, previous vault state present) | PASS in all 8: matches the message, visible, not clipped, quoted labels equal the real controls |
| `vaultDamaged` (options page, destroyed vault) | PASS in all 8: shown exactly, visible, not clipped, labels equal the real controls |
| pt-BR `autoLock` | PASS: "Bloqueio automático após (minutos)" |

Screenshots (en, de) reviewed: [changePrevious-en.png](changePrevious-en.png), [changePrevious-de.png](changePrevious-de.png), [vaultDamaged-en.png](vaultDamaged-en.png), [vaultDamaged-de.png](vaultDamaged-de.png). The first run reported FAIL for en and pt-BR because of two check-script errors (en names the tab unquoted; the pt-BR step had reset the language); the corrected run passed. Limits: es, fr, it, nl, pl and pt-BR wording is AI-assisted; the check verifies rendering and labels, not translation quality.

## Password show/hide (#152)

Hands-on acceptance on `31c504b` (the #153 head before its last `main` merge; the merged `src/` changes of #153 are the same):
- Firefox 162, Chrome and Edge 159: keyboard and visual checks PASS (Edge in a gated run with 0 focus pauses).
- S24 touch at the largest font size on the signed Android test build 1.2.0.9: setup and password change PASS.
- NVDA: not tested.
Evidence on PR #153.

## Closed with this candidate

#86 and #94 (owner approval, 2026-12-21). Remaining localization findings: #158 (backlog).
