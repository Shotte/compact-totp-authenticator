# Artifact verification plan 1.2.0

Status: **executed on 2026-12-19/20; results in [evidence/1.2.0/RELEASE-1.2.0.md](evidence/1.2.0/RELEASE-1.2.0.md).**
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

The dry run is repeated from merged `main` (steps A1–A3). Only that run counts.

## Release authorization point

**The listed AMO submission of 1.2.0 is the public release.**
- Submitting it publishes the version once Mozilla approves it.
- AMO accepts each version number only once, so `1.2.0` is **reserved for this listed submission**. It is never signed unlisted, never used for a test build, and never submitted twice.
- If a problem shows up before the submission, the fix becomes a new candidate (e.g. `1.1.91`), not a second `1.2.0`.
- If a problem shows up after the submission, the next version is `1.2.1`.

## Steps

### A. Pre-submission checks (after the version PR is merged; no credentials, nothing sent)

1. **Clean checkout** of `main` at the merge commit (`git status` clean):
   - `npm ci --ignore-scripts`, `npm test`, `npm run check:release`;
   - main CI green for the merge commit.
2. **Firefox source:** `npm run release:source -- --version 1.2.0 --no-update-url --channel listed`.
   - It must report no uncommitted `src/` changes.
   - Record `SHA256SUMS` and its SHA-256.
3. **Equivalence:**
   - `node scripts/compare-release.mjs C:\Workspace\_cta-1.2-rc1-a\dist\signing\1.1.90\source dist\signing\1.2.0\source --version 1.2.0` gives EQUIVALENT.
   - `node scripts/build-targets.mjs`, then the same comparison against `C:\Workspace\_cta-1.2-rc1-a\dist\targets\chromium` gives EQUIVALENT.
   - `node scripts/check-release.mjs dist\signing\1.2.0\source` and `--target chromium` on `dist\targets\chromium` both OK.
4. **Texts ready:** release notes, [PRIVACY.md](PRIVACY.md) and [AMO-LISTING-1.2.0.md](AMO-LISTING-1.2.0.md) approved by the owner; `npm test` includes `test/amo-metadata.test.mjs` (the submitted metadata equals the approved text).
5. **Gate:** all remaining RC1 checks and owner decisions in [RELEASE-DECISION-1.2.0.md](RELEASE-DECISION-1.2.0.md) are closed. No stop condition is open.

### B. Listed submission = public release (owner, own terminal, separate approval)

Everything AMO shows with the version is supplied **before or with** the submission, never afterwards:

| What | How it is supplied |
|---|---|
| Privacy policy | Add-on-level field. Before submitting, in the Developer Hub: the add-on's privacy-policy field holds the current [PRIVACY.md](PRIVACY.md) (text or link, as for 1.1.0); save it. |
| Listing (summary, description, screenshots) | Unchanged from 1.1.0 ([AMO-LISTING.md](AMO-LISTING.md)). Check it in the Developer Hub before submitting. |
| Platforms: Firefox and Firefox for Android | `compatibility` in [amo-metadata-1.2.0.json](amo-metadata-1.2.0.json), sent with the submission. |
| Release notes (de, en-US) and reviewer notes | `release_notes` and `approval_notes` in the same file, sent with the submission. The test `test/amo-metadata.test.mjs` keeps the file equal to the approved text in [AMO-LISTING-1.2.0.md](AMO-LISTING-1.2.0.md). |

**Submit.** `scripts/sign-candidate.ps1` signs only unlisted candidates; the listed submission is these commands. `web-ext sign --amo-metadata` (web-ext 10.8.0) sends the file's `version` fields in the same request that creates the version. They work in Windows PowerShell 5.1 and in PowerShell 7. The secret is not echoed and lives only in this process.
```powershell
cd C:\Workspace\_cta-release-1.2.0   # clean checkout of the merge commit, after steps A1-A5
try {
  $env:WEB_EXT_API_KEY = Read-Host "AMO JWT issuer"
  $s = Read-Host "AMO JWT secret" -AsSecureString
  $env:WEB_EXT_API_SECRET = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
  npx web-ext sign --channel listed --amo-metadata docs/amo-metadata-1.2.0.json --source-dir dist/signing/1.2.0/source --artifacts-dir dist/signing/1.2.0/signed
} finally { Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue }
```
- If AMO refuses the request (for example a metadata field), no version is created. Fix the cause and run the command again.
- `web-ext` may stop waiting before Mozilla's review is done. That is not a failure; the version stays in review.
- **Check right after the submission,** on the version's Developer Hub page: both platforms, the release notes in de and en-US, the reviewer notes and the privacy policy are present. If something is missing, fill it in there at once, before the review finishes, and record the deviation.

### C. After AMO approval

6. **Download the AMO-signed XPI** of version 1.2.0 from the Developer Hub (or from the listing once it is public) into `dist\signing\1.2.0\signed\`.
7. **Verify it:**
   - `node scripts/verify-signed.mjs dist\signing\1.2.0\signed\<file>.xpi dist\signing\1.2.0` must PASS: every source file with the same hash, only AMO's signature files added, fixed ID, version 1.2.0, no `update_url`.
   - Record the XPI's SHA-256.
8. **Installed check:** install that XPI in a throwaway Firefox profile.
   - `signedState >= 2`.
   - Unlock a synthetic vault; codes equal RFC 6238.

### D. After publication

9. **Listed update test:**
   - Use a throwaway profile with the **listed 1.1.0 installed from AMO**, synthetic vault, 3 accounts, idle lock on.
   - Trigger "Check for updates" in `about:addons`.
   - It must update to 1.2.0 from AMO with accounts, order, lock settings and the extension ID kept, and unlock with the same password.
   - The RC1 file-based update test (1-U) stays the pre-submission evidence. This one proves the real listed channel.
10. **Listing:** shows 1.2.0 for desktop and Android. Record the AMO version ID (CHANGELOG, RELEASE-DECISION-1.2.0.md).

### E. Separate approvals after publication

11. **Tag and GitHub release:**
    - tag `v1.2.0` on the merge commit;
    - attach the verified AMO-signed XPI and `SHA256SUMS`;
    - text from RELEASE-NOTES-1.2.0.md.
12. **Chrome Web Store (#97) and Edge Add-ons (#98):** one submission each, with its own approval.
    - `chromium.zip` from step A3; record its SHA-256 before upload.

## Stop conditions

Any of these stops the release. It continues only after a new owner decision.

- `compare-release` is not EQUIVALENT.
- `verify-signed` fails.
- The installed `signedState` is below 2.
- The update test loses data or settings.
- The failed saving or enforcement of #135 recurs.
- A new release-blocking finding comes up in the remaining owner checks.
