# Secondary translation review: Italian (`it`)

Machine-assisted secondary review by Claude, 2026-12-09. This is not a native-speaker or professional review and is not linguistic approval.

- **Input:** `it.tsv` in this folder (334 keys, RC3 `1.0.92` text), the English source meaning, the approved German reference, `docs/evidence/1.1-c/TRANSLATION-REVIEW.md` ("Points for native-speaker review"), and `src/` for context.
- **Verdicts:** `ok` = no concrete problem seen; `suspect` = a concrete problem, with a suggested replacement; `human-judgment` = acceptable, but a native speaker should decide (style, register, idiom, length).
- **Classification** is by the English meaning. Each key is in exactly one priority. P1–P3 list every key; P4–P5 list only suspect and human-judgment keys.
- Suggested texts are proposals only. No `messages.json` was changed. A suggestion that is accepted still needs a layout check and a PR.

## P1 – Authentication, master password, vault unlock/lock

35 keys: 1 suspect, 2 human-judgment, 32 ok.

| key | verdict | note |
|---|---|---|
| `lockedTitle` | ok |  |
| `lock` | ok |  |
| `autoLock` | ok |  |
| `idleLock` | ok |  |
| `idleLockMinutes` | ok |  |
| `idleLockNote` | suspect | RC3-changed key. "Il rilevamento di uno schermo bloccato da solo" reads as "detecting a screen that locked by itself"; en means "whether a screen lock on its own is detected". Suggest: "Usa il rilevamento dell'inattività di sistema del browser e richiede l'autorizzazione facoltativa «idle». Se il solo blocco dello schermo venga rilevato dipende dal browser e dal sistema; il tempo di blocco automatico indicato sopra vale sempre." |
| `errLocked` | ok |  |
| `savedLocked` | ok |  |
| `passwordLabel` | ok | "Password principale" used consistently for the master password. |
| `unlockButton` | ok |  |
| `unlocking` | ok |  |
| `unlockFailed` | ok | No recovery or retry-forever hint; correct. |
| `notInitialized` | ok |  |
| `setupButton` | ok |  |
| `setupTitle` | ok |  |
| `setupWarning` | human-judgment | Meaning and strength correct; no recovery implied ("Non esiste alcun modo per recuperarla"). "le voci 2FA sono perse" is a literal present tense; "andranno perse" is more natural. |
| `newPassword` | ok |  |
| `confirmPassword` | ok |  |
| `passwordRules` | human-judgment | "Le frasi lunghe sono benvenute" may not be read as passphrases. Option: "Almeno 12 caratteri. Sono benvenute anche passphrase lunghe; nessuna regola sui caratteri speciali." |
| `setupDone` | ok |  |
| `changePasswordTitle` | ok |  |
| `currentPassword` | ok |  |
| `changePasswordButton` | ok |  |
| `changePasswordNote` | ok |  |
| `passwordChanged` | ok |  |
| `reason_password` | ok |  |
| `reason_password_short` | ok |  |
| `reason_password_long` | ok |  |
| `reason_password_mismatch` | ok |  |
| `reason_current_password` | ok |  |
| `reason_exists` | ok |  |
| `reason_no_vault` | ok |  |
| `lockedDuringAction` | ok |  |
| `lockedHint` | ok | Correct; "impostarne una" = set one. |
| `scanUnlockFirst` | ok |  |

## P2 – Backup, export, restore/replace/previous state, import, data-loss and delete warnings

102 keys: 1 suspect, 2 human-judgment, 99 ok.

| key | verdict | note |
|---|---|---|
| `delete` | ok |  |
| `confirmDelete` | ok |  |
| `deleted` | ok |  |
| `importTitle` | ok |  |
| `importPreviewNote` | ok | Confirmation with master password stated; nothing implied about recovery. |
| `importApply` | ok |  |
| `importCounts` | ok |  |
| `statusDuplicate` | ok |  |
| `statusNameConflict` | ok |  |
| `importDone` | ok |  |
| `importDoneSkipped` | ok |  |
| `importCancelled` | ok |  |
| `importing` | ok |  |
| `importReread` | ok |  |
| `reason_import_decrypt` | ok |  |
| `reason_import_nothing` | ok |  |
| `reason_import_too_many` | ok |  |
| `reason_file_hash` | ok |  |
| `reason_text` | ok |  |
| `errMalformed` | ok |  |
| `errUnknown` | ok |  |
| `openRecovery` | ok | "ripristino" = restore; no password recovery implied. |
| `recoverableTitle` | ok |  |
| `recoverableText` | ok |  |
| `vaultDamaged` | human-judgment | Translation correct and warning intact. It quotes «Ripristina da un backup crittografato», but no UI label has this text (the section title is `restoreExportTitle` «Ripristino: sostituire la cassaforte con un backup crittografato»). The same mismatch exists in en and de, so this is a source-level question, not an Italian error. |
| `vaultDamagedShort` | ok |  |
| `restoreConfirm` | ok |  |
| `restoreButton` | ok |  |
| `restoreDone` | ok |  |
| `reason_confirmation` | ok |  |
| `exportTitle` | ok |  |
| `exportKind` | ok |  |
| `exportEncrypted` | ok |  |
| `exportPlain` | ok |  |
| `exportLegacy` | ok |  |
| `exportEncryptedNote` | ok | Export password clearly separate from the master password. |
| `exportPassword` | ok |  |
| `exportConfirm` | ok |  |
| `exportUseMaster` | ok | Master vs export password kept distinct; "sconsigliato" correct. |
| `exportPlainWarning` | ok | Warning intact ("subito dopo" is slightly stronger than en, acceptable). |
| `exportPlainConfirm` | ok |  |
| `legacyCompatible` | ok |  |
| `legacyIncompatible` | ok |  |
| `exportButton` | ok |  |
| `exporting` | ok |  |
| `exportDone` | ok | RC3-changed key; meaning complete, including the cancelled-dialog case. |
| `exportPlainDone` | ok | RC3-changed key; meaning complete. |
| `restoreExportTitle` | ok |  |
| `restoreExportNote` | ok | Both passwords named correctly; "password principale resta invariata" correct. |
| `exportFile` | ok |  |
| `restoreExportButton` | ok |  |
| `restoreExportDone` | ok |  |
| `reason_export_password_same` | ok | Distinction kept. |
| `reason_kind` | ok |  |
| `reason_legacy_incompatible` | ok |  |
| `reason_export_verify` | ok |  |
| `reason_vault_not_empty` | ok |  |
| `restoreWrongMaster` | ok |  |
| `restoreDecryptFailed` | ok |  |
| `replaceCheck` | ok |  |
| `replaceChecking` | ok |  |
| `replaceCheckNote` | ok |  |
| `replaceVerified` | ok |  |
| `replacePreviewTitle` | ok |  |
| `replaceCounts` | suspect | "Attuale $CURRENT$ voci" is ungrammatical (singular adjective before a plural count). Suggest: "Attuali: $CURRENT$ voci · backup: $BACKUP$ voci · in entrambi: $BOTH$." |
| `restorePreviewEmpty` | ok |  |
| `replaceGainIntro` | ok |  |
| `replaceLoseIntro` | ok |  |
| `replaceLoseNone` | ok |  |
| `replaceMore` | ok |  |
| `replaceKeepsCopy` | ok | Uses «Cassaforte precedente»; see `previousTitle`. |
| `replaceOverwritesCopy` | ok | "Quello conservato del $WHEN$" disambiguates better than en. |
| `replaceNow` | ok | Drops "ora" (now); the dialog title keeps it. Fine. |
| `replaceDialogTitle` | ok |  |
| `replaceDialogText` | ok |  |
| `replaceDialogConfirm` | ok |  |
| `replacing` | ok |  |
| `replaceDone` | ok | Uses «Cassaforte precedente»; see `previousTitle`. |
| `replaceCancelled` | ok |  |
| `replaceFailed` | ok |  |
| `replaceConflict` | ok |  |
| `replaceTooMany` | ok |  |
| `replaceTooLarge` | ok |  |
| `replaceInvalidFile` | ok |  |
| `replaceExpired` | ok |  |
| `previousTitle` | human-judgment | Title and all quoted references (`replaceKeepsCopy`, `replaceDone`, `replaceDialogText`) say «Cassaforte precedente» ("previous vault"), running text says "stato precedente della cassaforte" ("previous vault state"). References and title match, so nothing is broken, but "previous vault" can suggest a second vault. Native speaker to decide whether to use "Stato precedente della cassaforte" everywhere (also `previousRestore`, `previousDiscard`, `previousRestoreTitle`); check length. |
| `previousText` | ok |  |
| `previousAgeNote` | ok |  |
| `previousRestore` | ok | Uses «Cassaforte precedente»; see `previousTitle`. |
| `previousRestoreTitle` | ok | Uses «Cassaforte precedente»; see `previousTitle`. |
| `previousRestoreText` | ok |  |
| `previousRestoreConfirm` | ok |  |
| `previousRestored` | ok |  |
| `previousDiscard` | ok | Uses «Cassaforte precedente»; see `previousTitle`. |
| `previousDiscardTitle` | ok |  |
| `previousDiscardText` | ok |  |
| `previousDiscardConfirm` | ok |  |
| `previousDiscarded` | ok |  |
| `previousGone` | ok |  |
| `changePreviousText` | ok | «Ripristina» matches `restoreExportButton`. |
| `changePreviousConfirm` | ok |  |
| `changePreviousNeeded` | ok |  |

## P3 – Permissions, privacy, security explanations (site highlighting, camera, screen capture)

43 keys: 0 suspect, 3 human-judgment, 40 ok.

| key | verdict | note |
|---|---|---|
| `extDescription` | ok | "offline" kept. |
| `fieldSecret` | ok |  |
| `fieldSecretKeep` | ok |  |
| `reason_secret_format` | ok |  |
| `secretWeak` | ok |  |
| `savedWeak` | ok |  |
| `warnShort` | ok |  |
| `fieldUrlHint` | ok | Site highlighting explained correctly. |
| `idlePermissionDenied` | ok |  |
| `qrIntro` | ok | "decodificata su questo dispositivo e non viene salvata" correct. |
| `qrShowSecret` | ok |  |
| `qrHideSecret` | ok |  |
| `qrDiscarded` | ok |  |
| `reason_otpauth_secret` | ok |  |
| `reason_otpauth_migration` | ok |  |
| `scanMethodNote` | ok |  |
| `scanMethodScreen` | ok |  |
| `scanCapScreen` | ok |  |
| `scanCapImage` | ok |  |
| `scanCapUnknown` | ok |  |
| `scanCapDenied` | ok |  |
| `scanCapRestricted` | ok |  |
| `scanCapScreenPopup` | ok |  |
| `scanCapScreenRecapture` | ok |  |
| `scanCapBlocked` | ok |  |
| `scanCameraNote` | ok |  |
| `scanCameraDenied` | ok |  |
| `scanCameraDeniedRetry` | ok |  |
| `scanCameraBlocked` | human-judgment | "fotocamera live" is an anglicism (drafting note); alternative "fotocamera in tempo reale". Keep in line with `scanCapCamera`. |
| `scanCameraCancelled` | ok |  |
| `scanUsePhotoSub` | human-judgment | Must match the Italian wording of Firefox for Android's own chooser ("fotocamera o file multimediali"); verify on a device. |
| `scanMethodAndroidNote` | ok |  |
| `scanScreenNote` | ok | Privacy statement intact ("Non registra mai lo schermo né altre app"). |
| `scanUseScreen` | ok |  |
| `scanUseScreenSub` | ok |  |
| `scanScreenFromPopup` | ok |  |
| `scanScreenNoSource` | ok |  |
| `scanScreenSourceLost` | ok |  |
| `scanCaptureHintTouch` | human-judgment | "zoomare" is colloquial; "ingrandire" is more neutral. |
| `scanCaptureCancelled` | ok |  |
| `reason_screen_unavailable` | ok |  |
| `reason_screen_restricted` | ok |  |
| `reason_screen_expired` | ok |  |

## P4 – Account management actions and confirmation dialogs

37 keys: 0 suspect, 1 human-judgment, 36 ok.

| key | verdict | note |
|---|---|---|
| `qrIssuer` | human-judgment | "Emittente" (drafting note) is correct but formal; some authenticator apps use "Servizio" or "Provider". |

Keys considered fine: 36.

## P5 – Remaining navigation and descriptive strings

117 keys: 0 suspect, 2 human-judgment, 115 ok.

| key | verdict | note |
|---|---|---|
| `scanCapCamera` | human-judgment | "Fotocamera live": see `scanCameraBlocked`. |
| `scanCaptureHint` | human-judgment | "Escape annulla": the Italian keycap reads "Esc"; "Esc per annullare" is more usual. |

Keys considered fine: 115.

## Terminology consistency

| Concept (en) | Term(s) used in it | Variants and keys | Flag |
|---|---|---|---|
| master password | password principale | none | consistent |
| export password | password di esportazione | none; always distinct from "password principale" | consistent |
| vault | cassaforte | none | consistent; the word itself is a drafting choice (human-judgment) |
| 2FA entry / account | voce 2FA; account | "account" in `extDescription`, `fieldUrlHint`, `qrAccount`, `qrAdd`, `manualTitle`, `reason_duplicate`, `qrDuplicate` | mirrors en, which also uses "account" there; no action |
| secret key | chiave segreta; chiave | short "chiave" in `fieldSecretKeep`, `qrShowSecret`, `warnShort`, `secretWeak` | mirrors en ("key"); fine |
| encrypted backup / export | backup crittografato; esportazione crittografata | "esportazione crittografata" in `vaultDamaged`, `vaultDamagedShort`, `exportDone` | mirrors en ("encrypted export" vs "encrypted backup"); fine |
| restore | ripristinare / ripristino | "Ripristina" also for `resetAppearance`, `scanCaptureReset` (reset) | acceptable, different context |
| replace | sostituire / sostituzione | none | consistent |
| previous vault state | stato precedente della cassaforte; **Cassaforte precedente** | short form in `previousTitle`, `previousRestore`, `previousDiscard`, `previousRestoreTitle`, `replaceKeepsCopy`, `replaceDone`, `replaceDialogText` | **flag**: two forms (see `previousTitle`) |
| bring back (previous state) | recuperare | same verb as password "recuperarla" in `setupWarning` | different contexts; no confusion expected |
| duplicate | duplicato | none | consistent |
| auto-lock | blocco automatico | none | consistent |
| popup | popup | none | consistent |
| QR scan | scansione / scansionare; Scanner QR (tab) | `scanQr` "Scansiona QR" vs `scanChooserTitle` "Scansione codice QR" | acceptable; quoted references to «Scansiona QR» match `scanQr` |
| screen capture / screenshot | cattura schermo / screenshot | none | consistent and clearly separated |
| screen region | area dello schermo | none | consistent; quoted «Cattura un'area dello schermo» matches `scanUseScreen` |

Register: impersonal infinitive for instructions ("Sbloccare…", "Scegliere…") and 2nd-person imperative for buttons ("Sblocca", "Esporta"). This is the usual Italian UI convention and is applied consistently.

## Objectively validated (no human judgment needed)

`node scripts/check-locale.mjs it`, run 2026-12-09 for this review:

```
it: 334 keys, 0 errors, 0 length warnings
```

This script mechanically guarantees, for `src/_locales/it/messages.json`: the file is valid JSON; it has exactly the 334 keys of `en` (none missing, none extra); no message is empty; every placeholder token (`$NAME$`, `$COUNT$`, …) and the `placeholders` definitions match `en`; there is no HTML or other markup. These points need no human review.

Independent cross-check for this review: for every row of `it.tsv`, each `$TOKEN$` of the English text occurs in the it text with the same total count (awk script over the TSV): **0 differences**.

Placeholder use in context (reading each sentence that contains a placeholder): **no placeholder misuse found.** `$WHEN$` is filled with `Date.toLocaleString(uiLanguage())` (`src/options/options.js` line 624), so the preposition before it works with a date-time value. The only grammar problem near placeholders is `replaceCounts` (adjective/number agreement around `$CURRENT$`), listed under P2; the tokens themselves are used correctly.

Not checked mechanically and therefore listed above for people: meaning, register, terminology, the native UI wording of Firefox for Android (`scanUsePhotoSub`), and the rendered length of every label (`not_tested` on device for this review).

## Summary

| Priority | keys | suspect | human-judgment | ok |
|---|---|---|---|---|
| P1 | 35 | 1 | 2 | 32 |
| P2 | 102 | 1 | 2 | 99 |
| P3 | 43 | 0 | 3 | 40 |
| P4 | 37 | 0 | 1 | 36 |
| P5 | 117 | 0 | 2 | 115 |
| total | 334 | 2 | 10 | 322 |

**Top 5 for the native reviewer**

1. `idleLockNote` (RC3-changed): ambiguous "schermo bloccato da solo"; suggested rewrite above.
2. `previousTitle` and its quoted references: «Cassaforte precedente» vs "stato precedente della cassaforte"; decide one term.
3. `replaceCounts`: "Attuale $CURRENT$ voci" agreement error.
4. `setupWarning`: confirm tone of the no-recovery warning ("sono perse" vs "andranno perse").
5. `scanUsePhotoSub`: match Firefox for Android's Italian chooser on a device.

No P1–P3 text was found that suggests password recovery, cloud or sync, that weakens a warning, or that confuses the master password with the export password.
