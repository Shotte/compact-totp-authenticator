# WP-8: release candidate CTA 1.1.0 (execution-ready procedure, 2026-12-05)

**Status (2026-12-08): RC1 (`1.0.90`) and RC2 (`1.0.91`) signed, verified, kept as history. RC3 (`1.0.92`, wording only, PR #79 merged as `5eac7af`) signed unlisted 2026-12-08 and verified (`verify-signed` 6/6, signed update test PASS); owner acceptances B, C, E, A2 and D on RC3 all PASS (reported 2026-12-09, [ACCEPTANCE-RC3.md](evidence/1.1-rc3/ACCEPTANCE-RC3.md)); release decision memo: [RELEASE-DECISION-1.1.0.md](RELEASE-DECISION-1.1.0.md).** Evidence:
[RC1.md](evidence/1.1-rc/RC1.md), [RC2.md](evidence/1.1-rc2/RC2.md), [RC3.md](evidence/1.1-rc3/RC3.md). Nothing here signs or publishes by itself:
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

## 0a. Release gate register (2026-12-09, RC4)

Only gates with evidence are marked done. "open" means not run; nothing here is assumed.

**Candidates.** RC1 `1.0.90` is signed, verified and kept unchanged as historical evidence
(RC1.md). On 2026-12-06 the release coordinator decided that the site-highlighting UI hint (#72)
is part of 1.1.0. RC1 does not contain it, so **RC2 `1.0.91` is the candidate for 1.1.0**
(evidence/1.1-rc2/RC2.md).

**RC3 (2026-12-08).** The Chromium package showed three messages that name Firefox. The release
coordinator approved RC3 `1.0.92` for this wording only (PR #79, merged 2026-12-08 as `5eac7af`). RC2 is signed and
verified and stays as historical evidence; its signed results do not count for RC3. If RC3 is
approved, the G-…3 gates and the owner acceptances run on 1.0.92 (RC3.md §6).

| Gate | What | State | Evidence / next step |
|---|---|---|---|
| G-RC1 | RC1 1.0.90: AMO approved, `verify-signed` 6/6, signed update 1.0.0 → 1.0.90 U-1…U-8 and U-signed PASS | done (historical; not the release reference) | RC1.md §8 |
| G-DISC | Site-highlighting disclosure in 1.1.0 | done: #72 merged (`bca974b`), store line in 8 languages (#68) | CHROMIUM-LISTING.md §5 |
| G-CI | `main` CI green on the RC2 source | done: `bca974b` 13/13 (run 47586747413); `9a10949` 13/13 after one rerun (run 47587836507) | RC2.md §4 |
| G-SRC2 | RC2 source = `origin/main:src` (`0c451f8`), 49 files = `SHA256SUMS` (`4117bcb4…ae43`), built twice with equal hashes | done | RC2.md §1–3 |
| G-SIGN2 | Approval to sign 1.0.91 unlisted | done: release coordinator, 2026-12-06 (unlisted only) | – |
| G-AMO2 | AMO review of 1.0.91 (version 6815350, unlisted) | done: approved (AMO email 2026-12-07, automatic validation passed). Do not upload again | RC2.md §7–8 |
| G-SIGNED2 | Signed XPI 1.0.91: `verify-signed` 6/6, SHA-256 recorded | done: 6/6, `1e139461…6b85`, 301,314 bytes | RC2.md §8 |
| G-UPDATE2 | Signed update AMO 1.0.0 → 1.0.91: U-1…U-8 and U-signed (release-blocking) | done: U-1…U-8 and U-signed PASS (Firefox 161.0.1, Windows); U-S3 NOT_TESTED (same shortcut) | RC2.md §8, `update-results-1.0.0-1.0.91-via-file.json` |
| G-SRC3 | RC3 source tree `0a7c7b2` (PR #79 head `bf23629`), 49 files = `SHA256SUMS` (`2fd411d2…de63`), built twice with equal hashes; RC2 → RC3 = 8 locale files + version | done: `origin/main:src` = `0a7c7b2` since `5eac7af` (no rebuild needed) | RC3.md §1–3 |
| G-PR3 | PR #79 (wording + test) merge | done: approved and merged 2026-12-08, merge commit `5eac7af` | PR #79, RC3.md §1 |
| G-C43 | Edge C4-3 FAIL in the RC3 smoke run 1 explained before signing | done: harness timing, not a product defect (event order recorded, 120 races) | RC3.md §4.1 |
| G-SIGN3 | Approval to sign 1.0.92 unlisted | done: approved 2026-12-08 (conditions G-PR3 and G-C43 met); signed by the owner 2026-12-08, `SIGNED 1.0.92 (unlisted)` | RC3.md §7–8 |
| G-SIGNED3 / G-UPDATE3 | `verify-signed` 6/6 and signed update 1.0.0 → 1.0.92 (U-1…U-8, U-signed) | done: 6/6, `b92566e0…f2a1`, 301,406 bytes; U-1…U-8 and U-signed PASS (Firefox 161.0.1, Windows); U-S3 NOT_TESTED (same shortcut) | RC3.md §8, `update-results-1.0.0-1.0.92-via-file.json` |
| G-RC4 | RC4 `1.0.93`: 14 locale strings only (owner decision 2026-12-09, L10N-QUALITY-GATE.md) | done: #90 merged as `29c48e1`; `src` tree `f91fe1c`; `compare-release` RC3 → RC4 = 6 locale files only | evidence/1.1-rc4/RC4.md §1–4 |
| G-SIGN4 / G-SIGNED4 / G-UPDATE4 | RC4 signed unlisted; `verify-signed`; signed update 1.0.0 → 1.0.93 | done 2026-12-09: 6/6, `43ae35f8…d949`, 301,413 bytes; U-1…U-9 and U-signed PASS (Firefox 162.0) | RC4.md §8 |
| G-G | Owner retest of the 14 strings (checklist section G, Android G-A1) | done 2026-12-09: G-1…G-7 PASS (6 languages; visual and functional, not linguistic), G-A1 PASS on the S24 Ultra with signed 1.0.93 (visual); observation G-UX-01 safe, #93 (1.1.1) | RC4.md §9 |
| G-B | Desktop QR screen-region capture in Firefox, Chrome and Edge (owner) | done: 24/24 PASS (owner, reported 2026-12-09); observations UX-01 #84, UX-02 #85 | ACCEPTANCE-RC3.md |
| G-C | Language selection by hand and automatic detection in Chrome and Edge (owner); covers the RC3 texts | done: 9/9 PASS (C-1…C-4, C-6, C-7 Chrome; C-5 Firefox; C-6, C-7 Edge): visual and functional only, not linguistic | ACCEPTANCE-RC3.md |
| G-E | Desktop update by hand, 1.0.0 → 1.0.92 (owner) | done: E-1…E-4 PASS; observation E-UX-01 (empty settings list right after the upgrade, no data loss) #86, not a blocker; regression check U-9 PASS | ACCEPTANCE-RC3.md; RELEASE-DECISION-1.1.0.md §2 |
| G-A2 | S24 Ultra G-13 settings retest, including the new hint (owner) | done: A2-1…A2-7 PASS, camera check PASS (one device) | ACCEPTANCE-RC3.md |
| G-D | Android language selection (owner) | done: D-1…D-4 PASS at maximum font size: visual and functional only, not linguistic | ACCEPTANCE-RC3.md |
| G-L10N | Localization release gate: fr, es, it, pt-BR, nl and pl; store texts; the new hint; the RC3/RC4 messages | **PASS under the approved project policy** (owner decision 2026-12-09, DEVELOPMENT.md "Translation quality and release policy"). Technical PASS; visual and functional PASS (owner); AI-assisted QA of all 8 locales done (two passes, no high-severity finding; follow-ups #94); RC4 corrected 14 messages. **Limitation:** no native-speaker review was performed. Not a blocker unless a material security or data-loss wording defect is shown | TRANSLATION-REVIEW.md, [l10n-review/](evidence/1.1-rc3/l10n-review/), [l10n-qa/](evidence/1.1-rc4/l10n-qa/), RELEASE-DECISION-1.1.0.md §4 |
| G-CWS | Chrome Web Store account checks; privacy selections | **open**: email, 2-Step Verification, trader status, publisher name not confirmed; dashboard selections are a proposal (manual_review) | CHROMIUM-LISTING.md |
| G-REL | Release PR, final 1.1.0 packages, `compare-release` against the final candidate (RC4 `1.0.93`) | release PR #88 ready: all owner acceptances and G-L10N passed; `compare-release` RC4 → 1.1.0 EQUIVALENT. Final packages after the owner-approved merge; tag, listed submission and publication need separate owner approval | §7–9 |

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

## 3. Build the candidate (Claude; no credentials, no network) – done for RC1 (1.0.90, `_cta-rc`) and RC2 (1.0.91, `_cta-rc2`)

From the A-3 commit, in a clean worktree. After the merge, the same `src/` tree from `origin/main`:

```powershell
$Repo = "C:\Workspace\compact-totp-authenticator"
$Wt   = "C:\Workspace\_cta-rc2"
git -C $Repo fetch origin
git -C $Repo worktree add --detach $Wt origin/main
Set-Location $Wt
git log -1 --oneline
npm ci --ignore-scripts
npm test
node scripts/lint.mjs src
npm run release:source -- --version 1.0.91 --no-update-url --channel unlisted
Get-FileHash dist\signing\1.0.91\SHA256SUMS -Algorithm SHA256
node scripts/build-targets.mjs all --zip
node scripts/check-release.mjs dist/targets/chromium --target chromium
node scripts/compare-release.mjs dist/targets/firefox dist/signing/1.0.91/source --version 1.0.91
New-Item -ItemType Directory -Force dist\candidate | Out-Null
Copy-Item -Recurse -Force dist\targets\chromium dist\candidate\1.0.91-chromium
Copy-Item -Force dist\targets\chromium.zip dist\candidate\1.0.91-chromium.zip
Get-FileHash dist\candidate\1.0.91-chromium.zip -Algorithm SHA256
```

Reproducibility: run `release:source` and `build-targets all --zip` twice. The `SHA256SUMS` and
every ZIP hash must be equal (RC1 and RC2: equal).

## 4. Sign the candidate unlisted (owner, separate approval)

`scripts/sign-candidate.ps1`, for Windows PowerShell 5.1 and PowerShell 7. It runs in a normal
PowerShell window, from the candidate worktree, with that worktree on a `main` that contains the
script.

| Mode | Does | Credentials | Sends to AMO |
|---|---|---|---|
| `Preflight` (default) | Recorded `SHA256SUMS` hash; all 49 files against it (none extra or missing); `release-source.json` (unlisted, no `update_url`); manifest version, ID, no `update_url`; `origin/main:src` = candidate tree; `check-release`; no `signed` directory yet; version above 1.0.0 and below the reserved 1.1.0 | none | nothing |
| `CheckAmo` | Preflight, then `amo-versions.mjs` (read-only GET) | asked for | one read request |
| `Sign` | Preflight, AMO check, the typed confirmation `SIGN 1.0.91 UNLISTED`, then `web-ext sign --channel unlisted` | asked for | the upload for unlisted signing |

Guarantees:
- `-Channel` accepts only `unlisted`, and there is no listed path.
- Credentials are read with `Read-Host -AsSecureString`: no echo, not in the command history, not in any file. They live only in this process's environment, and a `finally` block removes them, also on failure.
- Every failed or inconclusive check stops before the next step. `amo-versions` returns 0 when the version is free, 1 when it is used, and 2 when the check is inconclusive (network, HTTP 401/403, unexpected answer, empty list). Only 0 continues.
- Signing and verifying stay separate: step 5 is its own command.
- Control-flow test: `test/sign-candidate-flow.ps1` (8 cases, Windows PowerShell 5.1: 8/8; evidence/1.1-rc/RC1.md §5).

```powershell
Set-Location C:\Workspace\_cta-rc2
git fetch origin
git checkout --detach origin/main
$S = "C:\Workspace\_cta-rc2\scripts\sign-candidate.ps1"
$H = "4117bcb475f1cf5556efa7fbc1c56b922dc0a2e1eb5bc7a2ecf9b5724ce7ae43"   # SHA-256 of the SHA256SUMS file (RC2)
# a) local checks only:
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.91 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc2 -Mode Preflight
# b) read-only AMO check (asks for issuer and secret, shows nothing):
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.91 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc2 -Mode CheckAmo
# c) ONLY with the signing approval: unlisted signing (asks again and wants the typed confirmation):
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.91 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc2 -Mode Sign
```

`git checkout` in `_cta-rc2` touches no files under `dist/` (ignored), so the candidate stays as it is.
**Never** sign with `--channel listed`: that is a public submission (step 9).
RC2 runs in its own worktree `C:\Workspace\_cta-rc2`; `C:\Workspace\_cta-rc` keeps RC1 and is not
touched. The RC1 commands with 1.0.90 are in RC1.md and §5a. AMO's check must answer "free" for
1.0.91; 1.0.90 is used.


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

## 5b. RC2 status and a manually downloaded XPI (2026-12-06)

RC2 was uploaded to AMO as version **6815350**. web-ext stopped with `Approval: timeout exceeded`,
a polling timeout, not a rejection (RC2.md §7).

- **Do not** run `sign-candidate.ps1 -Mode Sign` again for 1.0.91. The number is used on AMO.
- `signed\` is empty: web-ext kept no upload ZIP this time.

1. **Owner (browser):** open
   `https://addons.mozilla.org/en-US/developers/addon/compact-totp-authenticator/versions/6815350`.
   Once approved, download the file into the normal Downloads folder. If AMO rejects it, change
   nothing and send the exact reason.
2. **Claude or owner (Windows PowerShell 5.1; files are only read or copied, nothing is overwritten):**

```powershell
Set-Location C:\Workspace\_cta-rc2
$dl = Get-ChildItem "$env:USERPROFILE\Downloads" -Filter "*1.0.91*.xpi" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $dl) { throw "no downloaded 1.0.91 XPI found" }
$rc = Join-Path "C:\Workspace\_cta-rc2\dist\signing\1.0.91\signed" $dl.Name
if (Test-Path -LiteralPath $rc) { throw "$rc exists already: compare it instead of overwriting" }
Copy-Item -LiteralPath $dl.FullName -Destination $rc
(Get-FileHash -LiteralPath $rc -Algorithm SHA256).Hash
node scripts/verify-signed.mjs $rc dist/signing/1.0.91
$old = "C:\Workspace\compact-totp-authenticator\dist\signing\1.0.0\signed\b6d63835a4834f55a37a-1.0.0.xpi"
if ((Get-FileHash -LiteralPath $old -Algorithm SHA256).Hash -ne "9E966E681BB0B5DF58A4C901DE89D1B5343DA44A3D5DBA72FEF08443A21F5178") { throw "1.0.0 base is not the AMO file" }
$env:RESULTS_DIR = "C:\Workspace\compact-totp-authenticator\docs\evidence\1.1-rc2"
try { node test/browser/update-test.mjs --via-file --old $old --new $rc } finally { Remove-Item Env:RESULTS_DIR -ErrorAction SilentlyContinue }
```

Expected: `verify-signed` 6/6 (49 files byte-identical, only `META-INF` signature files added, ID
unchanged, version 1.0.91, no `update_url`); update test U-1…U-8 and U-signed PASS with
`signedState` ≥ 2 for both versions. Evidence: `docs/evidence/1.1-rc2/update-results-1.0.0-1.0.91-via-file.json`.

## 5. Verify the signed candidate (Claude or owner, no credentials)

```powershell
Set-Location C:\Workspace\_cta-rc2
$rc  = (Get-Item dist\signing\1.0.91\signed\*.xpi).FullName
npm run verify:signed -- $rc dist/signing/1.0.91
Get-FileHash $rc -Algorithm SHA256
# Signed update 1.0.0 (AMO listed) -> 1.0.91, throwaway profile, synthetic vault, signature checks on:
$old = "C:\Workspace\compact-totp-authenticator\dist\signing\1.0.0\signed\b6d63835a4834f55a37a-1.0.0.xpi"
(Get-FileHash $old -Algorithm SHA256).Hash   # must be 9E966E68...5178 = the AMO file of 1.0.0
$env:RESULTS_DIR = "C:\Workspace\compact-totp-authenticator\docs\evidence\1.1-rc2"
node test/browser/update-test.mjs --via-file --old $old --new $rc
Remove-Item Env:RESULTS_DIR
```

Expected:
- `verify:signed`: all checks OK, ID `{f587432b-b553-483e-b08d-4feac6378113}`, version 1.0.91, no `update_url`.
- Update test: U-1…U-8 PASS and **U-signed PASS**. This is the release-blocking signed update test (RELEASE.md §5). Evidence file: `update-results-1.0.0-1.0.91-via-file.json`.
- The update test opens a visible Firefox with a throwaway profile, about 2 minutes. U-S2 sends real key presses.

The vault stays compatible across the update: U-4 storage byte-identical, U-5 unlock and order, U-6 RFC 6238 codes, U-7 restart, U-8 backup restore. `main` CI also checks the code path from `v1.0.0` on every push: `update-test.mjs --old-ref v1.0.0` on ESR.

## 6. Acceptance on the candidate (owner, WP-9)

`acceptance/RC-1.1.0-ABNAHME.md` with the signed `1.0.91` XPI and `dist/candidate/1.0.91-chromium`:

| Section | Platform | What |
|---|---|---|
| A2 | S24 Ultra | G-13 settings retest |
| D | S24 Ultra | Language selection on Android |
| E | Firefox desktop, throwaway profile | Update from the listed 1.0.0 to the candidate (by hand, in addition to step 5) |
| B, C | Firefox, Chrome, Edge | Screen-region QR capture and language selection |

The production-ID candidate is never installed into your everyday Firefox profile, on desktop or
Android. Android: install it from file in the test Firefox app, where Android-Test 1.0.0.5 lives
(`acceptance/ANDROID-GERAETETEST.md`). 1.0.0.5 has another ID and stays as it is.

**A failure means:** fix it in a PR, then RC3 (`1.0.92`), from step 3.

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
Set-Location C:\Workspace\_cta-rc2
git fetch origin
git checkout --detach origin/main
git log -1 --oneline
npm ci --ignore-scripts
npm test
npm run release:source -- --version 1.1.0 --no-update-url --channel listed
node scripts/compare-release.mjs dist/signing/1.0.91/source dist/signing/1.1.0/source --version 1.1.0
node scripts/build-targets.mjs all --zip
node scripts/check-release.mjs dist/targets/chromium --target chromium
node scripts/compare-release.mjs dist/candidate/1.0.91-chromium dist/targets/chromium --version 1.1.0
Get-FileHash dist\signing\1.1.0\SHA256SUMS, dist\targets\chromium.zip -Algorithm SHA256
```

Both `compare-release` runs must print `EQUIVALENT`. Every file is byte-identical to the accepted
candidate, and the manifest differs only in `version`. Anything else means stop: the release does
not match the accepted candidate.

The accepted candidate is now **RC4**: compare against `C:\Workspace\_cta-rc4\dist\signing\1.0.93\source`
and `C:\Workspace\_cta-rc4\dist\candidate\1.0.93-chromium`. (RC3 paths: `_cta-rc3`, `1.0.92`.)
- `web-ext sign` left its upload record `.amo-upload-uuid` in the signed source directory.
  `compare-release` ignores that one file, because web-ext never packs dot files.
- Release PR against RC4, 2026-12-09 (merge commit `d68df52`): source EQUIVALENT, 49 files,
  1.0.93 → 1.1.0; Chromium EQUIVALENT, 53 files, 1.0.0 → 1.1.0.
- First run against RC3, release PR, 2026-12-09:
  - source: EQUIVALENT, 49 files, 1.0.92 → 1.1.0;
  - Chromium: EQUIVALENT, 53 files.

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
