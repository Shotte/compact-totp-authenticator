# RC2: release candidate 1.0.91 for CTA 1.1.0 (2026-12-06)

**State (2026-12-07): signed by AMO (unlisted), `verify-signed` 6/6, signed update test passed; NOT published.** Procedure:
[PLAN-WP8-RC-1.1.0.md](../../PLAN-WP8-RC-1.1.0.md) §3–§8.

**Why RC2.** RC1 `1.0.90` passed all checks (signed, `verify-signed` 6/6, signed update test;
[RC1.md](../1.1-rc/RC1.md) §8). On 2026-12-06 the release coordinator decided that the
site-highlighting UI hint (#72) must be part of 1.1.0. RC1 does not contain it, so 1.1.0 needs a
new candidate. RC1 stays unchanged as historical evidence; it is not the release reference.

## 1. Source

| Item | Value |
|---|---|
| Commit | `bca974b32ffda660e49f54b42e99b30489b7fdab` (merge of #72) on `main` |
| `src/` tree | `0c451f81c0e7dc38d763bec5f15da811462f30a6` |
| Worktree | `C:\Workspace\_cta-rc2`, detached, clean (`srcHasUncommittedChanges: false`) |
| Version | `1.0.91`, unlisted channel, no `update_url`, production ID `{f587432b-b553-483e-b08d-4feac6378113}` |
| Later merges | #68 is documentation only; `origin/main:src` stays `0c451f8` (checked by the preflight) |

## 2. RC1 → RC2 source difference

`diff -r` of `dist/signing/1.0.90/source` and `dist/signing/1.0.91/source`, and `git diff`
of the two `src/` trees (`8a30e4d` → `0c451f8`): **9 files in `src/`, 27 lines added, 1 line
changed**, plus the candidate version in the prepared manifest.

| File | Change |
|---|---|
| `_locales/{de,en,es,fr,it,nl,pl,pt_BR}/messages.json` | one new key `fieldUrlHint` each (3 lines); no other key changed |
| `options/options.html` | the website input gets `aria-describedby="urlHint"`, followed by one `<small id="urlHint" class="note" data-i18n="fieldUrlHint">` |
| `manifest.json` (prepared candidate only) | `version` 1.0.90 → 1.0.91. The `src/manifest.json` is byte-identical in both trees |

Unchanged, byte for byte: every JavaScript file (vault encryption, key derivation, storage,
session, TOTP, QR decoding, import and export, background, popup, platform layers), every CSS
file, the vendored decoder, the icons, LICENSE. The manifest keeps the same permissions
(`storage`, `alarms`, `activeTab`; optional `idle`), no host permissions, Firefox minimum 140.0,
`gecko_android` 142.0 and `data_collection_permissions` `none`. Encryption, storage format, TOTP
processing, permissions and Android compatibility are therefore unchanged from RC1. The
Chromium package differs from the RC1 Chromium package in the same 9 files.

The hint in all 8 languages (owner-approved English wording; the other languages are
machine-translated, see G-L10N):

| Locale | `fieldUrlHint` |
|---|---|
| en | Used to highlight matching accounts when visiting this website. |
| de | Wird verwendet, um passende Konten hervorzuheben, wenn du diese Website besuchst. |
| es | Se usa para resaltar las cuentas correspondientes al visitar este sitio web. |
| fr | Sert à mettre en évidence les comptes correspondants lorsque vous visitez ce site web. |
| it | Serve per evidenziare gli account corrispondenti quando si visita questo sito web. |
| nl | Wordt gebruikt om overeenkomende accounts te markeren wanneer je deze website bezoekt. |
| pl | Służy do wyróżniania pasujących kont podczas odwiedzania tej witryny. |
| pt_BR | Usado para destacar as contas correspondentes ao visitar este site. |

## 3. Artifacts and SHA-256

| Artifact | For | SHA-256 |
|---|---|---|
| `dist/signing/1.0.91/source/` (49 files, version 1.0.91, no `update_url`) | AMO unlisted signing (Firefox desktop and Android, one package) | file list: [candidate-1.0.91.SHA256SUMS](candidate-1.0.91.SHA256SUMS); the list itself `4117bcb475f1cf5556efa7fbc1c56b922dc0a2e1eb5bc7a2ecf9b5724ce7ae43` |
| `dist/signing/1.0.91/release-source.json` | channel `unlisted`, commit, tree | [copy](candidate-1.0.91.release-source.json) |
| `dist/candidate/1.0.91-chromium.zip` (53 files, 951,048 bytes) | Chrome and Edge acceptance; manifest version 1.0.0 = `src/` | `8f6cf84f1913b5c8d79cfc781682855015845bc5ea1feae893ddcd5ada04cb4a`; file list [chromium.SHA256SUMS](chromium.SHA256SUMS) |
| `dist/targets/firefox.zip` | unsigned Firefox package, version 1.0.0 (reference) | `93457de582c5fdb7ba1e8f31ece5dca37cf2511da8d585f412e5e7cb10e96fee` |
| `dist/targets/android.zip` | unsigned Android package, version 1.0.0; same files as the Firefox one | `9a019220b20ebf69d2f96cca86ce3a82c303d62ec4b20bd7df01468409925dd6` |
| `dist/targets/android-test.zip` | Android-Test ID (not part of the release) | `73e7dadb38b7932bbea89080c15ed0d8f124165920f9ad2e6f853540deed4dd2` |
| AMO-listed 1.0.0 (base of the update test) | `dist/signing/1.0.0/signed/b6d63835a4834f55a37a-1.0.0.xpi` | `9e966e681bb0b5df58a4c901de89d1b5343da44a3d5dba72fef08443a21f5178` |

**Reproducibility:** `release:source` and `build-targets all --zip` each ran twice. The
`SHA256SUMS` list and all four ZIP hashes were identical. `sha256sum -c`: 49/49.

**Comparisons** (`scripts/compare-release.mjs`):

| Pair | Result |
|---|---|
| `dist/targets/firefox` ↔ candidate source | EQUIVALENT: 49 files identical, only the version differs (1.0.0 → 1.0.91) |
| `dist/targets/android` ↔ candidate source | EQUIVALENT, same |
| `dist/targets/firefox` ↔ `dist/targets/android` | EQUIVALENT |
| `dist/targets/firefox` ↔ `dist/targets/chromium` | the same expected differences as RC1: platform layer, PNG instead of SVG icons, manifest |

## 4. Tests

| Check | Result | Evidence |
|---|---|---|
| `npm test` in `_cta-rc2` | 346/346 | local run, 2026-12-06 |
| `lint.mjs src` | errors 0, warnings 0, notices 0 | local |
| `check-release` candidate source / Chromium | 29/29 / 32/32 | local |
| `sign-candidate.ps1 -Mode Preflight -Version 1.0.91` (Windows PowerShell 5.1, no credentials) | PREFLIGHT PASSED: SUMS hash, 49 files, manifest 1.0.91 and ID, no `update_url`, `src` tree = `origin/main`, `check-release`. Nothing sent to AMO | local |
| `test/sign-candidate-flow.ps1 -Version 1.0.91` (PowerShell 5.1.22621) | 8/8; case A: AMO answers HTTP 401 to synthetic credentials (inconclusive → STOP); no `signed` directory was created | local |
| Locale layout, 8 languages × 21 views (Firefox 161.0.1, Windows), same `src/` content as PR #72 | 0 findings beyond German; the set of findings is identical to the committed baseline (272 = 272) | PR #72 |
| Full CI matrix on PR #72 (same `src/` tree), including Firefox for Android (emulator) | all green | PR #72 checks |
| `main` CI on `bca974b` (RC2 source commit) | 13/13 green | run 47586747413 |
| `main` CI on `9a10949` (merge of #68, documentation only, same `src` tree) | 13/13 green after one rerun: the first attempt of `chromium (windows-latest, chrome)` failed C4-2 because a foreign `downloads.htm` appeared in the test download folder. CTA refused the export with the expected error, and no `cta-export-*.json` file was written. Rerun green | run 47587836507 |

Not yet run (needs the signed 1.0.91): `verify-signed`, the signed update test 1.0.0 → 1.0.91, the
owner acceptances A2, D and E. Also open: B and C (unsigned builds, can run now).

## 5. RC1 unchanged

Checked after building RC2: `C:\Workspace\_cta-rc\dist\signing\1.0.90\` still holds
`SHA256SUMS` `0e3e86cb…4af5` (source 49/49 OK), the signed XPI `7b7f569d…6b61`, the upload ZIP
`ef2f245c…2a4a`, and `dist/candidate/1.0.90-chromium.zip` `1bed53fa…4813`.

Note: `source/.amo-upload-uuid` in the RC1 folder was written by web-ext during the upload. It is
not in `SHA256SUMS` and not in the XPI; the 6/6 result stands. RC2 signing will write the same
file. The preflight runs before it, so the preflight is not affected.

## 6. Next: signing authorization boundary

RC2 signing needs a separate approval (PLAN §4). The commands, in a normal Windows PowerShell 5.1
window:

```powershell
Set-Location C:\Workspace\_cta-rc2
git fetch origin
$S = "C:\Workspace\_cta-rc2\scripts\sign-candidate.ps1"
$H = "4117bcb475f1cf5556efa7fbc1c56b922dc0a2e1eb5bc7a2ecf9b5724ce7ae43"
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.91 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc2 -Mode Preflight
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.91 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc2 -Mode CheckAmo
# ONLY with the signing approval:
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.91 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc2 -Mode Sign
```

Signed update-test matrix after signing (PLAN §5):

| Run | Old | New | Expected |
|---|---|---|---|
| Signed, `--via-file`, Firefox release (Windows), signature checks on | AMO 1.0.0 `9e966e68…5178` | signed 1.0.91 | U-1…U-8 and U-signed PASS, `signedState` 2 for both |
| Code path, CI on every `main` push (ESR, unsigned) | `v1.0.0` source | current `src/` | U-1…U-8 PASS (U-signed NOT_TESTED by design) |
| By hand (owner, checklist E) | AMO 1.0.0 | signed 1.0.91 | E-1…E-5 OK |

## 7. AMO submission of 1.0.91 (2026-12-06)

Signing was approved by the release coordinator on 2026-12-06 (unlisted only). The owner ran
`sign-candidate.ps1 -Mode Sign -Version 1.0.91` from `C:\Workspace\_cta-rc2`.

| Item | Value (owner report) |
|---|---|
| Upload | submitted to AMO, unlisted |
| AMO version ID | `6815350` |
| Version page | <https://addons.mozilla.org/en-US/developers/addon/compact-totp-authenticator/versions/6815350> |
| Outcome | `WebExtError: Approval: timeout exceeded`, exit 1 |
| Credentials | removed from the environment (`True`) |

**Assessment:**
- The timeout means web-ext stopped polling. It is **not** a confirmed rejection; RC1 had the same outcome and was approved later.
- 1.0.91 is now used on AMO. **It must not be uploaded or signed again.** The `signed` directory now exists, so the preflight stops on purpose.

**Local state after the upload** (read-only check, 2026-12-06, nothing deleted or overwritten):

| Path | State |
|---|---|
| `dist/signing/1.0.91/SHA256SUMS` | `4117bcb4…ae43`, unchanged |
| `dist/signing/1.0.91/source/` | 49/49 files match `SHA256SUMS`. web-ext added `.amo-upload-uuid` (02:28), as for RC1; not in `SHA256SUMS` |
| `dist/signing/1.0.91/signed/` | **empty**. Unlike RC1, web-ext left no unsigned upload ZIP here. So the upload content cannot be compared before AMO approves. `verify-signed` on the signed XPI proves it afterwards: all 49 files byte-identical, no other files |
| `dist/candidate/1.0.91-chromium.zip` | `8f6cf84f…4cb4a`, unchanged |

**Signed XPI:** pending until AMO approves. Then (PLAN §5b):
1. The owner downloads the file from the version page into the normal Downloads folder. If AMO
   rejects the version, change nothing and send the exact reason first.
2. Claude copies it into `signed\` without overwriting, records the SHA-256, runs
   `verify-signed` (6/6 required) and the signed update test 1.0.0 → 1.0.91 (U-1…U-8 and
   U-signed required).

## 8. Signed XPI and signed update test (2026-12-07)

**AMO result** (owner, official AMO email): version 1.0.91, AMO version ID 6815350, Self / unlisted,
automatic validation passed, tentatively approved. Public 1.0.0 unchanged. The owner downloaded
the signed file and placed it in `dist/signing/1.0.91/signed/` (the folder was empty before; nothing
was overwritten). Nothing was uploaded or signed again.

| File | Bytes | SHA-256 | Entries |
|---|---|---|---|
| `compact_totp_authenticator-1.0.91.xpi` | 301,314 | `1e139461fccc68322a7bb878c630e36d4d680dffcd081aad9c5a17b33b946b85` | 54: the 49 prepared files + `META-INF/cose.manifest`, `cose.sig`, `manifest.mf`, `mozilla.sf`, `mozilla.rsa` |

Source list: `source/` against `SHA256SUMS` (`4117bcb4…ae43`): 49/49 OK. `origin/main:src` is still `0c451f8`.

**`node scripts/verify-signed.mjs <xpi> dist/signing/1.0.91`** (from `C:\Workspace\_cta-rc2`), exit 0:

```text
OK    every prepared file present and byte-identical
OK    no extra files besides the AMO signature
OK    AMO signature files present (META-INF/mozilla.rsa, META-INF/cose.sig)
OK    extension ID unchanged – {f587432b-b553-483e-b08d-4feac6378113}
OK    version 1.0.91 – 1.0.91
OK    update_url as prepared – absent

6/6 checks OK
SHA-256 1e139461fccc68322a7bb878c630e36d4d680dffcd081aad9c5a17b33b946b85
source commit bca974b32ffda660e49f54b42e99b30489b7fdab, purpose: release candidate (AMO unlisted, distributed to nobody)
```

This also proves the upload content: AMO signed exactly the 49 approved files (§7 noted that no
local upload ZIP was kept).

**Signed update test AMO 1.0.0 → 1.0.91** (`main` `67789b5`, Git Bash, visible Firefox release
161.0.1 on Windows, throwaway profile, synthetic accounts, signature checks on). Base: AMO 1.0.0,
SHA-256 `9e966e68…5178`, checked before the run. Evidence:
[update-results-1.0.0-1.0.91-via-file.json](update-results-1.0.0-1.0.91-via-file.json). Firefox reports
`signedState` 2 (signed) for both versions.

| ID | Result |
|---|---|
| U-1 | PASS: 1.0.0 installed permanently, signed, active |
| U-2 | PASS: 1.0.91 installed from the file over 1.0.0 by AddonManager |
| U-3 | PASS: extension ID and moz-extension UUID unchanged, still permanent |
| U-4 | PASS: `storage.local` byte-identical (encrypted vault, backup, settings) |
| U-5 | PASS: wrong password refused, master password unlocks; accounts, order and revision unchanged |
| U-6 | PASS: TOTP codes equal RFC 6238 codes computed outside Firefox |
| U-7 | PASS: after a browser restart still installed and active, locked, no key in `storage.session`, unlock works |
| U-8 | PASS: replace from an encrypted backup on the updated install, previous vault kept and restorable |
| U-signed | PASS: signed update with signature checks on, U-1…U-7 all PASS |
| U-S1 / U-S2 | PASS: Ctrl+Shift+2 kept across update and restart; real key event opens the popup |
| U-S3 | NOT_TESTED: old and new default shortcut are the same (expected) |

Summary: 11/12 passed, 1 not tested, 0 failed.
