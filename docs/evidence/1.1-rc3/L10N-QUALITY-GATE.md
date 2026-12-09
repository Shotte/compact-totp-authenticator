# CTA 1.1.0: localization quality gate (2026-12-09)

**Evidence level: AI-assisted only.**
- Two independent passes:
  - the secondary reviews in PR #88 (`l10n-review/secondary-*.md`, three reviewer agents);
  - a blind validation of this correction table by a fourth agent, which did not see the
    reasons.
- **No native-speaker or professional review has taken place.** Nothing here is linguistic
  approval.
- Scope: the RC3 (`1.0.92`) source strings, unchanged on `main` (`src/` `0a7c7b2`). No string is
  changed by this document.

## 1. Result

| Class | Count | Keys |
|---|---|---|
| **Confirmed defect** (both passes; current text can mislead) | 4 | nl `replaceOverwritesCopy`, nl `idleLockNote`, it `idleLockNote`, es `replaceGainIntro` |
| **Probable defect** (ambiguous in a data-loss or lock text) | 6 | es, pt-BR, pl `replaceOverwritesCopy`; es `replaceCounts`; es, pt-BR `idleLockNote` |
| **Cosmetic** (grammar or punctuation, meaning clear) | 3 | it, pt-BR, nl `replaceCounts` |
| **Needs a native decision** (no safe AI proposal) | 1 | nl screen-capture term "Schermopname" (7 keys) |
| **Closed: not a defect** | 1 | pl `changePreviousText`: it quotes „Przywróć“, the Restore button, exactly as en quotes "Restore" |

**No finding changes behaviour, data or security.**
- Every proposed correction **clarifies the existing intent**; none adds or removes a statement.
  The one exception is the it `idleLockNote` fix, which restores the English meaning.
- The safety mechanisms are unaffected:
  - the preview lists of what is lost and gained;
  - the confirmation dialog;
  - the kept encrypted copy;
  - the auto-lock timer, whose "always applies" sentence is correct in every locale.

**Root cause in the English source:** en `replaceOverwritesCopy` says "The current one from
$WHEN$ …" for the *kept* copy. es, pt-BR, nl and pl copied that ambiguity. de, fr and it resolved
it. This is noted for 1.1.1; it is not changed here.

## 2. Why `replaceOverwritesCopy` weighs most

It is the only text that says the older kept vault state (from `$WHEN$`) is discarded
permanently when a vault is replaced. The confirmation dialog (`replaceDialogText`) mentions only
that the current state is kept. It is shown in the restore preview, when a kept copy exists
(`options.js` line 607).

## 3. Correction table

EN meanings:
- `replaceOverwritesCopy` = "There is always exactly one kept previous vault state. The *kept* one
  from $WHEN$ will be replaced by your present state."
- `idleLockNote` (2nd sentence) = "Whether merely locking the screen is detected depends on the
  browser and system; the auto-lock time above always applies."

| # | Locale | Key | Current wording | Proposed wording | Justification | Meaning change? | Class |
|---|---|---|---|---|---|---|---|
| 1 | nl | `replaceOverwritesCopy` | Er wordt altijd precies één vorige kluisversie bewaard. De huidige van $WHEN$ wordt vervangen door je huidige stand. | Er wordt altijd precies één vorige kluisversie bewaard. De bewaarde versie van $WHEN$ wordt vervangen door je huidige kluis. | "huidige" names both sides: it reads as "the current is replaced by the current" | clarifies | confirmed |
| 2 | es | `replaceOverwritesCopy` | Siempre se conserva exactamente un estado anterior de la bóveda. El actual, del $WHEN$, se sustituirá por su estado presente. | Siempre se conserva exactamente un estado anterior de la bóveda. El estado conservado del $WHEN$ se sustituirá por el estado actual de su bóveda. | "actual" means the live vault everywhere else | clarifies | probable |
| 3 | pt-BR | `replaceOverwritesCopy` | Sempre há exatamente um estado anterior do cofre guardado. O atual, de $WHEN$, será substituído pelo seu estado presente. | Sempre há exatamente um estado anterior do cofre guardado. O estado guardado de $WHEN$ será substituído pelo estado atual do seu cofre. | the same as #2 ("atual") | clarifies | probable |
| 4 | pl | `replaceOverwritesCopy` | Zawsze przechowywany jest dokładnie jeden poprzedni stan sejfu. Obecny, z $WHEN$, zostanie zastąpiony Twoim bieżącym stanem. | Zawsze przechowywany jest dokładnie jeden poprzedni stan sejfu. Dotychczas przechowywany stan z $WHEN$ zostanie zastąpiony bieżącym stanem Twojego sejfu. | "obecny" and "bieżący" are near-synonyms, so old and new cannot be told apart | clarifies | probable |
| 5 | es | `replaceGainIntro` | Solo en la copia ($COUNT$): | Solo en la copia de seguridad ($COUNT$): | on the same preview, `replaceLoseIntro` says "la copia conservada" (the kept copy); "copia" alone is ambiguous | clarifies | confirmed |
| 6 | es | `replaceCounts` | Actual: $CURRENT$ entradas · copia: $BACKUP$ entradas · en ambas: $BOTH$. | Actual: $CURRENT$ entradas · copia de seguridad: $BACKUP$ entradas · en ambas: $BOTH$. | the same as #5 | clarifies | probable |
| 7 | it | `idleLockNote` | … Il rilevamento di uno schermo bloccato da solo dipende dal browser e dal sistema; … | … Che il solo blocco dello schermo venga rilevato dipende dal browser e dal sistema; … | "bloccato da solo" reads as "a screen that locked by itself" | restores the en meaning | confirmed |
| 8 | nl | `idleLockNote` | … Of een vergrendeld scherm alleen wordt herkend, hangt af van … | … Of het vergrendelen van het scherm alleen al wordt herkend, hangt af van … | reads as "whether *only* a locked screen is detected" | clarifies | confirmed |
| 9 | es | `idleLockNote` | … Que se detecte una pantalla bloqueada por sí sola depende … | … Que se detecte el simple bloqueo de la pantalla depende … | "por sí sola" can read "locked by itself" | clarifies | probable |
| 10 | pt-BR | `idleLockNote` | … A detecção de uma tela bloqueada por si só depende … | … A detecção do simples bloqueio da tela depende … | the same as #9 | clarifies | probable |
| 11 | it | `replaceCounts` | Attuale $CURRENT$ voci · backup $BACKUP$ voci · in entrambi $BOTH$. | Attuali: $CURRENT$ voci · backup: $BACKUP$ voci · in entrambi: $BOTH$. | agreement and colons | no | cosmetic |
| 12 | pt-BR | `replaceCounts` | Atual $CURRENT$ entradas · backup $BACKUP$ entradas · em ambos $BOTH$. | Atuais: $CURRENT$ entradas · backup: $BACKUP$ entradas · em ambos: $BOTH$. | agreement and colons | no | cosmetic |
| 13 | nl | `replaceCounts` | Huidig $CURRENT$ items · back-up $BACKUP$ items · in beide $BOTH$. | Huidig: $CURRENT$ items · back-up: $BACKUP$ items · in beide: $BOTH$. | colons | no | cosmetic |

The elisions (…) in rows 7–10 keep the first and last sentence of the current text unchanged.
All placeholders are kept. `$WHEN$` is a date and time (`toLocaleString`).

**Rejected proposal:** for nl `scanScreenNote`, "Er wordt nooit een video … gemaakt" would
**narrow the privacy promise**, because it excludes only video. It is withdrawn.

**Native decision needed (nl):**
- The feature is called "Schermopname" in 7 keys: `scanMethodScreen`, `scanCapScreen`,
  `scanMethodNote`, `scanScreenNote`, `scanCaptureCancelled`, `reason_screen_unavailable` and
  `reason_screen_expired`.
- Dutch UIs use the word for both screenshots and screen recordings; iOS uses it for recording.
  Next to "nooit opgenomen" (never recorded), the privacy note reads self-contradictory.
- Candidates: "Schermafbeelding van tabblad", or keep the name and end with "Je volledige scherm en
  andere apps worden nooit vastgelegd of opgenomen."
- A native speaker should choose. Changing only one key would make the term inconsistent.

## 4. Remaining linguistic uncertainty

- All 13 corrections are AI-proposed and AI-validated only. A native reader of es, pt-BR, nl, pl and
  it should confirm them, about 2 minutes per locale.
- fr has no finding in these categories. Its open style items (non-breaking spaces, "Escape" vs.
  "Échap") are cosmetic.
- About 80 further "human-judgment" items across all six locales (secondary reviews) are not
  security-relevant and stay for the full native review.

## 5. Is RC4 technically necessary? No.

- No defect affects code, behaviour, data or security. RC3's functional, upgrade and integrity
  evidence stays valid.
- The English source carries the same ambiguity as #2–#4. English is not treated as
  release-blocking either.
- The confirmed defects are clarity defects in an informational note and in a preview label. The
  user still sees:
  - the explicit loss and gain lists;
  - the confirmation dialog;
  - the kept-copy guarantee.

**Recommendation:**
- Release RC3 as 1.1.0, unchanged (option B in PR #88's `l10n-review/SUMMARY.md`).
- Ship #1–#13 together with the en source clarification in 1.1.1, after a short native check.

**If the owner still wants these strings fixed in 1.1.0, this is the exact cost of a string-only
RC4 (`1.0.93`):**

| Step | Consequence |
|---|---|
| Source | One PR changing only `src/_locales/{es,pt_BR,nl,pl,it}/messages.json` (13 keys); full CI with 10 required checks; `check-locale` and static locale tests |
| Build | `release:source --version 1.0.93 --channel unlisted`, built twice. `compare-release` RC3 → RC4 must show exactly those 5 locale files plus the version |
| Signing | New owner approval; unlisted AMO signing of 1.0.93 (credentials; AMO review can take about a day, as for RC1 and RC2); `verify-signed` 6/6 |
| Automated | signed update test 1.0.0 → 1.0.93 (U-1…U-9, about 3 minutes); `locale-layout.mjs` for the 5 locales (General tab with `idleLockNote`) |
| Manual (minimum) | **Repeat B, E and A2: no.** `compare-release` proves the code is byte-identical. **Repeat C and D: a spot check only**, in Chrome or Firefox for the 5 locales: (1) General tab, idle-lock note; (2) restore preview with a kept copy present (rows 1–6, 11–13), which no existing checklist step shows. About 15 minutes |
| Release PR #88 | Rebase onto the RC4 source; `compare-release` against RC4 instead of RC3; documents updated |
| Not solved by RC4 | G-L10N: the six locales would still lack native approval |
