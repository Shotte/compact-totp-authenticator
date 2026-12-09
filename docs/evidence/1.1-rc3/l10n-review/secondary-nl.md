# Secondary translation review: Dutch (nl)

**Machine-assisted secondary review by Claude, 2026-12-09. This is not a native-speaker or professional review and is not linguistic approval.**

- Input: `nl.tsv` in this folder (334 keys, RC3 texts from `src/_locales/nl/messages.json`), compared with the English source meaning and the approved German reference. Repository state at review time: branch `docs/1.1.0-release-readiness`, commit `c6d4317`.
- Ambiguous strings were checked against their use in `src/options/` and `src/popup/` (for example the `scanCap*` status words in `src/options/qr-import.js` and `src/popup/popup.js`).
- Verdicts: `ok` = no problem seen; `suspect` = concrete problem, with a suggested replacement; `human-judgment` = acceptable, a native speaker should decide.
- Nothing in `src/` or any `messages.json` was changed. The `reviewer_verdict` and `reviewer_suggestion` columns of `nl.tsv` are left for the native reviewer.
- Register: the locale consistently uses informal *je/jouw*, and buttons mostly use the infinitive ("Opslaan", "Exporteren"). That convention is assumed below.


## P1 Authentication, master password, vault unlock/lock (36 keys)

| key | nl text (RC3) | verdict | note |
|---|---|---|---|
| `lockedTitle` |  | ok |  |
| `lock` |  | ok |  |
| `errLocked` |  | ok |  |
| `autoLock` |  | ok |  |
| `idleLock` |  | ok |  |
| `idleLockMinutes` |  | ok |  |
| `idleLockNote` | Gebruikt de inactiviteitsdetectie van de browser en vereist de optionele toestemming “idle”. Of een vergrendeld scherm alleen wordt herkend, hangt af van de browser en het systeem; de tijd voor automatisch vergrendelen hierboven geldt altijd. | human-judgment | "Of een vergrendeld scherm alleen wordt herkend" can be read as "whether a locked screen is only detected" instead of "whether a locked screen by itself is detected". Suggested: "Of een vergrendeld scherm op zich al wordt herkend, hangt af van de browser en het systeem; de tijd voor automatisch vergrendelen hierboven geldt altijd." |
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

| key | nl text (RC3) | verdict | note |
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
| `vaultDamaged` | De opgeslagen gegevens zijn beschadigd en kunnen niet veilig worden hersteld. Het wachtwoord opnieuw proberen helpt niet. Herstel je 2FA-items uit een versleutelde export: verwijder CTA, installeer het opnieuw, stel een hoofdwachtwoord in en kies “Herstellen uit een versleutelde back-up”. | human-judgment | Translation is faithful. Source-level issue (affects all locales): the quoted option "Restore from an encrypted backup" does not exist verbatim in the UI; the nearest label is `restoreExportTitle` ("Herstellen: kluis vervangen door een versleutelde back-up"). Owner should decide the quoted label in en first. |
| `vaultDamagedShort` |  | ok |  |
| `restoreConfirm` |  | ok |  |
| `restoreButton` |  | ok |  |
| `restoreDone` |  | ok |  |
| `reason_confirmation` |  | ok |  |
| `exportTitle` |  | ok |  |
| `exportKind` |  | ok |  |
| `exportEncrypted` |  | ok |  |
| `exportPlain` |  | ok |  |
| `exportLegacy` |  | ok |  |
| `exportEncryptedNote` |  | ok |  |
| `exportPassword` |  | ok |  |
| `exportConfirm` |  | ok |  |
| `exportUseMaster` |  | ok |  |
| `exportPlainWarning` | Let op: dit bestand bevat alle geheime sleutels onversleuteld. Iedereen die het in handen krijgt, kan je codes genereren. Maak het alleen aan als het nodig is, bewaar het offline en verwijder het daarna. | human-judgment | "Let op:" is softer than "Warning:". Meaning is kept, but for the strongest warning in the product consider "Waarschuwing:". |
| `exportPlainConfirm` |  | ok |  |
| `legacyCompatible` |  | ok |  |
| `legacyIncompatible` |  | ok |  |
| `exportButton` |  | ok |  |
| `exporting` |  | ok |  |
| `exportDone` |  | ok |  |
| `exportPlainDone` |  | ok |  |
| `restoreExportTitle` |  | ok |  |
| `restoreExportNote` |  | ok |  |
| `exportFile` |  | ok |  |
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
| `replaceCheck` |  | ok |  |
| `replaceChecking` |  | ok |  |
| `replaceLoseIntro` |  | ok |  |
| `replaceLoseNone` |  | ok |  |
| `replaceMore` |  | ok |  |
| `replaceKeepsCopy` |  | ok |  |
| `replacing` |  | ok |  |
| `replaceDone` | Kluis vervangen: deze bevat nu de $NEW$ 2FA-items uit de back-up. Je vorige stand met $OLD$ items is versleuteld bewaard en kan hieronder worden teruggezet onder “Vorige kluisversie”. | human-judgment | "Je vorige stand" vs the section name "Vorige kluisversie" in the same sentence: two terms for one thing (see terminology: stand vs versie). |
| `replaceCancelled` |  | ok |  |
| `replaceFailed` |  | ok |  |
| `replaceConflict` |  | ok |  |
| `replaceTooMany` |  | ok |  |
| `replaceInvalidFile` |  | ok |  |
| `previousText` |  | ok |  |
| `previousTitle` |  | ok |  |
| `previousRestore` | Vorige kluis herstellen | human-judgment | Button says "Vorige kluis herstellen", the dialog it opens (`previousRestoreTitle`) says "Vorige kluisversie terugzetten?" and other texts say "terugzetten onder “Vorige kluisversie”". English differs too (restore / bring back), but one verb and one noun would be clearer, e.g. "Vorige kluisversie terugzetten". |
| `previousDiscard` |  | ok |  |
| `previousRestored` |  | ok |  |
| `previousDiscarded` |  | ok |  |
| `previousGone` |  | ok |  |
| `replaceOverwritesCopy` | Er wordt altijd precies één vorige kluisversie bewaard. De huidige van $WHEN$ wordt vervangen door je huidige stand. | suspect | "De huidige van $WHEN$ wordt vervangen door je huidige stand" uses "huidige" for both the kept copy and the live vault; in a data-loss notice this is confusing. Suggested: "Er wordt altijd precies één vorige kluisversie bewaard. De bestaande van $WHEN$ wordt vervangen door je huidige stand." |
| `changePreviousText` |  | ok |  |
| `changePreviousConfirm` |  | ok |  |
| `changePreviousNeeded` |  | ok |  |
| `replaceCheckNote` |  | ok |  |
| `replacePreviewTitle` |  | ok |  |
| `replaceCounts` | Huidig $CURRENT$ items · back-up $BACKUP$ items · in beide $BOTH$. | suspect | Grammar: "Huidig $CURRENT$ items" puts an adjective before the number without a separator. Suggested: "Huidig: $CURRENT$ items · back-up: $BACKUP$ items · in beide: $BOTH$." |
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

| key | nl text (RC3) | verdict | note |
|---|---|---|---|
| `fieldSecret` |  | ok |  |
| `fieldSecretKeep` |  | ok |  |
| `reason_secret_format` |  | ok |  |
| `secretWeak` |  | ok |  |
| `savedWeak` |  | ok |  |
| `warnShort` |  | ok |  |
| `fieldUrlHint` |  | ok |  |
| `qrIntro` |  | ok |  |
| `qrShowSecret` | Toon sleutel | suspect | Register: imperative "Toon sleutel" while other buttons use the infinitive. Suggested: "Sleutel tonen". |
| `qrHideSecret` | Verberg sleutel | suspect | Register: imperative "Verberg sleutel". Suggested: "Sleutel verbergen". |
| `reason_otpauth_secret` |  | ok |  |
| `reason_otpauth_migration` |  | ok |  |
| `scanMethodNote` |  | ok |  |
| `scanCameraNote` |  | ok |  |
| `scanCapUnknown` |  | ok |  |
| `scanCapDenied` |  | ok |  |
| `scanCapBlocked` |  | ok |  |
| `scanCameraBlocked` |  | ok |  |
| `scanCameraDenied` |  | ok |  |
| `scanCameraDeniedRetry` |  | ok |  |
| `scanScreenNote` | De schermopname legt alleen het zichtbare deel van het huidige browsertabblad vast als je deze kiest in de CTA-pop-up. Je scherm of andere apps worden nooit opgenomen. | suspect | Privacy statement reads self-contradictory: "De schermopname ..." (Dutch *schermopname* commonly means screen recording) followed by "Je scherm ... worden nooit opgenomen" (never recorded); the term clash weakens the reassurance. Suggested: "De schermafbeelding legt alleen het zichtbare deel van het huidige browsertabblad vast als je deze kiest in de CTA-pop-up. Je scherm of andere apps worden nooit opgenomen." (requires the term change in `scanMethodScreen` / `scanCapScreen`). |
| `scanMethodScreen` | Schermopname | human-judgment | "Schermopname" can suggest a screen recording (video). The feature takes one still image of the visible tab. Native speaker to choose between "Schermopname", "Schermafbeelding" or "Schermuitsnede"; apply to all screen-capture keys (see terminology). |
| `scanCapScreen` | Schermopname | human-judgment | Same term question as `scanMethodScreen`. |
| `scanUseScreen` |  | ok |  |
| `scanUseScreenSub` |  | ok |  |
| `scanCaptureHintTouch` |  | ok |  |
| `reason_screen_restricted` |  | ok |  |
| `reason_screen_unavailable` |  | ok |  |
| `scanUsePhotoSub` | Opent de camera-app (Firefox vraagt eerst: camera of media) | human-judgment | "camera of media" should match the exact wording of Firefox for Android's Dutch file-source prompt; verify on a device. |
| `scanCapScreenRecapture` |  | ok |  |
| `scanScreenNoSource` | Voor een schermgebied open je CTA op de webpagina met de QR-code: menu (⋮) → Extensies → CTA → “QR-code scannen” → “Schermgebied vastleggen”. | human-judgment | Menu path "menu (⋮) → Extensies" should match the Dutch Firefox/Chromium Android menu label; verify on a device. |

## P4 Account management actions and confirmation dialogs (43 keys)

41 keys considered fine; only `suspect` and `human-judgment` keys are listed.

| key | nl text (RC3) | verdict | note |
|---|---|---|---|
| `qrDiscarded` | Verworpen. Er is niets opgeslagen. | human-judgment | "Verworpen" (rejected, formal) is a calque of German "Verworfen". Alternatives: "Niet toegevoegd. Er is niets opgeslagen." or "Weggegooid. ...". |
| `qrPreviewTitle` | Controleer voor toevoegen | suspect | Mixed imperative + bare infinitive ("Controleer voor toevoegen") reads ungrammatical. Suggested: "Controleren vóór toevoegen" or "Controleer vóór het toevoegen". |

## P5 Remaining navigation and descriptive strings (134 keys)

132 keys considered fine; only `suspect` and `human-judgment` keys are listed.

| key | nl text (RC3) | verdict | note |
|---|---|---|---|
| `reason_digits` | cijfers moeten 6, 7 of 8 zijn | human-judgment | "cijfers moeten 6, 7 of 8 zijn" can read as "the digits must be 6, 7 or 8". Clearer: "het aantal cijfers moet 6, 7 of 8 zijn" (English has the same ambiguity). |
| `previewName3` | Placeholder Hosting met een lange naam 03 | human-judgment | Partly translated ("Placeholder Hosting met een lange naam 03"). Fictional preview name; decide whether "Placeholder" should be Dutch (e.g. "Voorbeeldhosting met een lange naam 03"). |

## Terminology consistency

| concept | term(s) used in nl | keys with variants | flag |
|---|---|---|---|
| master password | hoofdwachtwoord | consistent (23 occurrences in messages.json) | none |
| export password | exportwachtwoord | consistent (`exportPassword`, `exportConfirm`, `exportUseMaster`, `reason_export_password_same`, `reason_import_decrypt`, `restoreDecryptFailed`, `restoreExportNote`); never confused with hoofdwachtwoord | none |
| vault | kluis | consistent | none |
| 2FA entry / account | 2FA-item, item; "account" where English says account (`fieldUrlHint`, `qrAdd`, `manualTitle`, `qrDuplicate`, `reason_duplicate`) | mirrors the English source | none |
| secret key | geheime sleutel, short "sleutel" | `exportPlainWarning` renders "secrets" as "geheime sleutels" (correct) | none |
| encrypted backup / export | versleutelde back-up; versleutelde export | mirrors English backup/export split | none |
| restore | herstellen | also used for "recover" (`setupWarning`: password cannot be "hersteld"); negated, so no recovery is implied | none |
| bring back (previous state) | terugzetten (`replaceKeepsCopy`, `replaceDone`, `replaceDialogText`, `previousRestoreTitle`) vs herstellen (`previousRestore`, `previousRestored`, `previousAgeNote`) | button and its dialog use different verbs | **inconsistent** (human-judgment) |
| replace | vervangen | consistent | none |
| previous vault state | "Vorige kluisversie" (section name); "vorige kluis" (`previousRestore`, `previousRestored`); "vorige stand" (`replaceDone`); current state = "huidige stand" | versie vs stand vs kluis | **inconsistent** (human-judgment; "Vorige kluisstand" would pair with "huidige stand") |
| duplicate | duplicaat / duplicaten | consistent | none |
| auto-lock | automatisch vergrendelen; automatische vergrendeling (`lockedDuringAction`) | grammatical variants only | none |
| popup | pop-up | consistent (`rowEffectiveNote`, `contrastAdjustedDetail`, `sortNote`, `scanScreenNote`) | none |
| QR scan | QR-code scannen; tab "QR-scanner" | consistent | none |
| screen capture | Schermopname (`scanMethodScreen`, `scanCapScreen`, `scanMethodNote`, `scanScreenNote`, `scanCaptureCancelled`, `reason_screen_unavailable`, `reason_screen_expired`); "opname" (`scanCaptureWhole`, `scanCaptureAlt`, `scanCloseCapture`) | consistent, but the word suggests video recording | **term choice** (human-judgment; contradicts "nooit opgenomen" in `scanScreenNote`) |
| screen region | Schermgebied (vastleggen) | consistent (`scanUseScreen`, `scanScreenFromPopup`, `scanScreenNoSource`) | none |

Cross-references to UI labels inside quotes were checked: “Vorige kluisversie”, “Herstellen”, “Camera opnieuw proberen”, “QR-scanner”, “Foto maken”, “QR-code scannen”, “Schermgebied vastleggen” all match the label keys. Only `vaultDamaged` quotes a label that does not exist (source-level, see P2).

## Objectively validated (no human judgment needed)

Mechanically guaranteed by `scripts/check-locale.mjs`, re-run for this review on commit `c6d4317`: output `nl: 334 keys, 0 errors, 0 length warnings`. That covers: same key set as `en`, identical placeholders per key, valid JSON, no empty messages, no markup.

Placeholder use (manual read of all 31 placeholder-bearing keys): **no placeholder misuse found**. All placeholders sit in grammatically valid positions except the word-order issue in `replaceCounts` (listed in P2; the placeholders themselves are intact).

Note, not a locale defect: count messages such as `restoreExportDone`, `importDone`, `legacyCompatible` produce "1 2FA-items" for a count of 1. English has the same limitation ("1 2FA entries"); no plural forms exist in the source.

## Summary

| priority | keys | ok | suspect | human-judgment |
|---|---|---|---|---|
| P1 | 36 | 35 | 0 | 1 |
| P2 | 90 | 84 | 2 | 4 |
| P3 | 31 | 24 | 3 | 4 |
| P4 | 43 | 41 | 1 | 1 |
| P5 | 134 | 132 | 0 | 2 |
| total | 334 | 316 | 6 | 12 |

### Top 5 for the native reviewer

1. `scanScreenNote` + `scanMethodScreen`/`scanCapScreen`: "Schermopname" (recording) clashes with the privacy promise "nooit opgenomen"; choose one still-image term for all screen-capture keys.
2. `replaceOverwritesCopy`: "De huidige ... door je huidige stand" is ambiguous in a data-loss notice.
3. `idleLockNote`: "alleen" can invert the meaning of the lock-detection caveat.
4. Previous-vault terminology: "Vorige kluisversie" / "vorige kluis" / "vorige stand" and "herstellen" vs "terugzetten" between `previousRestore` and `previousRestoreTitle`.
5. `exportPlainWarning` ("Let op" vs "Waarschuwing") and the infinitive-button convention (`qrShowSecret`, `qrHideSecret`, `qrPreviewTitle`).

