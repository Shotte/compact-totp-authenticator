# RC4 (`1.0.93`): localization-only release candidate (2026-12-09)

**Status (2026-12-09): signed unlisted by the owner and verified (`verify-signed` 6/6, signed
update test PASS; §8), owner retest section G PASS (§9), NOT published.** It waits for the
owner's release decision. Merged: #90 → `29c48e1` (`origin/main:src` = `f91fe1c`).
RC3 (`1.0.92`) stays unchanged as the signed, accepted baseline (`b92566e0…f2a1`).

**Why:** the owner decided to correct ambiguous replace and idle-lock wording before 1.1.0. This
is a quality decision, not a functional or cryptographic defect in RC3. The basis is
[L10N-QUALITY-GATE.md](../1.1-rc3/L10N-QUALITY-GATE.md).

## 1. Source

| Item | Value |
|---|---|
| Branch / PR | `rc4/l10n-1.0.93`, PR #90, not merged |
| Commit | `2a8328693974eeaef0d84dff21ecb61c64132dce` (on `main` `ee2cf6c`) |
| `src/` tree | `f91fe1cdc662e2d9384526613baf4dad75876cdc` |
| Change | message values only in `src/_locales/{en,es,it,nl,pl,pt_BR}/messages.json`, 14 messages |

The RC4 PR is not merged, so the candidate is built from the branch commit. After a merge, the
`origin/main:src` tree must equal `f91fe1c` (signing preflight, PLAN-WP8 §4).

## 2. Changes (old → new)

| # | Locale | Key | Old (RC3) | New (RC4) |
|---|---|---|---|---|
| 1 | en | `replaceOverwritesCopy` | There is always exactly one kept previous vault state. The current one from $WHEN$ will be replaced by your present state. | There is always exactly one kept previous vault state. The kept copy from $WHEN$ will be replaced by your current vault. |
| 2 | nl | `replaceOverwritesCopy` | Er wordt altijd precies één vorige kluisversie bewaard. De huidige van $WHEN$ wordt vervangen door je huidige stand. | Er wordt altijd precies één vorige kluisversie bewaard. De bewaarde versie van $WHEN$ wordt vervangen door je huidige kluis. |
| 3 | es | `replaceOverwritesCopy` | Siempre se conserva exactamente un estado anterior de la bóveda. El actual, del $WHEN$, se sustituirá por su estado presente. | Siempre se conserva exactamente un estado anterior de la bóveda. El estado conservado del $WHEN$ se sustituirá por el estado actual de su bóveda. |
| 4 | pt_BR | `replaceOverwritesCopy` | Sempre há exatamente um estado anterior do cofre guardado. O atual, de $WHEN$, será substituído pelo seu estado presente. | Sempre há exatamente um estado anterior do cofre guardado. O estado guardado de $WHEN$ será substituído pelo estado atual do seu cofre. |
| 5 | pl | `replaceOverwritesCopy` | Zawsze przechowywany jest dokładnie jeden poprzedni stan sejfu. Obecny, z $WHEN$, zostanie zastąpiony Twoim bieżącym stanem. | Zawsze przechowywany jest dokładnie jeden poprzedni stan sejfu. Dotychczas przechowywany stan z $WHEN$ zostanie zastąpiony bieżącym stanem Twojego sejfu. |
| 6 | es | `replaceGainIntro` | Solo en la copia ($COUNT$): | Solo en la copia de seguridad ($COUNT$): |
| 7 | es | `replaceCounts` | Actual: $CURRENT$ entradas · copia: $BACKUP$ entradas · en ambas: $BOTH$. | Actual: $CURRENT$ entradas · copia de seguridad: $BACKUP$ entradas · en ambas: $BOTH$. |
| 8 | it | `replaceCounts` | Attuale $CURRENT$ voci · backup $BACKUP$ voci · in entrambi $BOTH$. | Attuali: $CURRENT$ voci · backup: $BACKUP$ voci · in entrambi: $BOTH$. |
| 9 | pt_BR | `replaceCounts` | Atual $CURRENT$ entradas · backup $BACKUP$ entradas · em ambos $BOTH$. | Atuais: $CURRENT$ entradas · backup: $BACKUP$ entradas · em ambos: $BOTH$. |
| 10 | nl | `replaceCounts` | Huidig $CURRENT$ items · back-up $BACKUP$ items · in beide $BOTH$. | Huidig: $CURRENT$ items · back-up: $BACKUP$ items · in beide: $BOTH$. |
| 11 | it | `idleLockNote` | Usa il rilevamento dell'inattività di sistema del browser e richiede l'autorizzazione facoltativa «idle». Il rilevamento di uno schermo bloccato da solo dipende dal browser e dal sistema; il tempo di blocco automatico indicato sopra vale sempre. | Usa il rilevamento dell'inattività di sistema del browser e richiede l'autorizzazione facoltativa «idle». Che il solo blocco dello schermo venga rilevato dipende dal browser e dal sistema; il tempo di blocco automatico indicato sopra vale sempre. |
| 12 | nl | `idleLockNote` | Gebruikt de inactiviteitsdetectie van de browser en vereist de optionele toestemming “idle”. Of een vergrendeld scherm alleen wordt herkend, hangt af van de browser en het systeem; de tijd voor automatisch vergrendelen hierboven geldt altijd. | Gebruikt de inactiviteitsdetectie van de browser en vereist de optionele toestemming “idle”. Of het vergrendelen van het scherm alleen al wordt herkend, hangt af van de browser en het systeem; de tijd voor automatisch vergrendelen hierboven geldt altijd. |
| 13 | es | `idleLockNote` | Usa la detección de inactividad del sistema del navegador y requiere el permiso opcional «idle». Que se detecte una pantalla bloqueada por sí sola depende del navegador y del sistema; el tiempo de bloqueo automático indicado arriba se aplica siempre. | Usa la detección de inactividad del sistema del navegador y requiere el permiso opcional «idle». Que se detecte el simple bloqueo de la pantalla depende del navegador y del sistema; el tiempo de bloqueo automático indicado arriba se aplica siempre. |
| 14 | pt_BR | `idleLockNote` | Usa a detecção de inatividade do sistema no navegador e requer a permissão opcional “idle”. A detecção de uma tela bloqueada por si só depende do navegador e do sistema; o tempo de bloqueio automático acima sempre se aplica. | Usa a detecção de inatividade do sistema no navegador e requer a permissão opcional “idle”. A detecção do simples bloqueio da tela depende do navegador e do sistema; o tempo de bloqueio automático acima sempre se aplica. |

**Semantic checks:**
- Every change keeps the meaning: one kept copy exists, the older kept copy is replaced, and the
  auto-lock time always applies.
- No warning is weakened. No text implies password recovery, cloud storage or extra
  recoverability.
- Placeholders are unchanged (`check-locale`: 0 errors in every locale).

**Unchanged on purpose:**
- **de** `replaceOverwritesCopy`, "Der bisherige vom $WHEN$ … durch deinen jetzigen Stand
  ersetzt", and **fr**, "Celui du $WHEN$ … par votre état actuel". Both were already unambiguous
  and match the new English text. fr `idleLockNote` ("La détection d'un écran verrouillé seul")
  had no finding.
- **nl "Schermopname"** in 7 keys: `scanMethodScreen`, `scanCapScreen`, `scanMethodNote`,
  `scanScreenNote`, `scanCaptureCancelled`, `reason_screen_unavailable`,
  `reason_screen_expired`.
  - The feature takes **one still image of the visible part of the current tab**, held in memory
    for at most 60 s, then decoded and discarded. It never stores a screenshot and never records
    video, the full screen or other apps.
  - "Schermopname" is used in Dutch UIs for both a screenshot and a screen recording; iOS uses it
    for recording. The privacy note can therefore sound self-contradictory.
  - The two AI passes did not agree on one safe replacement. One proposal would even have narrowed
    the privacy promise.
  - No high-confidence correction exists, so the strings stay unchanged. **A Dutch native speaker
    must decide.** Candidates are in L10N-QUALITY-GATE.md §3.

**Evidence level:** the wording is AI-proposed and AI-validated in two independent passes, one of
them blind. **No native-speaker approval.**

## 3. Verification (local, 2026-12-09)

| Check | Result |
|---|---|
| `npm test` | 355/355 |
| `node scripts/lint.mjs src` | 0 errors, 0 warnings, 0 notices |
| `check-release src` | 29/29 |
| `check-locale` en, de, es, fr, it, nl, pl, pt_BR | 334 keys, 0 errors each (length warnings as in RC3: de 7, es 1, fr 1, pt_BR 1) |
| `locale-layout.mjs`, 8 languages × 21 views | 0 findings beyond German in every language (same baseline as RC3); [locale-layout-win32.json](locale-layout-win32.json) |
| CI on PR #90 | see the PR (all required checks) |

## 4. Artifacts and comparison with RC3

`release:source --version 1.0.93 --no-update-url --channel unlisted` and
`build-targets all --zip` **ran twice, and every hash was identical:**

| Artifact | SHA-256 |
|---|---|
| `dist/signing/1.0.93/SHA256SUMS` (49 files) | `5ebb237468d27a33f2462619c69be6b96a0cfd19e9cda0f985288fde3a49deb9`; list: [candidate-1.0.93.SHA256SUMS](candidate-1.0.93.SHA256SUMS) |
| `dist/targets/chromium.zip` = `dist/candidate/1.0.93-chromium.zip` | `19d15d690ecfbf0176787a95aa2abc9e094241b42d995a8c955ba9555dd68126` |
| `dist/targets/firefox.zip` (version 1.0.0) | `7e24d2f5d191905ceb47dbbf005520231c2af3bf6b21c734118f7cfa3bd6a6b2` |
| `dist/targets/android.zip` (version 1.0.0) | `929de7e31bd0d677ee0f0ce279f9a9e4f1984b10c0b6fed34c89299307f86c41` |

`release-source.json`: [copy](candidate-1.0.93.release-source.json). It records commit `2a83286`,
tree `f91fe1c`, channel unlisted and no uncommitted changes.

`compare-release`:

| Pair | Result |
|---|---|
| RC3 source → RC4 source | changed: exactly `_locales/{en,es,it,nl,pl,pt_BR}/messages.json`. The manifest differs only in the version (1.0.92 → 1.0.93). One more entry, `.amo-upload-uuid`, is web-ext's upload record in the RC3 directory and is never packed (fixed in PR #88) |
| RC3 Chromium → RC4 Chromium | changed: exactly the same 6 locale files; manifest identical |
| RC4 Firefox target ↔ RC4 signing source | EQUIVALENT (49 files, version only) |
| Keys changed per locale | en 1, es 4, it 2, nl 3, pl 1, pt_BR 3 = 14; de and fr identical |

**No unexpected difference.** Code, manifest fields, permissions, vendor files, icons and HTML/CSS
are byte-identical to RC3.

## 5. Which RC3 evidence still applies

The comparison proves that RC4 differs from RC3 only in 14 message strings. So:

| Evidence | Applies to RC4? |
|---|---|
| All code-path CI (unit, browser, Chromium session-key, QR screen, Android emulator) | yes; re-run on PR #90 anyway |
| Owner B (QR, 24/24), E functional parts, A2 layout (7/7) | yes. The code is identical, and none of those steps shows a changed string |
| Owner C and D | yes, except the changed strings, which are covered by section G of the checklist |
| `verify-signed`, signed update test U-1…U-9 | **no**: they belong to the signed XPI and must be re-run on the signed 1.0.93 |
| G-L10N native approval | still open, as for RC3 |

## 6. Next step: the signing authorization boundary

RC4 is ready for **unlisted** signing once PR #90's CI is green. The signing PLAN-WP8 §4
prescribes, with the 1.0.93 values:
- `-Version 1.0.93`;
- `-ExpectedSumsSha256 5ebb237468d27a33f2462619c69be6b96a0cfd19e9cda0f985288fde3a49deb9`;
- `-WorkTree C:\Workspace\_cta-rc4`.

The preflight requires `origin/main:src` = `f91fe1c`, so PR #90 must be merged first. It needs the
owner's approval: merge, then sign. Not authorized yet.

**Preflight dry run, 2026-12-09:** `-Mode Preflight` (local, no credentials, nothing sent), Windows
PowerShell 5.1.
- **OK:**
  - the SHA256SUMS hash equals the recorded value;
  - 49 source files match SHA256SUMS;
  - manifest 1.0.93, ID `{f587432b-…}`, no `update_url`.
- **STOP:** candidate src tree `f91fe1c` is not `origin/main:src` (`0a7c7b2`). This is expected
  while #90 is unmerged, and it is the intended guard.

**After signing (owner):** copy the signed XPI into `dist\signing\1.0.93\signed\` if web-ext did not
put it there. Then run:

```powershell
Set-Location C:\Workspace\_cta-rc4
$rc  = (Get-Item dist\signing\1.0.93\signed\*.xpi).FullName
node scripts/verify-signed.mjs $rc dist/signing/1.0.93
$old = "C:\Workspace\compact-totp-authenticator\dist\signing\1.0.0\signed\b6d63835a4834f55a37a-1.0.0.xpi"
$env:RESULTS_DIR = "C:\Workspace\_cta-rc4\docs\evidence\1.1-rc4"
try { node test/browser/update-test.mjs --via-file --old $old --new $rc } finally { Remove-Item Env:RESULTS_DIR -ErrorAction SilentlyContinue }
```

Expected:
- `verify-signed` 6/6;
- U-1…U-9 and U-signed PASS (U-S3 NOT_TESTED, same shortcut). It opens a visible throwaway
  Firefox for about 3 minutes, and U-S2 sends real key presses.

## 8. Signed XPI and signed update test (2026-12-09)

The owner signed 1.0.93 unlisted with `sign-candidate.ps1 -Mode Sign`, after the preflight passed
on `29c48e1`. The credentials stayed in the owner's session.

| Item | Value |
|---|---|
| File | `C:\Workspace\_cta-rc4\dist\signing\1.0.93\signed\compact_totp_authenticator-1.0.93.xpi` |
| Size | 301,413 bytes |
| **SHA-256** | **`43ae35f8684a9368ab645b455f39ec25ad18f2ea30ff1a4df4372c4bcf1cd949`** |
| `verify-signed` | **6/6 OK**: every prepared file present and byte-identical; no extra files besides the AMO signature; `META-INF/mozilla.rsa` and `META-INF/cose.sig` present; ID `{f587432b-b553-483e-b08d-4feac6378113}`; version 1.0.93; no `update_url`. Source commit `2a83286` |
| Content = git tree `f91fe1c` | the XPI unpacked without `META-INF`, compared with `git -c core.autocrlf=false archive f91fe1c`: **EQUIVALENT**, 49 files byte-identical, manifest only 1.0.0 → 1.0.93 |
| RC3 after the run | `b92566e0…f2a1`, unchanged; `_cta-rc3` clean |

A first export with the default `core.autocrlf=true` put CRLF line endings into 48 files of the
*export*. Exporting a bare tree applies no `.gitattributes`, so git converts the line endings. The
XPI has no CRLF. That was an export artefact, not a content difference.

**Signed update test** (`update-test.mjs --via-file`):
- AMO 1.0.0 (`9e966e68…5178`) → signed 1.0.93;
- Firefox 162.0 on Windows, throwaway profile, signature checks on;
- `signedState` 2 for both versions.

Evidence: [update-results-1.0.0-1.0.93-via-file.json](update-results-1.0.0-1.0.93-via-file.json).

| Check | Result |
|---|---|
| U-1 … U-7 | PASS |
| U-8 replace from an encrypted backup | PASS |
| U-9 settings page after the update (E-UX-01 regression) | PASS: locked view with the unlock form; after unlocking, 18 rows in the stored order |
| U-S1, U-S2 (real key events, DE and US layouts) | PASS |
| U-S3 | **not applicable** (reported by the harness as NOT_TESTED): there is no replaced shortcut to test, because the old and new default are the same Ctrl+Shift+2. This is not a failure |
| **U-signed** | **PASS** |
| Total | 12/13 PASS, 1 not applicable, 0 FAIL, first run |

**Environment-only start failure, not a test result:**
- A first start from PowerShell stopped in the harness setup (`openssl req`) before Firefox or any
  check ran, because `openssl` is not on the PowerShell PATH.
- Nothing was installed or tested in that attempt.
- The verified run above used Git Bash, where `openssl` is available, as for RC3.

## 7. How the candidate gets version 1.0.93 (release architecture, decision D-3)

| Question | Answer, with evidence |
|---|---|
| Version in `src/manifest.json` | **`1.0.0`**, unchanged. That is why PR #90 changes no manifest. The same was true for RC1–RC3: candidates are built from the unbumped source, and only the 1.1.0 release PR (#88) sets `1.1.0` in `src/` |
| How the artifact gets 1.0.93 | `scripts/release-source.mjs --version 1.0.93 --no-update-url --channel unlisted`. It copies `src/` to `dist/signing/1.0.93/source/` and sets `manifest.version = "1.0.93"` there (lines 49–53). It refuses a version lower than `src/` (line 39). Result: `dist/signing/1.0.93/source/manifest.json` → `1.0.93` |
| What it records | `release-source.json`: version `1.0.93`, channel `unlisted`, `updateUrl` null, `sourceCommit` `2a83286`, `sourceTree` `f91fe1c` (`git rev-parse HEAD:src`), `srcHasUncommittedChanges` false; plus `SHA256SUMS` of the 49 files |
| How signing checks the right source | `sign-candidate.ps1` Preflight checks, in order: the version is above 1.0.0 and below the reserved 1.1.0; the SHA256SUMS hash equals the recorded value; each of the 49 files matches; `release-source.json` has this version, unlisted, no `update_url`, no uncommitted changes; the manifest has this version and the production ID, with no `update_url`; **the recorded `sourceTree` equals `origin/main:src`** |
| Chromium package | `build-targets.mjs` keeps the `src/` version (`1.0.0`) for the unsigned Chromium candidate, as for RC3 (`1.0.92-chromium`: manifest 1.0.0). That is why the RC3 → RC4 Chromium comparison shows an identical manifest |
| Why this matches the RC3 → RC4 comparison | Both candidates come from `src/` at version 1.0.0 with an injected version (1.0.92, 1.0.93). The source comparison therefore shows the manifest differing **only in the version**, and the Chromium comparison shows the manifest **identical**. Every other difference is one of the 6 approved locale files |
| The final 1.1.0 | Release PR #88 sets `src/manifest.json` to `1.1.0`. `compare-release` RC4 → 1.1.0 must then be EQUIVALENT (only the version) |

## 9. Owner retest, checklist section G (2026-12-09)

**Source of evidence:** manual checks by the owner, reported 2026-12-09. They are not CI output,
and no screenshots are claimed.

Desktop: Firefox on Windows, throwaway profile, unsigned RC4 `src` (byte-identical content to the
signed 1.0.93, §4 and §8).

| Case | What the owner confirmed | Result |
|---|---|---|
| G-1 | isolated Firefox profile and RC4 test vault | PASS |
| G-2 | five synthetic TOTP accounts | PASS |
| G-3 | encrypted backup exported, accounts preserved | PASS |
| G-4 | backup restored, all five accounts preserved | PASS |
| G-5 | replacement warnings in English and Spanish **displayed**, readable and usable | PASS (visual and functional) |
| G-6 | replacement warnings in Portuguese (Brazil), Dutch, Polish and Italian **displayed**, readable and usable | PASS (visual and functional) |
| G-7 | idle-lock text in Italian, Dutch, Spanish and Portuguese **displayed** and readable | PASS (visual) |
| G-A1 | signed RC4 1.0.93 (`43ae35f8…d949`) on the Samsung Galaxy S24 Ultra, Firefox for Android test app: Italian, Portuguese (Brazil), Spanish, Dutch and Polish at maximum Android font size, fully visible with no clipping | PASS (visual) |
| G-A1 | automatic browser language restored German | PASS (functional) |

All of G-1 … G-7 and G-A1 are complete.

**Not run:** G-A2 (optional, replace preview on Android).

**What these PASS results cover (owner clarification, 2026-12-09):**
- **Verified:**
  - language switching;
  - the localized strings being shown;
  - complete, readable rendering without clipping or overlap;
  - usable controls;
  - the functional flow (G-1…G-4).
- **NOT human-verified:**
  - semantic accuracy;
  - naturalness;
  - comprehensibility for native speakers;
  - adequacy of the foreign-language warnings.

  The owner did not judge languages they do not speak, and G-5…G-7 are not linguistic approval.
- **Placeholder substitution:** not reported as observed.
- **Linguistic quality:** AI-assisted evidence only (L10N-QUALITY-GATE.md, `l10n-review/`).
- **Devices:** the Android results cover one device.

### Observation during the retest

| ID | Observation | Root cause | Safety | Disposition |
|---|---|---|---|---|
| G-UX-01 | Owner observation: after the UI language is changed (G-6), the green status of the replace preview ("Backup verified successfully …") disappears. It reappears in the new language only after "Check backup" again | **Source analysis; not reproduced independently in a browser beyond the owner's observation.** A language change reloads the page (`options.js`, `location.reload()`). On `pagehide`, `clearReplace(true)` drops the plan, calls `replaceCancel` and clears that status. The reloaded page starts with `#replacePreview` hidden, which holds the counts, the loss and gain lists, the `replaceOverwritesCopy` warning **and** the "Replace vault now" button | **Safe; intended reset.** The warnings and the destructive action disappear together, so no replace action is ever shown without its warnings. `replaceApply` needs the single-use token, which only the discarded page held. The token is also bound to session, generation and revision, valid for 180 s and dropped by every new check. A replacement always needs a fresh check, with current warnings in the new language. Not an incomplete translation | **Not a release blocker.** UX gap: no hint that the check was discarded. Issue #93, milestone 1.1.1. RC4 and #88 unchanged |
