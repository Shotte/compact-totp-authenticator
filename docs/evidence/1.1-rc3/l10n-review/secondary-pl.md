# Secondary translation review: Polish (pl)

**Machine-assisted secondary review by Claude, 2026-12-09. This is not a native-speaker or professional review and is not linguistic approval.**

- Input: `pl.tsv` in this folder (334 keys, RC3 texts from `src/_locales/pl/messages.json`), compared with the English source meaning and the approved German reference. Repository state at review time: branch `docs/1.1.0-release-readiness`, commit `c6d4317`.
- Ambiguous strings were checked against their use in `src/options/` and `src/popup/` (for example the `scanCap*` status words in `src/options/qr-import.js` and `src/popup/popup.js`).
- Verdicts: `ok` = no problem seen; `suspect` = concrete problem, with a suggested replacement; `human-judgment` = acceptable, a native speaker should decide.
- Nothing in `src/` or any `messages.json` was changed. The `reviewer_verdict` and `reviewer_suggestion` columns of `pl.tsv` are left for the native reviewer.
- Register: informal *ty* forms with capitalised courtesy pronouns ("Twoje", "Twój", "Twoją") throughout; buttons in the imperative ("Zapisz", "Eksportuj"). Both are consistent; whether to keep the capitalised "Twój" in UI text is a style decision for the native reviewer.
- Counts use the number-neutral pattern "(liczba: $COUNT$)" / "wpisy: $COUNT$", which avoids Polish plural agreement errors for any number.


## P1 Authentication, master password, vault unlock/lock (36 keys)

| key | pl text (RC3) | verdict | note |
|---|---|---|---|
| `lockedTitle` | Zablokowano | human-judgment | "Zablokowano" is an impersonal past ("it was locked"), while the title describes a state. Consider "Zablokowane" or "Sejf zablokowany" (also affects `errLocked` "Zablokowano. Odblokuj."). |
| `lock` |  | ok |  |
| `errLocked` |  | ok |  |
| `autoLock` | Automatyczna blokada po (minutach) | human-judgment | "po (minutach)" vs "(minuty)" in `idleLockMinutes` and "(sekundy)" in `fieldPeriod`. Consider "Automatyczna blokada po (min)" or "Czas do automatycznej blokady (minuty)". |
| `idleLock` |  | ok |  |
| `idleLockMinutes` |  | ok |  |
| `idleLockNote` |  | ok |  |
| `idlePermissionDenied` |  | ok |  |
| `savedLocked` |  | ok |  |
| `passwordLabel` |  | ok |  |
| `unlockButton` |  | ok |  |
| `unlocking` |  | ok |  |
| `unlockFailed` |  | ok |  |
| `notInitialized` |  | ok |  |
| `setupButton` |  | ok |  |
| `setupTitle` |  | ok |  |
| `setupWarning` |  | ok |  |
| `newPassword` |  | ok |  |
| `confirmPassword` |  | ok |  |
| `passwordRules` |  | ok |  |
| `setupDone` |  | ok |  |
| `changePasswordTitle` |  | ok |  |
| `currentPassword` |  | ok |  |
| `changePasswordButton` |  | ok |  |
| `changePasswordNote` |  | ok |  |
| `passwordChanged` |  | ok |  |
| `reason_password` |  | ok |  |
| `reason_password_short` |  | ok |  |
| `reason_password_long` |  | ok |  |
| `reason_password_mismatch` |  | ok |  |
| `reason_current_password` |  | ok |  |
| `reason_exists` |  | ok |  |
| `reason_no_vault` |  | ok |  |
| `lockedDuringAction` |  | ok |  |
| `lockedHint` |  | ok |  |
| `scanUnlockFirst` |  | ok |  |

## P2 Backup, export, restore/replace/previous state, import, data-loss and delete warnings (90 keys)

| key | pl text (RC3) | verdict | note |
|---|---|---|---|
| `delete` |  | ok |  |
| `confirmDelete` |  | ok |  |
| `deleted` |  | ok |  |
| `importTitle` |  | ok |  |
| `importPreviewNote` |  | ok |  |
| `importDone` |  | ok |  |
| `importDoneSkipped` |  | ok |  |
| `importCancelled` |  | ok |  |
| `openRecovery` |  | ok |  |
| `recoverableTitle` |  | ok |  |
| `recoverableText` |  | ok |  |
| `vaultDamaged` | Zapisane dane są uszkodzone i nie można ich bezpiecznie przywrócić. Ponowne wpisanie hasła nie pomoże. Przywróć wpisy 2FA z zaszyfrowanego eksportu: usuń CTA, zainstaluj je ponownie, ustaw hasło główne i wybierz „Przywróć z zaszyfrowanej kopii zapasowej”. | human-judgment | Translation is faithful. Source-level issue (affects all locales): the quoted option "Restore from an encrypted backup" does not exist verbatim in the UI; the nearest label is `restoreExportTitle` ("Przywracanie: zastąp sejf zaszyfrowaną kopią zapasową"). Owner should decide the quoted label in en first. |
| `vaultDamagedShort` |  | ok |  |
| `restoreConfirm` |  | ok |  |
| `restoreButton` | Przywróć kopię | human-judgment | "Przywróć kopię" shortens "kopia zapasowa" to "kopia", the same word used for the kept encrypted copy of the previous state (`replaceLoseIntro` "zachowanej kopii", `previousDiscardText`). Prefer "Przywróć kopię zapasową" if the layout allows. |
| `restoreDone` |  | ok |  |
| `reason_confirmation` |  | ok |  |
| `exportTitle` |  | ok |  |
| `exportKind` |  | ok |  |
| `exportEncrypted` | Zaszyfrowana kopia zapasowa CTA (zalecane) | human-judgment | Agreement: feminine noun "kopia zapasowa" with neuter "(zalecane)". Common as a generic UI tag, but "(zalecana)" agrees. |
| `exportPlain` |  | ok |  |
| `exportLegacy` |  | ok |  |
| `exportEncryptedNote` |  | ok |  |
| `exportPassword` |  | ok |  |
| `exportConfirm` |  | ok |  |
| `exportUseMaster` |  | ok |  |
| `exportPlainWarning` |  | ok |  |
| `exportPlainConfirm` |  | ok |  |
| `legacyCompatible` |  | ok |  |
| `legacyIncompatible` |  | ok |  |
| `exportButton` |  | ok |  |
| `exporting` |  | ok |  |
| `exportDone` |  | ok |  |
| `exportPlainDone` |  | ok |  |
| `restoreExportTitle` |  | ok |  |
| `restoreExportNote` |  | ok |  |
| `exportFile` | Plik kopii | human-judgment | "Plik kopii" is truncated. Prefer "Plik kopii zapasowej" (field label, length likely fine). |
| `restoreExportButton` |  | ok |  |
| `restoreExportDone` |  | ok |  |
| `reason_export_password_same` |  | ok |  |
| `reason_kind` |  | ok |  |
| `reason_legacy_incompatible` |  | ok |  |
| `reason_export_verify` |  | ok |  |
| `reason_vault_not_empty` |  | ok |  |
| `reason_import_decrypt` |  | ok |  |
| `restoreWrongMaster` |  | ok |  |
| `restoreDecryptFailed` |  | ok |  |
| `replaceCheck` | Sprawdź kopię | human-judgment | Same "kopia" ambiguity as `restoreButton`. Prefer "Sprawdź kopię zapasową" if it fits. |
| `replaceChecking` |  | ok |  |
| `replaceLoseIntro` |  | ok |  |
| `replaceLoseNone` |  | ok |  |
| `replaceMore` |  | ok |  |
| `replaceKeepsCopy` |  | ok |  |
| `replacing` |  | ok |  |
| `replaceDone` |  | ok |  |
| `replaceCancelled` |  | ok |  |
| `replaceFailed` |  | ok |  |
| `replaceConflict` |  | ok |  |
| `replaceTooMany` |  | ok |  |
| `replaceInvalidFile` |  | ok |  |
| `previousText` |  | ok |  |
| `previousTitle` |  | ok |  |
| `previousRestore` |  | ok |  |
| `previousDiscard` |  | ok |  |
| `previousRestored` |  | ok |  |
| `previousDiscarded` |  | ok |  |
| `previousGone` |  | ok |  |
| `replaceOverwritesCopy` | Zawsze przechowywany jest dokładnie jeden poprzedni stan sejfu. Obecny, z $WHEN$, zostanie zastąpiony Twoim bieżącym stanem. | human-judgment | "Obecny, z $WHEN$, zostanie zastąpiony Twoim bieżącym stanem" uses obecny/bieżący for two different things (kept copy vs live vault). Clearer: "Dotychczasowy (z $WHEN$) zostanie zastąpiony Twoim bieżącym stanem." |
| `changePreviousText` | Ma znaczenie tylko przy zmianie hasła głównego: poprzedni stan sejfu z $WHEN$ jest zaszyfrowany Twoim obecnym hasłem głównym i zostałby usunięty podczas zmiany. Jeśli nadal go potrzebujesz, najpierw przywróć go w sekcji „Przywróć” lub wyeksportuj swoje wpisy. | suspect | Quoted UI reference „Przywróć” matches the button `restoreExportButton`, but the English/German reference is the Restore section, whose heading in pl is "Przywracanie: ..." (`restoreExportTitle`). Suggested: "... najpierw przywróć go w sekcji „Przywracanie” lub wyeksportuj swoje wpisy." |
| `changePreviousConfirm` |  | ok |  |
| `changePreviousNeeded` |  | ok |  |
| `replaceCheckNote` |  | ok |  |
| `replacePreviewTitle` |  | ok |  |
| `replaceCounts` |  | ok |  |
| `restorePreviewEmpty` |  | ok |  |
| `replaceGainIntro` |  | ok |  |
| `replaceNow` |  | ok |  |
| `replaceDialogTitle` |  | ok |  |
| `replaceDialogText` |  | ok |  |
| `replaceDialogConfirm` |  | ok |  |
| `replaceExpired` |  | ok |  |
| `replaceTooLarge` |  | ok |  |
| `previousRestoreTitle` |  | ok |  |
| `previousRestoreText` |  | ok |  |
| `previousRestoreConfirm` |  | ok |  |
| `previousDiscardTitle` |  | ok |  |
| `previousDiscardText` |  | ok |  |
| `previousDiscardConfirm` |  | ok |  |
| `replaceVerified` |  | ok |  |
| `previousAgeNote` |  | ok |  |

## P3 Permissions, privacy, security explanations (31 keys)

| key | pl text (RC3) | verdict | note |
|---|---|---|---|
| `fieldSecret` |  | ok |  |
| `fieldSecretKeep` |  | ok |  |
| `reason_secret_format` |  | ok |  |
| `secretWeak` |  | ok |  |
| `savedWeak` |  | ok |  |
| `warnShort` |  | ok |  |
| `fieldUrlHint` |  | ok |  |
| `qrIntro` |  | ok |  |
| `qrShowSecret` |  | ok |  |
| `qrHideSecret` |  | ok |  |
| `reason_otpauth_secret` |  | ok |  |
| `reason_otpauth_migration` |  | ok |  |
| `scanMethodNote` |  | ok |  |
| `scanCameraNote` |  | ok |  |
| `scanCapUnknown` | dostępne (przeglądarka zapyta o zgodę) | human-judgment | Status word shown after labels of different gender (`scanCapCamera` "Kamera na żywo" f., `scanCapScreen` "Wycinek ekranu" m., `scanCapImage` "Obraz ..." m., `scanCapLink` "Link ..." m.; see `showCapabilities()` in `src/options/qr-import.js`). One shared string cannot agree with all; neuter "dostępne" reads as a neutral status. Native speaker to accept or rephrase (e.g. agree with an implied "metoda": "dostępna"). |
| `scanCapDenied` | odmówiono zgody | human-judgment | Permission is "zgoda" here and in `scanCapUnknown`, but "uprawnienie" in `idleLockNote`, `idlePermissionDenied` and `reason_screen_restricted`. Browser permission prompts in Polish use "uprawnienie"/"zezwolenie"; consider "odmówiono uprawnienia" for consistency. |
| `scanCapBlocked` | zablokowane przez tę przeglądarkę dla rozszerzeń (użyj zdjęcia z aplikacji aparatu) | human-judgment | Status word shown after labels of different gender (`scanCapCamera` "Kamera na żywo" f., `scanCapScreen` "Wycinek ekranu" m., `scanCapImage` "Obraz ..." m., `scanCapLink` "Link ..." m.; see `showCapabilities()` in `src/options/qr-import.js`). One shared string cannot agree with all; neuter "zablokowane" reads as a neutral status. Native speaker to accept or rephrase (e.g. agree with an implied "metoda": "zablokowana"). |
| `scanCameraBlocked` |  | ok |  |
| `scanCameraDenied` |  | ok |  |
| `scanCameraDeniedRetry` |  | ok |  |
| `scanScreenNote` |  | ok |  |
| `scanMethodScreen` | Wycinek ekranu | human-judgment | "Wycinek ekranu" (screen excerpt) is used for the method, while related keys say "przechwytywanie ekranu" (`reason_screen_unavailable`, `scanCloseCapture`) or "obraz" (`scanCaptureWhole`, `scanCaptureAlt`). All are understandable; native speaker to pick one family (see terminology). Same for `scanCapScreen`. |
| `scanCapScreen` |  | ok |  |
| `scanUseScreen` |  | ok |  |
| `scanUseScreenSub` |  | ok |  |
| `scanCaptureHintTouch` |  | ok |  |
| `reason_screen_restricted` |  | ok |  |
| `reason_screen_unavailable` |  | ok |  |
| `scanUsePhotoSub` | Otwiera aplikację aparatu (Firefox najpierw zapyta: aparat czy multimedia) | human-judgment | "aparat czy multimedia" should match the exact wording of Firefox for Android's Polish file-source prompt; verify on a device. |
| `scanCapScreenRecapture` |  | ok |  |
| `scanScreenNoSource` | Aby zaznaczyć obszar ekranu, otwórz CTA na stronie internetowej z kodem QR: menu (⋮) → Rozszerzenia → CTA → „Skanuj kod QR” → „Zaznacz obszar ekranu”. | human-judgment | Menu path "menu (⋮) → Rozszerzenia" should match the Polish Firefox/Chromium Android menu label; verify on a device. |

## P4 Account management actions and confirmation dialogs (43 keys)

43 keys considered fine; only `suspect` and `human-judgment` keys are listed.

No keys to list.

## P5 Remaining navigation and descriptive strings (134 keys)

129 keys considered fine; only `suspect` and `human-judgment` keys are listed.

| key | pl text (RC3) | verdict | note |
|---|---|---|---|
| `previewName2` | Demo Chmura 02 | human-judgment | Fictional preview name: word order and capitals differ from `previewName1` "Poczta demo 01". E.g. "Chmura demo 02". |
| `previewName3` | Hosting zastępczy z długą nazwą 03 | human-judgment | "Hosting zastępczy" means "substitute/replacement hosting", not "placeholder". Fictional name only; e.g. "Przykładowy hosting z długą nazwą 03". |
| `scanCapAvailable` | dostępne | human-judgment | Status word shown after labels of different gender (`scanCapCamera` "Kamera na żywo" f., `scanCapScreen` "Wycinek ekranu" m., `scanCapImage` "Obraz ..." m., `scanCapLink` "Link ..." m.; see `showCapabilities()` in `src/options/qr-import.js`). One shared string cannot agree with all; neuter "dostępne" reads as a neutral status. Native speaker to accept or rephrase (e.g. agree with an implied "metoda": "dostępna"). |
| `scanCapUnavailable` | niedostępne na tym urządzeniu lub w tej przeglądarce | human-judgment | Status word shown after labels of different gender (`scanCapCamera` "Kamera na żywo" f., `scanCapScreen` "Wycinek ekranu" m., `scanCapImage` "Obraz ..." m., `scanCapLink` "Link ..." m.; see `showCapabilities()` in `src/options/qr-import.js`). One shared string cannot agree with all; neuter "niedostępne" reads as a neutral status. Native speaker to accept or rephrase (e.g. agree with an implied "metoda": "niedostępna"). |
| `scanCaptureCancelled` | Anulowano wycinek ekranu. Nic nie zostało zapisane. | human-judgment | "Anulowano wycinek ekranu" ("cancelled the screen excerpt") is slightly odd; "Anulowano przechwytywanie ekranu." names the action. |

## Terminology consistency

| concept | term(s) used in pl | keys with variants | flag |
|---|---|---|---|
| master password | hasło główne | consistent (22 occurrences in messages.json) | none |
| export password | hasło eksportu | consistent (`exportPassword`, `exportConfirm`, `exportUseMaster`, `reason_export_password_same`, `reason_import_decrypt`, `restoreDecryptFailed`, `restoreExportNote`); never confused with hasło główne | none |
| current (password/state) | bieżący (`currentPassword`, `reason_current_password`, `restoreExportNote`, `replaceDialogText`) vs obecny (`changePreviousText`, `replaceOverwritesCopy`) | mostly synonyms; ambiguous only in `replaceOverwritesCopy` | minor (human-judgment) |
| vault | sejf | consistent | none |
| 2FA entry / account | wpis 2FA, wpis; "konto" where English says account (`fieldUrlHint`, `qrAdd`, `manualTitle`, `qrDuplicate`, `reason_duplicate`) | mirrors the English source | none |
| secret key | klucz tajny, short "klucz" | consistent | none |
| encrypted backup / export | zaszyfrowana kopia zapasowa; zaszyfrowany eksport; short "kopia" (`restoreButton`, `replaceCheck`, `exportFile`) | short "kopia" collides with the kept "zaszyfrowana kopia" of the previous state | **ambiguous** (human-judgment) |
| restore / bring back | przywróć / przywracanie for both | consistent | none |
| replace | zastąp / zastąpienie | consistent | none |
| previous vault state | Poprzedni stan sejfu; "poprzedni sejf" in `previousRestore`, `previousRestored` (mirrors English "previous vault") | mirrors source | none |
| duplicate | duplikat / duplikaty | consistent | none |
| auto-lock | automatyczna blokada | consistent | none |
| popup | okno podręczne | consistent (`rowEffectiveNote`, `contrastAdjustedDetail`, `sortNote`, `scanScreenNote`) | none |
| QR scan | Skanuj kod QR; tab "Skaner QR" | consistent | none |
| screen capture | wycinek ekranu (`scanMethodScreen`, `scanCapScreen`, `scanMethodNote`, `scanScreenNote`, `scanCaptureCancelled`, `reason_screen_expired`); przechwytywanie / przechwycić (`reason_screen_unavailable`, `reason_screen_restricted`, `scanCloseCapture`, `scanCaptureHintTouch`, `scanScreenCapturing`, `scanScreenSourceLost`, `scanCapScreenRecapture`); obraz (`scanCaptureWhole`, `scanCaptureAlt`, `scanNoQrInSelection`) | three terms | **inconsistent** (human-judgment) |
| screen region | Zaznacz obszar ekranu | consistent (`scanUseScreen`, `scanScreenFromPopup`, `scanScreenNoSource`) | none |
| permission | uprawnienie (`idleLockNote`, `idlePermissionDenied`, `reason_screen_restricted`) vs zgoda (`scanCapUnknown`, `scanCapDenied`) | two terms | **inconsistent** (human-judgment) |
| camera | kamera (live camera) vs aparat (camera app) | deliberate and correct distinction | none |

Cross-references to UI labels inside quotes were checked: „Poprzedni stan sejfu”, „Spróbuj ponownie z kamerą”, „Skaner QR”, „Zrób zdjęcie”, „Skanuj kod QR”, „Zaznacz obszar ekranu” match their label keys. Mismatches: `changePreviousText` („Przywróć” vs section „Przywracanie”, P2 suspect) and `vaultDamaged` (source-level, see P2).

## Objectively validated (no human judgment needed)

Mechanically guaranteed by `scripts/check-locale.mjs`, re-run for this review on commit `c6d4317`: output `pl: 334 keys, 0 errors, 0 length warnings`. That covers: same key set as `en`, identical placeholders per key, valid JSON, no empty messages, no markup.

Placeholder use (manual read of all 31 placeholder-bearing keys): **no placeholder misuse found**. Number placeholders are wrapped in number-neutral constructions ("(liczba: $COUNT$)", "wpisy: $OLD$", "Nowe: $NEW$"), so no Polish plural/case agreement depends on the value. `$WHEN$` follows "z" ("z $WHEN$"), which works with a numeric date/time.

## Summary

| priority | keys | ok | suspect | human-judgment |
|---|---|---|---|---|
| P1 | 36 | 34 | 0 | 2 |
| P2 | 90 | 83 | 1 | 6 |
| P3 | 31 | 25 | 0 | 6 |
| P4 | 43 | 43 | 0 | 0 |
| P5 | 134 | 129 | 0 | 5 |
| total | 334 | 314 | 1 | 19 |

### Top 5 for the native reviewer

1. `changePreviousText`: quoted reference „Przywróć” should point to the section „Przywracanie” (data-loss guidance before a password change).
2. "kopia" ambiguity: `restoreButton`, `replaceCheck`, `exportFile` shorten "kopia zapasowa" to "kopia", the same word as the kept copy of the previous state.
3. Screen-capture and permission terms: wycinek / przechwytywanie / obraz, and uprawnienie vs zgoda.
4. `scanCap*` status words (`scanCapAvailable`, `scanCapUnavailable`, `scanCapUnknown`, `scanCapBlocked`): neuter forms after labels of different gender.
5. `lockedTitle` / `errLocked` "Zablokowano" (event) vs a state title, and `replaceOverwritesCopy` obecny/bieżący.

