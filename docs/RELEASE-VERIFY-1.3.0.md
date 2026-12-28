# Artifact verification plan 1.3.0

Status: **parts A to D and step 13 done on 2026-12-28; step 14 submitted, both stores in review.** Results: [RELEASE-1.3.0.md](evidence/1.3.0/RELEASE-1.3.0.md). Each step that signs, tags, publishes or submits needs its own explicit owner
approval (AGENTS.md, SIGNING.md). AMO credentials stay in the owner's own terminal: they never appear in chat, logs or
commands written by an agent.

## Accepted candidate

| Artifact | Identity |
|---|---|
| Candidate source | `7afce6f244ad3b4757b02d974535992f86e6e568`; `src/` unchanged on `main` up to `cacfc52` (#182, #184) |
| Candidate Firefox, signed unlisted | `C:\Workspace\_cta-130-rc-a\dist\signing\1.2.2.92\signed\compact_totp_authenticator-1.2.2.92.xpi`, SHA-256 `392d0d1e4d59ecb5e3ec177322284695e472880c03b07aaaecddee0653d940d4` |
| Candidate Firefox source | `C:\Workspace\_cta-130-rc-a\dist\signing\1.2.2.92\source` (`SHA256SUMS` SHA-256 `b1b83e9417b379e8525f7a7c67cc61ff918776640b556676b2bc7907c48a81e6`) |
| Candidate Chromium package | `C:\Workspace\_cta-130-rc-a\dist\targets\chromium` (`chromium.zip` SHA-256 `b1da05f086fc35438bb7a6c4de623d4407397ea89bd951031c4fcc4e3b9361c1`) |
| Verification | [RELEASE-CHECKLIST-1.3.0.md](RELEASE-CHECKLIST-1.3.0.md), including the checks that are still `not_tested` |

## Dry run on the release branch

On `release/1.3.0`, 2026-12-28, before the merge (`main` `cacfc52` plus the version commit; `src/` differs only in the manifest version):
- `release:source --version 1.3.0 --no-update-url --channel listed`: 64 files, lint 0/0/0, `check-release` 30/30. `SHA256SUMS` SHA-256 `32ea926a526dc6a14e71f676eb3f3cf2bbd60d62b8a1934a5abc696051ccfc9c`.
- `compare-release` against the candidate Firefox source: **EQUIVALENT**, 64 files identical except the manifest version (1.2.2.92 → 1.3.0).
- `build-targets.mjs chromium --zip` and `compare-release` against the candidate Chromium package: **EQUIVALENT**, 68 files identical except the manifest version (1.2.2 → 1.3.0); `check-release --target chromium` 33/33. `chromium.zip` SHA-256 `3b8ff069587dcdd19549999f27b06d0d1d6701ed53e01641f99b58b905d75c27`.
- `npm test` 580/580.

The dry run is repeated from merged `main` (steps A1 to A3). Only that run counts.

## Release authorization point

**The listed AMO submission of 1.3.0 is the public release.** `1.3.0` is reserved for that submission: never signed
unlisted, never used for a test build, never submitted twice. A problem before the submission becomes a new candidate
(`1.2.2.93`); after it, the next version is `1.3.1`.

## Steps

### A. Pre-submission checks (after the version PR is merged; no credentials, nothing sent)

1. **Clean checkout** of `main` at the merge commit in `C:\Workspace\_cta-release-1.3.0`: `npm ci --ignore-scripts`, `npm test`, `npm run check:release`; main CI green for the merge commit.
2. **Firefox source:** `npm run release:source -- --version 1.3.0 --no-update-url --channel listed`. It must report no uncommitted `src/` changes. Record `SHA256SUMS` and its SHA-256.
3. **Equivalence:**
   - `node scripts/compare-release.mjs C:\Workspace\_cta-130-rc-a\dist\signing\1.2.2.92\source dist\signing\1.3.0\source --version 1.3.0` gives EQUIVALENT.
   - `node scripts/build-targets.mjs chromium --zip`, then `node scripts/compare-release.mjs C:\Workspace\_cta-130-rc-a\dist\targets\chromium dist\targets\chromium --version 1.3.0` gives EQUIVALENT.
   - Record the SHA-256 of `dist\targets\chromium.zip` for step E.
   - `node scripts/check-release.mjs dist\signing\1.3.0\source` and `--target chromium` on `dist\targets\chromium` both OK.
4. **Texts ready:** release notes, reviewer notes, [AMO-LISTING-1.3.0.md](AMO-LISTING-1.3.0.md) and [PRIVACY.md](PRIVACY.md) approved by the owner; `test/amo-metadata.test.mjs` keeps [amo-metadata-1.3.0.json](amo-metadata-1.3.0.json) equal to the text.
5. **Privacy policy in the Developer Hub (owner):** AMO shows none today. Enter the text of [PRIVACY.md](PRIVACY.md) before the submission; it names the versions it applies to.
6. **Gate:** no stop condition is open.

### B. Listed submission = public release (owner, own terminal, separate approval)

Platforms, release notes in eight languages and reviewer notes go with the submission through `--amo-metadata`.

```powershell
cd C:\Workspace\_cta-release-1.3.0   # clean checkout of the merge commit, after steps A1-A6
try {
  $env:WEB_EXT_API_KEY = Read-Host "AMO JWT issuer"
  $s = Read-Host "AMO JWT secret" -AsSecureString
  $env:WEB_EXT_API_SECRET = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
  npx web-ext sign --channel listed --amo-metadata docs/amo-metadata-1.3.0.json --source-dir dist/signing/1.3.0/source --artifacts-dir dist/signing/1.3.0/signed
} finally { Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue }
```
- **Never repeat the command on the strength of its output alone.** After a timeout, a lost connection, an error message or any
  other unclear outcome, first open the add-on's version list in the AMO Developer Hub ("Manage Status & Versions") and look for 1.3.0,
  in any state (awaiting review, approved, disabled).
  - **1.3.0 is there:** the submission arrived. Do not run the command again; go on with the check below and part C.
  - **1.3.0 is not there:** reload the page after a few minutes and look again. Only when it is confirmed that no version was created, fix the
    cause and run the command again.
  - **Not clear, or the Developer Hub cannot be reached:** wait; do not retry.
- `web-ext` may stop waiting before Mozilla's review is done. That is not a failure, and the version exists.
- **Right after the submission,** on the version's Developer Hub page: both platforms, release notes in eight languages, reviewer notes, privacy policy. Record any deviation.

### C. After AMO approval

7. Download the AMO-signed 1.3.0 XPI into `dist\signing\1.3.0\signed\`.
8. `node scripts/verify-signed.mjs dist\signing\1.3.0\signed\<file>.xpi dist\signing\1.3.0` must PASS; record the SHA-256.
9. Install it in a throwaway Firefox profile: `signedState >= 2`; a synthetic vault unlocks and codes equal RFC 6238.
10. **Listing (owner), as soon as 1.3.0 is public:** summary and description in eight languages and the images with captions, from [AMO-LISTING-1.3.0.md](AMO-LISTING-1.3.0.md), [AMO-LISTING-1.3.0-TRANSLATIONS.md](AMO-LISTING-1.3.0-TRANSLATIONS.md) and [SCREENSHOTS-1.3.0.md](SCREENSHOTS-1.3.0.md). Until then the listing still says "no external network access"; keep that gap short.

### D. After publication

11. **Listed update test** from the listed 1.2.2 (throwaway profile, synthetic vault, 3 accounts): "Check for updates" in `about:addons` must update to 1.3.0 without a permission question, with accounts, order, password, lock settings and the extension ID kept.
12. **Listing** shows 1.3.0 for desktop and Android; record the AMO version ID.

### E. Separate approvals after publication

13. Tag `v1.3.0` on the merge commit and a GitHub release with the verified AMO-signed XPI, the Chromium ZIP recorded in step A3 and `SHA256SUMS`.
14. Chrome Web Store and Edge Add-ons: one submission each, with its own approval, the texts of [STORE-DESCRIPTIONS-1.3.md](store/STORE-DESCRIPTIONS-1.3.md) (Edge: [EDGE-DESCRIPTIONS-1.3.md](store/EDGE-DESCRIPTIONS-1.3.md)) and the ZIP of step A3, its SHA-256 checked again before upload.

## Stop conditions

- `compare-release` is not EQUIVALENT.
- `verify-signed` fails, or the installed `signedState` is below 2.
- The update test loses data or settings, or the update asks for a permission.
- The outcome of the submission is unclear: no retry before the Developer Hub shows that no version 1.3.0 exists.
- A new release-blocking finding comes up.
