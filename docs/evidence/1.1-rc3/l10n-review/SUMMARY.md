# Translation review summary and release-policy options (2026-12-09)

**Status: no human linguistic approval exists for fr, es, it, pt-BR, nl or pl.**
- The per-locale files `secondary-<locale>.md` are a **machine-assisted secondary review by
  Claude**, by three independent reviewer agents, each with two locales.
- They are a triage aid for a native reviewer, not approval.
- The agents sorted keys into priority groups by their own reading, so the group sizes differ
  between locales.

## Objectively validated (all six locales)

| Check | Result | Evidence |
|---|---|---|
| Keys complete (334), JSON valid, no empty message | PASS | `scripts/check-locale.mjs`, 0 errors each |
| Placeholders (`$NAME$`, `$1`) identical to en | PASS | `check-locale.mjs`; token comparison by each agent: 0 differences |
| Placeholder used grammatically (read by hand) | no misuse found | every placeholder message read |
| No markup, URL or script in messages | PASS | TRANSLATION-REVIEW.md |
| No German or English left over by mistake | PASS | identical-text scan (only cognates such as nl "Camera") |
| Layout in all 8 languages | PASS (emulated); device: pt-BR, it | locale-layout, options-scale; owner C and D |

## Machine-assisted verdicts (needs human judgment)

| Locale | ok | suspect | human-judgment | Security meaning (P1) |
|---|---|---|---|---|
| fr | 317 | 1 | 16 | holds; master and export password never mixed up |
| es | 313 | 5 | 16 | holds; usted register consistent |
| it | 322 | 2 | 10 | holds |
| pt-BR | 319 | 6 | 9 | holds |
| nl | 316 | 6 | 12 | holds |
| pl | 314 | 1 | 19 | holds |

No locale suggests password recovery, cloud or sync. None weakens the forgotten-password warning,
and none mixes up the master and export passwords.

### Items a native reviewer should see first (prioritized)

1. **Data-loss wording in the replace flow:**
   - `replaceOverwritesCopy` (es, pt-BR, nl, pl) uses the same word ("actual", "atual",
     "huidige", "obecny/bieżący") for the kept copy and for the live vault. The sentence can be
     read as if the live vault were replaced.
   - es also uses "copia" for both the backup file and the kept copy (`restoreExportNote`,
     `replaceGainIntro`, `replaceCounts`).
   - pl shortens "kopia zapasowa" to "kopia" on the same screen.
2. **Lock wording:**
   - `idleLockNote` (changed in RC3), in it and pt-BR: "a screen that locked by itself".
   - nl: "alleen" can be read as "only".
   - pl `lockedTitle`/`errLocked`: "Zablokowano" describes the event, not the state.
3. **Privacy wording:** nl `scanScreenNote` calls the feature "Schermopname" (screen recording),
   then says the screen is never recorded.
4. **Screen region vs. screenshot:** fr, es, pt-BR, nl and pl use the same word for the
   tab-region capture method and for a screenshot file. Proposal: "capture of the page".
5. **Grammar:**
   - `replaceCounts` in it, pt-BR and nl;
   - es `rowAuto` ("según la letra");
   - nl `qrPreviewTitle`;
   - pl `changePreviousText` (quotes the button, not the section).
6. **Style:** fr non-breaking spaces before `: ; ? !` and inside « »; button verb forms (nl);
   regional forms (es "Hacer una foto").
7. **Device wording:** `scanUsePhotoSub` should match Firefox for Android's own prompt in each
   language. This was not checked on a device.

**Source finding in en and de, not a translation defect:** `vaultDamaged` tells the user to choose
"Restore from an encrypted backup", but no UI label has that text. The section is titled
`restoreExportTitle`. Every locale inherits this. It is a 1.1.1 wording item; changing it now would
change RC3.

## Release-policy options (owner decision; the locale set is unchanged)

| Option | Source change | Rebuild | Sign | Repeat acceptance | Risk to the accepted RC3 |
|---|---|---|---|---|---|
| **A. Human approval for every shipped locale** | only if reviewers change text: `src/_locales/<l>/messages.json` | yes, if changed (RC4 `1.0.93`) | yes, unlisted RC4, plus final 1.1.0 | if changed: `verify-signed`, signed update test, C and D for the changed locales, a layout spot check (A2) when texts get longer | none if approved unchanged; otherwise RC3 is replaced by RC4 |
| **B. Ship the drafts, clearly marked as preliminary** | none (the release notes already say the six translations are drafts) | no; 1.1.0 = RC3 + version | final 1.1.0 only | none | **none**: RC3 stays the accepted candidate |
| **C. Exclude unapproved locales from 1.1.0** | remove 6 `_locales` directories, the language list (`lib/i18n.js` LOCALES), tests, store texts | yes (RC4) | yes, RC4 plus final | `verify-signed`, signed update test, B, C, D, and E (language setting migration: a saved "fr" must fall back) | high: a new candidate, and users with those browser languages see English |

Notes:
- Store rules on machine translation were not re-checked in this pass (manual_review). Under B the
  store listings can start in en and de only, and the other languages can be added later without a
  new package.
- Under B, the confirmed "suspect" items go into 1.1.1 with a native review. That release needs
  its own candidate, signing and C and D for the changed locales.

**Recommendation (lowest risk to the validated RC3): B, with one guard.**
1. Before the release decision, ask a native speaker, if one is available, to read only the
   priority items 1–3 above for es, pt-BR, nl and pl (about 15 strings).
2. If one confirms that a data-loss or lock text is misleading, switch to A for that locale:
   RC4 with the corrected strings.
3. Otherwise release RC3 as 1.1.0 and fix the rest in 1.1.1.

This is a recommendation. The decision is the owner's (plan A-4/D-3).
