# Artifact verification plan 1.2.0

Status: **plan for the owner's release decision.** Nothing has been signed, tagged or published.
Each step that signs, tags, publishes or submits needs its own explicit owner approval
(AGENTS.md, SIGNING.md). AMO credentials stay in the owner's own terminal: they never appear
in chat, logs or commands written by an agent.

## Accepted candidate

| Artifact | Identity |
|---|---|
| RC1 source | `4ca1fd7`, `src/` tree `ae6e65b8…` (identical on `main` up to `8aefbed`) |
| RC1 Firefox, signed unlisted | `C:\Workspace\_cta-1.2-rc1-a\dist\signing\1.1.90\signed\compact_totp_authenticator-1.1.90.xpi`, SHA-256 `152291420f8d0bc0a0aa4cdc551b8a7bb34a30c0596001904a481bc49f226e2e` |
| RC1 Firefox source | `C:\Workspace\_cta-1.2-rc1-a\dist\signing\1.1.90\source` |
| RC1 Chromium package | `C:\Workspace\_cta-1.2-rc1-a\dist\targets\chromium` (`chromium.zip` SHA-256 `0f6d9aff…`) |
| Acceptance | [evidence/1.2-rc1/ACCEPTANCE.md](evidence/1.2-rc1/ACCEPTANCE.md), [acceptance/RC-1.2.0-ABNAHME.md](acceptance/RC-1.2.0-ABNAHME.md) |

## Dry run on the release branch (2026-12-19, before merge)

On `release/1.2.0` (`main` `8aefbed` plus the version change, not yet committed at the time of the run):
- `release:source --version 1.2.0 --no-update-url --channel listed`: 56 files.
- `compare-release` against the RC1 Firefox source: **EQUIVALENT**. The 56 files are identical except the manifest version (1.1.90 → 1.2.0).
- `check-release` on the 1.2.0 source: 30/30 OK.
- `build-targets`, then `compare-release` against the RC1 Chromium package: **EQUIVALENT**. The 60 files are identical except the manifest version (1.1.0 → 1.2.0).

The dry run is repeated from merged `main` (steps 1–3). Only that run counts.

## Steps

1. **After the version PR is merged** (owner approval), in a clean checkout of `main` at the merge commit (`git status` clean):
   - `npm ci --ignore-scripts`, `npm test`, `npm run check:release`;
   - main CI green for the merge commit.
2. **Firefox source:** `npm run release:source -- --version 1.2.0 --no-update-url --channel listed`. It must report no uncommitted `src/` changes. Record `SHA256SUMS`.
3. **Equivalence:**
   - `node scripts/compare-release.mjs C:\Workspace\_cta-1.2-rc1-a\dist\signing\1.1.90\source dist\signing\1.2.0\source --version 1.2.0` gives EQUIVALENT.
   - `node scripts/build-targets.mjs`, then the same comparison against the RC1 Chromium directory gives EQUIVALENT.
   - Any other difference stops the release.
4. **Signing (owner, own terminal, separate approval).** Listed means public submission. Mozilla reviews it.
   `scripts/sign-candidate.ps1` signs only unlisted candidates. Listed signing is these commands. They work in Windows PowerShell 5.1 and in PowerShell 7. The secret is not echoed and lives only in this process.
   ```powershell
   cd C:\Workspace\_cta-release-1.2.0   # clean checkout of the merge commit
   try {
     $env:WEB_EXT_API_KEY = Read-Host "AMO JWT issuer"
     $s = Read-Host "AMO JWT secret" -AsSecureString
     $env:WEB_EXT_API_SECRET = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
     npx web-ext sign --channel listed --source-dir dist/signing/1.2.0/source --artifacts-dir dist/signing/1.2.0/signed
   } finally { Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue }
   ```
5. **Signed XPI:**
   - `node scripts/verify-signed.mjs dist\signing\1.2.0\signed\compact_totp_authenticator-1.2.0.xpi dist\signing\1.2.0` must PASS: every source file with the same hash, only AMO's signature files added, fixed ID, version 1.2.0, no `update_url`.
   - Record the XPI's SHA-256.
6. **Installed check:**
   - Install the signed 1.2.0 XPI in a throwaway Firefox profile: `signedState >= 2`.
   - Unlock a synthetic vault, codes equal RFC 6238.
   - Update test from the published 1.1.0 (`C:\Workspace\_cta-release-1.1.0\dist\signing\1.1.0\signed\compact_totp_authenticator-1.1.0.xpi`, SHA-256 `b74ab3a4…f778`) to the signed 1.2.0: run `test/browser/update-test.mjs` as in RC1 1-U. Accounts, order, lock settings and the extension ID must be kept.
7. **Chromium packages** (store submissions are separate decisions, #97, #98): `chromium.zip` from step 3 gets a SHA-256 recorded. Nothing is uploaded.
8. **Tag and GitHub release** (separate approval):
   - tag `v1.2.0` on the merge commit;
   - attach the verified signed XPI and `SHA256SUMS`;
   - use the release notes [RELEASE-NOTES-1.2.0.md](RELEASE-NOTES-1.2.0.md).
9. **After publication:**
   - The AMO listing shows 1.2.0.
   - The installed listed version updates from 1.1.0.
   - Record the AMO version ID, as for 1.1.0 (CHANGELOG, RELEASE-DECISION-1.2.0.md).

## Stop conditions

Any of these stops the release. It continues only after a new owner decision.

- `compare-release` is not EQUIVALENT.
- `verify-signed` fails.
- The installed `signedState` is below 2.
- The update test loses data or settings.
- The failed saving or enforcement of #135 recurs.
- A new release-blocking finding comes up in the remaining owner checks.
