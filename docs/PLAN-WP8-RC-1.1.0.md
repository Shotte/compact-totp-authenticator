# WP-8: release candidate CTA 1.1.0 (execution-ready procedure, 2026-12-05)

**Status: candidate RC1 (`1.0.90`) built and re-verified against `main` `200fc2c`; not signed.** Evidence:
[evidence/1.1-rc/RC1.md](evidence/1.1-rc/RC1.md). Nothing here signs or publishes by itself:
- Signing (step 4) is a separate owner approval.
- Each store submission (step 9) is a separate owner approval.

Plan context: `PLAN-1.1-RELEASE.md` (A-2, A-3, WP-8, WP-9). Owner checks:
`acceptance/RC-1.1.0-ABNAHME.md`.

## 0. Preconditions

| # | Precondition | State 2026-12-05 |
|---|---|---|
| P-1 | #54, #55, #62, #63 and #64 merged; `main` CI green | done (#63 `fe6c0e3`, #64 `e0c5b2f`) |
| P-2 | #59 (languages, docs, this plan) merged | done: `d1c2380`, `main` CI 13/13 green (run 47538682575) |
| P-3 | Owner decisions D-1 to D-4 | approved by the release coordinator, 2026-12-05 |
| P-4 | The A-3 PR (step 2) merged | done: #65 → `200fc2c`; `origin/main:src` = candidate tree `8a30e4d` |
| P-5 | AMO API credentials available to the owner only (SIGNING.md §3) | owner |
| P-6 | Signing script `scripts/sign-candidate.ps1` (PowerShell 5.1) on `main` | done: #66 `73e71e0`, `-WorkTree` default fix #67 `f426dff` |

## 0a. Release gate register (2026-12-06)

Only gates with evidence are marked done. "open" means not run; nothing here is assumed.

| Gate | What | State | Evidence / next step |
|---|---|---|---|
| G-CI | `main` CI green | done: `afcc07e` (#67 + #69) 13/13, run 47550904525; `f426dff` 13/13, run 47550897884 | GitHub Actions |
| G-SRC | Candidate source = `origin/main:src` (`8a30e4d`), 49 files = `SHA256SUMS` (`0e3e86cb…4af5`) | done | RC1.md §5; preflight before signing |
| G-UPLOAD | AMO received exactly the approved source | done: the upload ZIP `ef2f245c…2a4a` holds the 49 files byte-identical (`verify-signed` 5/6, the only miss is the absent signature) | RC1.md §7 |
| G-AMO | AMO review of 1.0.90 (version 6814026, unlisted) | done: approved (AMO email, automated screening passed). Do not resubmit | RC1.md §8 |
| G-SIGNED | Signed XPI: `verify-signed` 6/6, SHA-256 recorded | done: 6/6, `7b7f569d…6b61`, 300,947 bytes | RC1.md §8 |
| G-UPDATE | Signed update AMO 1.0.0 → 1.0.90: U-1…U-8 and U-signed | done: U-1…U-8 and U-signed PASS (Firefox 161.0.1, Windows); U-S3 NOT_TESTED (same shortcut) | RC1.md §8, `update-results-1.0.0-1.0.90-via-file.json` |
| G-B | Desktop QR screen-region capture in Firefox, Chrome and Edge (owner) | **open** | Checklist B, unsigned builds from `main` in throwaway profiles |
| G-C | Language selection by hand and automatic detection in Chrome and Edge (owner) | **open** | Checklist C |
| G-E | Desktop update by hand, 1.0.0 → 1.0.90 (owner) | **open**: signed XPI ready (RC1.md §8) | Checklist E |
| G-A2 | S24 Ultra G-13 settings retest (owner) | **open**: signed XPI ready (RC1.md §8) | Checklist A2 |
| G-D | Android language selection (owner) | **open**: signed XPI ready (RC1.md §8) | Checklist D |
| G-L10N | Native-speaker review of fr, es, it, pt-BR, nl and pl; store texts | **open** | TRANSLATION-REVIEW.md |
| G-CWS | Chrome Web Store account checks and site-highlighting disclosure | **open**: registration done; email, 2-Step Verification, trader status and publisher name not confirmed; disclosure wording approved 2026-12-06, store texts in PR #68 and UI hint in a separate PR, neither merged | PR #68 |
| G-DISC | Site-highlighting UI hint (PR #72) vs. the approved candidate | **decision open**: #72 changes `src/`, so it is not in 1.0.90. Recommended: release 1.1.0 without it and merge #72 after the 1.1.0 release build (1.1.1, first Chrome/Edge submission). The alternative is RC2 `1.0.91` with signing, verification and acceptance again. Never merge #72 before the release PR without RC2 | CHROMIUM-LISTING.md §5 (PR #68) |
| G-REL | Release PR, final 1.1.0 packages, `compare-release` | **open**: after WP-9 | PLAN §7–8 |

## 1. Owner decisions (approved 2026-12-05)

| ID | Decision | Why |
|---|---|---|
| D-1 | **Candidate version `1.0.90`** (RC2 `1.0.91` and so on), signed **unlisted** on the production ID, distributed to nobody | AMO signs each version number only once, forever. Signing "1.1.0" unlisted would burn the number for the listed release. The number is above 1.0.0 (the update test works) and below 1.1.0 |
| D-2 | **Firefox for Android in the production package**: `gecko_android: { strict_min_version: "142.0" }`, subject to the compatibility check below | AMO serves one XPI to desktop and Android. 142 is the minimum for `data_collection_permissions` on Android |
| D-3 | **`1.1.0` is reserved for the final approved release.** The source version becomes 1.1.0 in the release PR after RC acceptance (step 7) | `release:source --version 1.0.90` builds the candidate from the unbumped source; `compare-release` proves the final package differs only in the version (step 8) |
| D-4 | **Store order:** AMO listed (Firefox desktop and Android) first, Edge Add-ons second, Chrome Web Store separately | – |

**D-2 compatibility check (done, RC1.md §3):**
- Mozilla Extension Workshop ("Firefox built-in consent", 2026-12-02): built-in data consent works on desktop 140+ and Android 142+; set `strict_min_version` to 140 (`gecko`) and 142 (`gecko_android`).
- MDN BCD 8.1.4 (bundled with web-ext's linter): `data_collection_permissions` Android 142; `gecko_android` Android 113. Every API CTA calls is on Android at 120 or lower.
- `commands` (the popup shortcut) does not exist on Android. Firefox ignores the key; the shortcut stays desktop-only, as documented in PLAN-1.1-CROSS-PLATFORM.md.
- `web-ext lint` with `gecko_android`: 0 errors, 0 warnings. Without it, the linter warns `KEY_FIREFOX_ANDROID_UNSUPPORTED_BY_MIN_VERSION`, and lint now fails on that warning.
- AMO today lists 1.0.0 for the `firefox` application only. No user got 1.0.0 on Android from AMO, so 1.1.0 is a first install there, not an update.

## 2. A-3 PR, branch `rc/1.1.0` (merged: #65, `200fc2c`)

- `src/manifest.json`: `gecko_android.strict_min_version "142.0"` (D-2), the only change in `src/`.
- `scripts/check-release.mjs`: the old "desktop only" check is now "Android: gecko_android strict_min_version 142.0".
- `scripts/lint.mjs`: the desktop-only exception is gone; every warning fails.
- `scripts/release-source.mjs`: `--channel unlisted|listed` is required for builds without `update_url`. Before, it printed the **listed** command (public submission) for the unlisted candidate too. `release-source.json` records the channel and the `src/` tree hash.
- `test/browser/update-test.mjs --via-file`: the new signed package is installed from the file over the old one, as about:addons does. This is for builds without `update_url` (the AMO-listed 1.0.0 and the candidate). It was checked with real AMO signatures: 0.9.6 → 1.0.0, U-1…U-8 and U-signed PASS.
- `scripts/compare-release.mjs`: compares the candidate with the final package (step 8).
- `scripts/amo-versions.mjs`: read-only owner check that a version number is free on AMO (step 4).
- Tests: `test/static.test.mjs`, `test/release-scripts.test.mjs`, `test/compare-release.test.mjs`.

Gate: full CI including Android 160 and 162, then the owner's merge approval. The `src/` tree is
identical before and after a merge commit when `main` has not moved. Step 4 checks this with the
recorded tree hash.

## 3. Build the candidate (Claude; no credentials, no network) – done for RC1

From the A-3 commit, in a clean worktree. After the merge, the same `src/` tree from `origin/main`:

```powershell
$Repo = "C:\Workspace\compact-totp-authenticator"
$Wt   = "C:\Workspace\_cta-rc"
git -C $Repo fetch origin
git -C $Repo worktree add --detach $Wt origin/main
Set-Location $Wt
git log -1 --oneline
npm ci --ignore-scripts
npm test
node scripts/lint.mjs src
npm run release:source -- --version 1.0.90 --no-update-url --channel unlisted
Get-FileHash dist\signing\1.0.90\SHA256SUMS -Algorithm SHA256
node scripts/build-targets.mjs all --zip
node scripts/check-release.mjs dist/targets/chromium --target chromium
node scripts/compare-release.mjs dist/targets/firefox dist/signing/1.0.90/source --version 1.0.90
New-Item -ItemType Directory -Force dist\candidate | Out-Null
Copy-Item -Recurse -Force dist\targets\chromium dist\candidate\1.0.90-chromium
Copy-Item -Force dist\targets\chromium.zip dist\candidate\1.0.90-chromium.zip
Get-FileHash dist\candidate\1.0.90-chromium.zip -Algorithm SHA256
```

Reproducibility: run `release:source` and `build-targets all --zip` twice. The `SHA256SUMS` and
every ZIP hash must be equal (RC1: equal).

## 4. Sign the candidate unlisted (owner, separate approval)

`scripts/sign-candidate.ps1`, for Windows PowerShell 5.1 and PowerShell 7. It runs in a normal
PowerShell window, from the candidate worktree, with that worktree on a `main` that contains the
script.

| Mode | Does | Credentials | Sends to AMO |
|---|---|---|---|
| `Preflight` (default) | Recorded `SHA256SUMS` hash; all 49 files against it (none extra or missing); `release-source.json` (unlisted, no `update_url`); manifest version, ID, no `update_url`; `origin/main:src` = candidate tree; `check-release`; no `signed` directory yet; version above 1.0.0 and below the reserved 1.1.0 | none | nothing |
| `CheckAmo` | Preflight, then `amo-versions.mjs` (read-only GET) | asked for | one read request |
| `Sign` | Preflight, AMO check, the typed confirmation `SIGN 1.0.90 UNLISTED`, then `web-ext sign --channel unlisted` | asked for | the upload for unlisted signing |

Guarantees:
- `-Channel` accepts only `unlisted`, and there is no listed path.
- Credentials are read with `Read-Host -AsSecureString`: no echo, not in the command history, not in any file. They live only in this process's environment, and a `finally` block removes them, also on failure.
- Every failed or inconclusive check stops before the next step. `amo-versions` returns 0 when the version is free, 1 when it is used, and 2 when the check is inconclusive (network, HTTP 401/403, unexpected answer, empty list). Only 0 continues.
- Signing and verifying stay separate: step 5 is its own command.
- Control-flow test: `test/sign-candidate-flow.ps1` (8 cases, Windows PowerShell 5.1: 8/8; evidence/1.1-rc/RC1.md §5).

```powershell
Set-Location C:\Workspace\_cta-rc
git fetch origin
git checkout --detach origin/main
$S = "C:\Workspace\_cta-rc\scripts\sign-candidate.ps1"
$H = "0e3e86cba544def3538ad02b53c50912359a8b52ae50f08151177d7769ad4af5"   # SHA-256 of the SHA256SUMS file (RC1)
# a) local checks only:
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.90 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc -Mode Preflight
# b) read-only AMO check (asks for issuer and secret, shows nothing):
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.90 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc -Mode CheckAmo
# c) ONLY with the signing approval: unlisted signing (asks again and wants the typed confirmation):
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.90 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc -Mode Sign
```

`git checkout` in `_cta-rc` touches no files under `dist/` (ignored), so the candidate stays as it is.
**Never** sign with `--channel listed`: that is a public submission (step 9).

## 5a. RC1 status and a manually downloaded XPI (2026-12-05)

RC1 was uploaded to AMO as version **6814026**. web-ext then stopped with
`Approval: timeout exceeded`; that is a polling timeout, not a rejection. The Developer Hub shows:
- 1.0.90, Self / unlisted;
- validation: 0 errors, 0 warnings;
- **Awaiting Review**.

Evidence: evidence/1.1-rc/RC1.md §7.

- **Do not** run `sign-candidate.ps1 -Mode Sign` again for 1.0.90. AMO already holds the number, and the existing `signed` directory makes the preflight stop on purpose.
- `signed\compact_totp_authenticator-1.0.90.zip` is web-ext's **unsigned upload package** (49 entries, no `META-INF`). It is not a signed extension and must not be used as the candidate.

1. **Owner (browser):**
   - Open `https://addons.mozilla.org/en-US/developers/addon/compact-totp-authenticator/versions/6814026`.
   - When the status changes from "Awaiting Review" to approved or signed, download the file into the normal Downloads folder.
   - If AMO rejects it, change nothing and send the exact reason first.
2. **Claude or owner (Windows PowerShell 5.1; files are only read or copied, nothing is overwritten):**

```powershell
Set-Location C:\Workspace\_cta-rc
$dl = Get-ChildItem "$env:USERPROFILE\Downloads" -Filter "*1.0.90*.xpi" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $dl) { throw "no downloaded 1.0.90 XPI found" }
$rc = Join-Path "C:\Workspace\_cta-rc\dist\signing\1.0.90\signed" $dl.Name
if (Test-Path -LiteralPath $rc) { throw "$rc exists already: compare it instead of overwriting" }
Copy-Item -LiteralPath $dl.FullName -Destination $rc
(Get-FileHash -LiteralPath $rc -Algorithm SHA256).Hash
node scripts/verify-signed.mjs $rc dist/signing/1.0.90
$old = "C:\Workspace\compact-totp-authenticator\dist\signing\1.0.0\signed\b6d63835a4834f55a37a-1.0.0.xpi"
if ((Get-FileHash -LiteralPath $old -Algorithm SHA256).Hash -ne "9E966E681BB0B5DF58A4C901DE89D1B5343DA44A3D5DBA72FEF08443A21F5178") { throw "1.0.0 base is not the AMO file" }
$env:RESULTS_DIR = "C:\Workspace\compact-totp-authenticator\docs\evidence\1.1-rc"
try { node test/browser/update-test.mjs --via-file --old $old --new $rc } finally { Remove-Item Env:RESULTS_DIR -ErrorAction SilentlyContinue }
```

Expected:
- **`verify-signed` 6/6:** all 49 approved files are byte-identical (the manifest is compared as JSON, because signing drops its trailing newline); there are no other files besides the `META-INF` signature files, and those are present; ID `{f587432b-b553-483e-b08d-4feac6378113}`; version 1.0.90; no `update_url`.
- **Update test:** U-1 through U-8 PASS, and U-signed PASS. Firefox confirms the signature itself: `signedState` ≥ 2 for 1.0.0 and 1.0.90, with signature checks on. Evidence: `docs/evidence/1.1-rc/update-results-1.0.0-1.0.90-via-file.json`.
- The update test opens a visible Firefox with a throwaway profile for about 2 minutes, never your normal profile.

## 5. Verify the signed candidate (Claude or owner, no credentials)

```powershell
Set-Location C:\Workspace\_cta-rc
$rc  = (Get-Item dist\signing\1.0.90\signed\*.xpi).FullName
npm run verify:signed -- $rc dist/signing/1.0.90
Get-FileHash $rc -Algorithm SHA256
# Signed update 1.0.0 (AMO listed) -> 1.0.90, throwaway profile, synthetic vault, signature checks on:
$old = "C:\Workspace\compact-totp-authenticator\dist\signing\1.0.0\signed\b6d63835a4834f55a37a-1.0.0.xpi"
(Get-FileHash $old -Algorithm SHA256).Hash   # must be 9E966E68...5178 = the AMO file of 1.0.0
$env:RESULTS_DIR = "C:\Workspace\compact-totp-authenticator\docs\evidence\1.1-rc"
node test/browser/update-test.mjs --via-file --old $old --new $rc
Remove-Item Env:RESULTS_DIR
```

Expected:
- `verify:signed`: all checks OK, ID `{f587432b-b553-483e-b08d-4feac6378113}`, version 1.0.90, no `update_url`.
- Update test: U-1…U-8 PASS and **U-signed PASS**. This is the release-blocking signed update test (RELEASE.md §5). Evidence file: `update-results-1.0.0-1.0.90-via-file.json`.
- The update test opens a visible Firefox with a throwaway profile, about 2 minutes. U-S2 sends real key presses.

The vault stays compatible across the update: U-4 storage byte-identical, U-5 unlock and order, U-6 RFC 6238 codes, U-7 restart, U-8 backup restore. `main` CI also checks the code path from `v1.0.0` on every push: `update-test.mjs --old-ref v1.0.0` on ESR.

## 6. Acceptance on the candidate (owner, WP-9)

`acceptance/RC-1.1.0-ABNAHME.md` with the signed `1.0.90` XPI and `dist/candidate/1.0.90-chromium`:

| Section | Platform | What |
|---|---|---|
| A2 | S24 Ultra | G-13 settings retest |
| D | S24 Ultra | Language selection on Android |
| E | Firefox desktop, throwaway profile | Update from the listed 1.0.0 to the candidate (by hand, in addition to step 5) |
| B, C | Firefox, Chrome, Edge | Screen-region QR capture and language selection |

The production-ID candidate is never installed into your everyday Firefox profile, on desktop or
Android. Android: install it from file in the test Firefox app, where Android-Test 1.0.0.5 lives
(`acceptance/ANDROID-GERAETETEST.md`). 1.0.0.5 has another ID and stays as it is.

**A failure means:** fix it in a PR, then RC2 (`1.0.91`), from step 3.

## 7. Release PR (Claude, after WP-9 PASS)

- `src/manifest.json` version `1.1.0` (D-3), and nothing else in `src/`;
- the date in `RELEASE-NOTES-1.1.0.md`;
- README: "Android is not supported" becomes the 1.1 platform list;
- the AMO listing texts for 1.1, which today say "Firefox for Android is not supported";
- the roadmap status of R1.x;
- the `RELEASE.md` checklist ticked with evidence.

Gate: full CI, then the owner's merge approval.

## 8. Final packages (Claude) and the check against the candidate

```powershell
Set-Location C:\Workspace\_cta-rc
git fetch origin
git checkout --detach origin/main
git log -1 --oneline
npm ci --ignore-scripts
npm test
npm run release:source -- --version 1.1.0 --no-update-url --channel listed
node scripts/compare-release.mjs dist/signing/1.0.90/source dist/signing/1.1.0/source --version 1.1.0
node scripts/build-targets.mjs all --zip
node scripts/check-release.mjs dist/targets/chromium --target chromium
node scripts/compare-release.mjs dist/candidate/1.0.90-chromium dist/targets/chromium --version 1.1.0
Get-FileHash dist\signing\1.1.0\SHA256SUMS, dist\targets\chromium.zip -Algorithm SHA256
```

Both `compare-release` runs must print `EQUIVALENT`. Every file is byte-identical to the accepted
candidate, and the manifest differs only in `version`. Anything else means stop: the release does
not match the accepted candidate.

ZIP and XPI bytes are **not** compared; they differ with the version. Instead, the final packages
get their own complete checks:
- `release:source` runs lint and `check-release`;
- `check-release` audits the Chromium package;
- after AMO signing, `verify:signed` checks the listed 1.1.0 XPI against `dist/signing/1.1.0/SHA256SUMS`.

## 9. Publication (owner; each line its own approval)

| Store | Command / place |
|---|---|
| AMO listed (Firefox desktop and Android) | `node scripts/amo-versions.mjs 1.1.0`, then `npx web-ext sign --channel listed --source-dir dist/signing/1.1.0/source --artifacts-dir dist/signing/1.1.0/signed`, credentials as in step 4. This **submits for publication**. After approval: `npm run verify:signed -- <AMO-XPI> dist/signing/1.1.0` |
| Edge Add-ons | Partner Center, upload `dist/targets/chromium.zip` (1.1.0), texts from `store/STORE-DESCRIPTIONS-1.1.md` |
| Chrome Web Store | Separate decision (D-4) |
| GitHub | Tag `v1.1.0` and release, with the signed XPI and the hashes |
