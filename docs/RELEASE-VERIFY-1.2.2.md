# Artifact verification plan 1.2.2

Status: **parts A–D executed on 2026-12-23; results in [evidence/1.2.2/RELEASE-1.2.2.md](evidence/1.2.2/RELEASE-1.2.2.md).**
Part E: tag and GitHub release done (2026-12-23), Edge (2026-12-23) and Chrome (2026-12-24) public with 1.2.2. Each step that signs, tags, publishes or submits needs its
own explicit owner approval (AGENTS.md, SIGNING.md). AMO credentials stay in the owner's own
terminal: they never appear in chat, logs or commands written by an agent.

## Accepted candidate

| Artifact | Identity |
|---|---|
| Candidate source | `main` merge commit `c35e4a1e4b59d8c6c2ee7221e910fba23c5c8c9b` (#165), `src/` tree `b711637a…` |
| Candidate Firefox, signed unlisted | `C:\Workspace\_cta-122-rc-a\dist\signing\1.2.1.90\signed\compact_totp_authenticator-1.2.1.90.xpi`, 357,313 bytes, SHA-256 `1413b9b4d625463c7d5c1c9cb9f55e8ea9ceca8b5efca6d20de7d3947d3d59a5`; `verify-signed` 6/6 |
| Candidate Firefox source | `C:\Workspace\_cta-122-rc-a\dist\signing\1.2.1.90\source` (`SHA256SUMS` SHA-256 `fe8757e4…d4f3`) |
| Candidate Chromium package | `C:\Workspace\_cta-122-rc-a\dist\targets\chromium` (`chromium.zip` SHA-256 `0a423146b54d0808b509d3c2df8e17c9123d2ea5650b940c665be7077e283795`) |
| Verification | [RELEASE-CHECKLIST-1.2.2.md](RELEASE-CHECKLIST-1.2.2.md), including the checks that are still `not_tested` |

## Dry run on the release branch (2026-12-23, before merge)

On `release/1.2.2` at `d0b4f6d` (`main` `a41ddf2` plus the version commit; `src/` differs only in the manifest version):
- `release:source --version 1.2.2 --no-update-url --channel listed`: 57 files, lint 0/0/0, `check-release` 30/30.
- `compare-release` against the candidate Firefox source: **EQUIVALENT**, 57 files identical except the manifest version (1.2.1.90 → 1.2.2).
- `node scripts/build-targets.mjs chromium --zip`, then `compare-release` against the candidate Chromium package: **EQUIVALENT**, 61 files identical except the manifest version (1.2.1 → 1.2.2); `check-release --target chromium` 33/33. `dist\targets\chromium.zip` SHA-256 `3f5012327076c8163425f9d838790b6e62f544ee4e7cd2d5af977e768d1b8f01` (same hash on a second build). Step A3 must reproduce it from merged `main`.
- `npm test` 494/494.

The dry run is repeated from merged `main` (steps A1–A3). Only that run counts.

## Release authorization point

**The listed AMO submission of 1.2.2 is the public release.** `1.2.2` is reserved for that
submission: never signed unlisted, never used for a test build, never submitted twice. A problem
before the submission becomes a new candidate (`1.2.1.91`); after it, the next version is `1.2.3`.

## Steps

### A. Pre-submission checks (after the version PR is merged; no credentials, nothing sent)

1. **Clean checkout** of `main` at the merge commit (`git status` clean): `npm ci --ignore-scripts`, `npm test`, `npm run check:release`; main CI green for the merge commit.
2. **Firefox source:** `npm run release:source -- --version 1.2.2 --no-update-url --channel listed`. It must report no uncommitted `src/` changes. Record `SHA256SUMS` and its SHA-256.
3. **Equivalence:**
   - `node scripts/compare-release.mjs C:\Workspace\_cta-122-rc-a\dist\signing\1.2.1.90\source dist\signing\1.2.2\source --version 1.2.2` gives EQUIVALENT.
   - `node scripts/build-targets.mjs chromium --zip`, then `node scripts/compare-release.mjs C:\Workspace\_cta-122-rc-a\dist\targets\chromium dist\targets\chromium --version 1.2.2` gives EQUIVALENT.
   - Record the ZIP for step E: path `C:\Workspace\_cta-release-1.2.2\dist\targets\chromium.zip` and its SHA-256 (the script prints it; expected `3f501232…8f01` from the dry run).
   - `node scripts/check-release.mjs dist\signing\1.2.2\source` and `--target chromium` on `dist\targets\chromium` both OK.
4. **Texts ready:** [RELEASE-NOTES-1.2.2.md](RELEASE-NOTES-1.2.2.md) and [AMO-LISTING-1.2.2.md](AMO-LISTING-1.2.2.md) approved by the owner; `test/amo-metadata.test.mjs` keeps [amo-metadata-1.2.2.json](amo-metadata-1.2.2.json) equal to the approved text. [PRIVACY.md](PRIVACY.md) is unchanged (no permission or network change; the two new display settings stay on the device).
5. **Gate:** no stop condition is open.

### B. Listed submission = public release (owner, own terminal, separate approval)

Privacy policy and listing stay as for 1.2.1 (check them in the Developer Hub before submitting). Platforms, release notes and reviewer notes go with the submission through `--amo-metadata`.

```powershell
cd C:\Workspace\_cta-release-1.2.2   # clean checkout of the merge commit, after steps A1-A5
try {
  $env:WEB_EXT_API_KEY = Read-Host "AMO JWT issuer"
  $s = Read-Host "AMO JWT secret" -AsSecureString
  $env:WEB_EXT_API_SECRET = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
  npx web-ext sign --channel listed --amo-metadata docs/amo-metadata-1.2.2.json --source-dir dist/signing/1.2.2/source --artifacts-dir dist/signing/1.2.2/signed
} finally { Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue }
```
- If AMO refuses the request, no version is created. Fix the cause and run the command again.
- `web-ext` may stop waiting before Mozilla's review is done. That is not a failure.
- **Right after the submission,** on the version's Developer Hub page: both platforms, release notes in de and en-US, reviewer notes, privacy policy. Record any deviation.

### C. After AMO approval

6. Download the AMO-signed 1.2.2 XPI into `dist\signing\1.2.2\signed\`.
7. `node scripts/verify-signed.mjs dist\signing\1.2.2\signed\<file>.xpi dist\signing\1.2.2` must PASS; record the SHA-256.
8. Install it in a throwaway Firefox profile: `signedState >= 2`; a synthetic vault unlocks and codes equal RFC 6238.

### D. After publication

9. **Listed update test** from the listed 1.2.1 (throwaway profile, synthetic vault, 3 accounts, idle lock on): "Check for updates" in `about:addons` must update to 1.2.2 with accounts, order, lock settings and the extension ID kept. The candidate's file-based update test (U-1…U-9, U-signed) stays the pre-submission evidence.
10. **Listing** shows 1.2.2 for desktop and Android; record the AMO version ID.

### E. Separate approvals after publication

11. Tag `v1.2.2` on the merge commit and a GitHub release with the verified AMO-signed XPI, the Chromium ZIP recorded in step A3 (labelled as an unpacked installation package) and `SHA256SUMS`.
12. Chrome Web Store and Edge Add-ons updates: one submission each, with its own approval; the ZIP recorded in step A3 (`C:\Workspace\_cta-release-1.2.2\dist\targets\chromium.zip`), its SHA-256 checked again before upload.

## Stop conditions

- `compare-release` is not EQUIVALENT.
- `verify-signed` fails, or the installed `signedState` is below 2.
- The update test loses data or settings.
- A new release-blocking finding comes up.
