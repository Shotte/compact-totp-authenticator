# R1.7 translations: draft status and review needs (2026-12-04)

**Status:**
- fr, es, it, pt-BR, nl and pl are **machine-drafted translations** of the canonical English
  `src/_locales/en/messages.json` (333 keys including the four R1.9 keys).
- They are **not** professionally or natively verified.
- de and en are unchanged apart from the four new R1.9 keys.
- **Update 2026-12-09 (RC3):**
  - The technical audit was re-run: 334 keys, 0 errors in every locale.
  - The owner's manual UI checks covered fr, pt-BR, it and pl.
  - The native-speaker review package is in [../1.1-rc3/l10n-review/](../1.1-rc3/l10n-review/).
  - Status by locale: `docs/RELEASE-DECISION-1.1.0.md` §4.

## Automated checks (PASS)

| Check | Tool | Result |
|---|---|---|
| Valid JSON, identical keys and order, identical placeholder definitions, identical `$NAME$` / `$1` tokens, no empty message | `node scripts/check-locale.mjs <locale>` | 0 errors for all six |
| Same keys and placeholders in every locale directory; every referenced key exists | `test/static.test.mjs` | PASS |
| Every selectable language has a directory, and every directory is selectable | `test/i18n.test.mjs` | PASS |
| No markup, URL or `javascript:` in any new message | ad-hoc scan (this document) | none found |
| Short labels (en ≤ 30 characters) at most 1.6 × en | `check-locale.mjs` | es 1 warning (`exportPassword`), pt-BR 1 (`reason_kind`); the rest 0. German has 7 such labels and is the approved width benchmark |

## Popup width: labels longer than German by more than 20 %

The popup is the narrowest surface: 360 px on Android, and the Firefox desktop popup. German is the
approved, device-tested benchmark.

| Locale | Labels | Note |
|---|---|---|
| fr | 0 | — |
| es | `scanUseCameraSub` (35 vs 23) | A subtitle line in the scan chooser. It wraps to two lines |
| it | `passwordLabel` (19 vs 15), `scanChooserTitle` (19 vs 15), `scanUseCameraSub` (35), `scanUseImage` (18 vs 14) | Buttons use the imperative, the usual Italian UI convention. Check the chooser on the device |
| pt-BR | `scanUseCameraSub` (34), `scanUseImage` (19 vs 14), `scanUseImageSub` (49 vs 37) | Chooser rows wrap. Check on the device |
| nl | 0 | — |
| pl | `scanUseCameraSub` (29 vs 23) | Subtitle |

**Spot check B-5** (`docs/PLAN-1.1-RELEASE.md`), automated on 2026-12-04 with
`test/browser/locale-layout.mjs`.
- **Setup:** Firefox 161 desktop on Windows, all 8 languages, 21 views each:
  - the popup (locked, list, scan chooser) at the desktop width and in the Android layout at 360 and 320 px;
  - the options page with every tab at 1024, 414 and 360 px.
- **Measured:** page overflow, clipped text, elements past the viewport.
- **Result:** **no finding beyond the German baseline in any language.** German's own 13 findings are intended truncations:
  - long account names and `previewName3`, which shorten with an ellipsis;
  - `passwordLabel`, `colActions` and `scanPreferredMethod`, which are clipped at their fixed widths, as in the approved German UI.
- **One defect fixed:** the short sample name `previewName1` was truncated in es, fr, it and pl. It is now shortened to at most the German length.
- **Data:** [locale-layout-win32.json](locale-layout-win32.json).
- **Limits:**
  - The Android layout is emulated through `data-platform` in desktop Firefox. The real device (font scaling, S24 Ultra width) is still a manual check.
  - Line wrapping that stays inside its box is not flagged, so a two-line chooser subtitle is accepted.

## Large text in every language (G-13, 2026-12-05)

**Setup:** `test/browser/options-scale.mjs --lang <locale>` for all 8 languages.
- Text-only zoom at 100 % and 200 %;
- 412, 360, 320 and 280 CSS px;
- Android and desktop layout of the settings page.

Data: [reflow/](reflow/).

**Result:**
- **Every language passes the gate** (Android layout, 320 px and wider).
- 127 of 128 combinations are fully clean.

**One informational finding:** nl, desktop layout, 280 px at 200 % text. The table buttons
("Bewerken", "Verwijderen") reach past the page. It is outside the gate: the desktop page is not a
narrow-screen target, and Android shows the account table differently.

## Security wording review (2026-12-04, independent read of all six drafts)

| Check | Result |
|---|---|
| Password recovery or cloud/sync suggested | none |
| Warning weakened or meaning inverted | none |
| Unsupported claims added | none |

**Fixed:**

| Locale | Key | Before | After | Why |
|---|---|---|---|---|
| es | `exportConfirm` | "Repetir contraseña" | "Repetir contraseña de exportación" | which password was unclear |
| es | `confirmPassword` | – | "Repetir nueva contraseña maestra" | "new" was missing |
| fr | `openRecovery` | "Restaurer dans les paramètres" | "Ouvrir la restauration dans les paramètres" | it sounded like a restore action |
| es | `previousTitle` | – | "Estado anterior de la bóveda" | consistent with the texts that refer to it |

## Points for native-speaker review (from the drafting notes)

| Locale | Terminology to confirm | Other points |
|---|---|---|
| fr | mot de passe principal, coffre, entrées 2FA, clé secrète, sauvegarde chiffrée, mot de passe d'export, doublon, verrouillage automatique | "fenêtre popup"; "Échap" vs "Escape" in `scanCaptureHint`; `scanUsePhotoSub` should match Firefox Android's own French prompt; shortened buttons (`restoreButton`, `replaceCheck`, `exportFile`, `replaceNow`) |
| es | contraseña maestra, bóveda, copia de seguridad, contraseña de exportación, clave secreta, bloqueo automático | usted register; `decimalSep` ","; «» quotes; shortened `reason_*` texts; "popup" kept |
| it | password principale, cassaforte, voci 2FA, chiave segreta, backup, ripristinare | Imperative buttons; «Ripristina» references in long texts; "Emittente", "Fotocamera live" |
| pt-BR | senha mestra, cofre, entrada 2FA, chave secreta, backup, duplicata | "Excluir de vez" strength; "Captura de tela" for both screenshot and screen capture; "Leitor QR" tab |
| nl | hoofdwachtwoord, kluis, 2FA-item, back-up, herstellen / terugzetten | "Vorige kluisversie"; imperative "Toon/Verberg" vs infinitive elsewhere; `previewName*` partly translated |
| pl | hasło główne, sejf, kopia zapasowa, klucz tajny, hasło eksportu, wpisy 2FA | Number-neutral forms ("liczba: $COUNT$"); "okno podręczne" for popup; gender agreement of `scanCap*` status words; Firefox Android wording ("Rozszerzenia", "aparat czy multimedia") |

**Common to all:**
- Security wording must not suggest password recovery or cloud sync. The drafts were instructed
  to avoid this.
- A reviewer should confirm `masterHint`, `vaultDamaged`, `forgotPassword`-type texts, and the
  export, restore and delete confirmations in every language.
