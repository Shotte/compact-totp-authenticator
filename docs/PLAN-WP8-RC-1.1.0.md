# WP-8: release candidate CTA 1.1.0 (execution-ready procedure, 2026-12-05)

**Status: prepared, not started.** WP-8 starts only on the owner's approval. Nothing here signs or
publishes by itself.
- Signing (step 4) is a separate owner approval.
- Each store submission (step 9) is a separate owner approval.

Plan context: `PLAN-1.1-RELEASE.md` (A-2, A-3, WP-8, WP-9). Owner checks:
`acceptance/RC-1.1.0-ABNAHME.md`.

## 0. Preconditions

| # | Precondition | State 2026-12-05 |
|---|---|---|
| P-1 | #54, #55, #62, #63 and #64 merged; `main` CI green | #63 merged (`fe6c0e3`); #64 being merged in this step |
| P-2 | #59 (languages, docs, this plan) merged | MERGE READY report pending; owner approval needed |
| P-3 | Owner decisions D-1 to D-4 below | open |
| P-4 | AMO API credentials available to the owner only (SIGNING.md §3) | owner |

## 1. Owner decisions before WP-8

| ID | Decision | Recommendation | Why |
|---|---|---|---|
| D-1 | **Version number of the signed candidate** | `1.0.90` for RC1, `1.0.91` for RC2 and so on. Signed **unlisted** on the production ID; distributed to nobody | AMO signs each version number only once, forever. Signing "1.1.0" unlisted would burn the number for the listed release. Same pattern as 0.9.0/0.9.1 before 1.0.0. The number is above 1.0.0 (the update test works) and below 1.1.0 |
| D-2 | **Firefox for Android in the production package (A-3)** | Add `gecko_android: { strict_min_version: "142.0" }` to `src/manifest.json`. `check-release` then requires it instead of refusing it, and `lint` no longer accepts the desktop-only warning | AMO serves one XPI to desktop and Android. 142 is the minimum for `data_collection_permissions` on Android |
| D-3 | **When the source version becomes 1.1.0** | In the release PR after RC acceptance (step 7). The candidate is built from the unbumped source with `--version 1.0.90` | `release:source` refuses a version below `src/manifest.json`. The final package then differs from the accepted candidate **only** in the manifest version (checked in step 8) |
| D-4 | **Store order** | AMO listed (Firefox desktop and Android) first. Then Edge Add-ons. The Chrome Web Store is a separate owner decision (2026-12-04) | – |

## 2. Branch `rc/1.1.0` with the A-3 changes (Claude, after approval)

Only these changes, in one PR to `main`:
- `src/manifest.json`: `gecko_android.strict_min_version "142.0"` (D-2);
- `scripts/check-release.mjs`: "desktop only" becomes "Android: gecko_android with strict_min_version 142.0";
- `scripts/lint.mjs`: no accepted warning once `gecko_android` is present;
- tests: `test/build-targets.test.mjs` and the audit mutations, adjusted for the new rule. The `android` and `android-test` targets keep working;
- `docs/RELEASE.md` §5: the 1.1.0 checklist.

Gate: full CI including Android 160 and 162, then the owner's merge approval.

## 3. Build the candidate (Claude; no credentials, no network)

From the merged `main`, in a clean worktree:

```powershell
$Repo = "C:\Workspace\compact-totp-authenticator"
$Wt   = "C:\Workspace\_cta-rc"
git -C $Repo fetch origin
git -C $Repo worktree add --detach $Wt origin/main
Set-Location $Wt
git log -1 --oneline
npm ci --ignore-scripts
npm test
npm run release:source -- --version 1.0.90 --no-update-url
node scripts/check-release.mjs dist/signing/1.0.90/source
node scripts/build-targets.mjs chromium --zip
node scripts/check-release.mjs dist/targets/chromium --target chromium
$h1 = (Get-FileHash dist\targets\chromium.zip -Algorithm SHA256).Hash
node scripts/build-targets.mjs chromium --zip
$h2 = (Get-FileHash dist\targets\chromium.zip -Algorithm SHA256).Hash
"chromium.zip reproducible: $($h1 -eq $h2)  $h1"
Get-FileHash dist\signing\1.0.90\SHA256SUMS -Algorithm SHA256
```

Note: `release:source` prints a `--channel listed` command for builds without `update_url`.
**For the candidate, use the unlisted command from step 4, not the printed one.**

Record in `docs/evidence/1.1-rc/RC1.md`:
- the commit;
- the `SHA256SUMS` hash;
- the Chromium ZIP hash;
- the audit results.

## 4. Sign the candidate unlisted (owner, separate approval)

In a new PowerShell window that is closed afterwards:

```powershell
Set-Location C:\Workspace\_cta-rc
$env:WEB_EXT_API_KEY    = Read-Host "AMO JWT issuer"
$env:WEB_EXT_API_SECRET = Read-Host "AMO JWT secret" -MaskInput
npx web-ext sign --channel unlisted --source-dir dist/signing/1.0.90/source --artifacts-dir dist/signing/1.0.90/signed
Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET
```

## 5. Verify the signed candidate (Claude or owner)

```powershell
Set-Location C:\Workspace\_cta-rc
npm run verify:signed -- (Get-Item dist/signing/1.0.90/signed/*.xpi) dist/signing/1.0.90
Get-FileHash (Get-Item dist/signing/1.0.90/signed/*.xpi) -Algorithm SHA256
```

Expected: all checks OK, ID `{f587432b-b553-483e-b08d-4feac6378113}`, version 1.0.90, no
`update_url`.

## 6. Acceptance on the candidate (owner, WP-9)

`acceptance/RC-1.1.0-ABNAHME.md` with the signed `1.0.90` XPI and `dist/targets/chromium`:

| Section | Platform | What |
|---|---|---|
| A2 | S24 Ultra | G-13 settings retest |
| D | S24 Ultra | Language selection on Android |
| E | Firefox desktop | Update from the listed 1.0.0 to the signed candidate (install from file) |
| B, C | Firefox, Chrome, Edge | Screen-region QR capture and language selection |

On Android, install the signed XPI from file, as with the test builds (`acceptance/ANDROID-GERAETETEST.md`).

**A failure means:** fix it in a PR, then RC2 (`1.0.91`), from step 3.

## 7. Release PR (Claude, after WP-9 PASS)

- `src/manifest.json` version `1.1.0` (D-3);
- the date in `RELEASE-NOTES-1.1.0.md`;
- the roadmap status of R1.x;
- the `RELEASE.md` checklist ticked with evidence.

Gate: full CI, then the owner's merge approval.

## 8. Final packages (Claude) and the check against the candidate

```powershell
Set-Location C:\Workspace\_cta-rc
git -C . fetch origin
git -C . checkout --detach origin/main
git log -1 --oneline
npm ci --ignore-scripts
npm test
npm run release:source -- --version 1.1.0 --no-update-url
node scripts/check-release.mjs dist/signing/1.1.0/source
Compare-Object (Get-Content dist/signing/1.0.90/SHA256SUMS) (Get-Content dist/signing/1.1.0/SHA256SUMS)
node scripts/build-targets.mjs chromium --zip
node scripts/check-release.mjs dist/targets/chromium --target chromium
Get-FileHash dist\targets\chromium.zip -Algorithm SHA256
```

Expected from `Compare-Object`: **only** the two `manifest.json` lines differ (version). Any other
difference means stop: the release does not match the accepted candidate.

## 9. Publication (owner; each line its own approval)

| Store | Command / place |
|---|---|
| AMO listed (Firefox desktop and Android) | `npx web-ext sign --channel listed --source-dir dist/signing/1.1.0/source --artifacts-dir dist/signing/1.1.0/signed`, with the credentials as in step 4. This **submits for publication** |
| Edge Add-ons | Partner Center, upload `dist/targets/chromium.zip`, texts from `store/STORE-DESCRIPTIONS-1.1.md` |
| Chrome Web Store | Separate decision (D-4) |
| GitHub | Tag `v1.1.0` and release, with the signed XPI and the hashes |
