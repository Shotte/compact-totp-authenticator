# RC4 (`1.0.93`): localization-only release candidate (2026-12-09)

**Status: built and verified locally, NOT signed.** It waits for the owner's signing authorization.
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
