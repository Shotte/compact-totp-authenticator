# Secondary translation review: Brazilian Portuguese (`pt_BR`)

Machine-assisted secondary review by Claude, 2026-12-09. This is not a native-speaker or professional review and is not linguistic approval.

- **Input:** `pt_BR.tsv` in this folder (334 keys, RC3 `1.0.92` text), the English source meaning, the approved German reference, `docs/evidence/1.1-c/TRANSLATION-REVIEW.md` ("Points for native-speaker review"), and `src/` for context.
- **Verdicts:** `ok` = no concrete problem seen; `suspect` = a concrete problem, with a suggested replacement; `human-judgment` = acceptable, but a native speaker should decide (style, register, idiom, length).
- **Classification** is by the English meaning. Each key is in exactly one priority. P1–P3 list every key; P4–P5 list only suspect and human-judgment keys.
- Suggested texts are proposals only. No `messages.json` was changed. A suggestion that is accepted still needs a layout check and a PR.

## P1 – Authentication, master password, vault unlock/lock

35 keys: 2 suspect, 0 human-judgment, 33 ok.

| key | verdict | note |
|---|---|---|
| `lockedTitle` | ok |  |
| `lock` | ok |  |
| `autoLock` | suspect | "Bloquear após (minutos)" drops "automatic"; next to `idleLock` ("Bloquear também…") it no longer names the setting, and the term "bloqueio automático" used in `idleLockNote` and `lockedDuringAction` ("the auto-lock time above") has no visible anchor. Suggest: "Bloqueio automático após (minutos)". |
| `idleLock` | ok |  |
| `idleLockMinutes` | ok |  |
| `idleLockNote` | suspect | RC3-changed key. "A detecção de uma tela bloqueada por si só" reads as "a screen locked by itself"; en means "whether a screen lock on its own is detected". "detecção de inatividade do sistema no navegador" is also slightly off. Suggest: "Usa a detecção de inatividade do sistema fornecida pelo navegador e requer a permissão opcional “idle”. Se apenas o bloqueio da tela é detectado depende do navegador e do sistema; o tempo de bloqueio automático acima sempre se aplica." |
| `errLocked` | ok |  |
| `savedLocked` | ok |  |
| `passwordLabel` | ok | "Senha mestra" used consistently. |
| `unlockButton` | ok |  |
| `unlocking` | ok |  |
| `unlockFailed` | ok | Correct. |
| `notInitialized` | ok |  |
| `setupButton` | ok |  |
| `setupTitle` | ok |  |
| `setupWarning` | ok | No recovery implied ("Não há como recuperá-la"); warning strength kept. |
| `newPassword` | ok |  |
| `confirmPassword` | ok |  |
| `passwordRules` | ok |  |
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
| `lockedHint` | ok |  |
| `scanUnlockFirst` | ok |  |

## P2 – Backup, export, restore/replace/previous state, import, data-loss and delete warnings

102 keys: 2 suspect, 3 human-judgment, 97 ok.

| key | verdict | note |
|---|---|---|
| `delete` | ok |  |
| `confirmDelete` | ok |  |
| `deleted` | ok |  |
| `importTitle` | ok |  |
| `importPreviewNote` | ok |  |
| `importApply` | ok |  |
| `importCounts` | ok |  |
| `statusDuplicate` | human-judgment | "Duplicata" is the proposed term (also `importCounts`, `importPreviewNote`, `reason_import_nothing`), but in Brazil "duplicata" is also a commercial bill. "Duplicado" / "entrada duplicada" may read more clearly. Native speaker to decide; apply to all four keys. |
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
| `openRecovery` | ok | "recuperação" refers to the damaged-vault restore, as in en; no password recovery implied. |
| `recoverableTitle` | ok |  |
| `recoverableText` | ok |  |
| `vaultDamaged` | human-judgment | Translation correct and warning intact. It quotes “Restaurar de um backup criptografado”, but no UI label has this text (the section title is `restoreExportTitle` “Restaurar: substituir o cofre por um backup criptografado”). The same mismatch exists in en and de: source-level question, not a pt-BR error. |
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
| `exportUseMaster` | ok | Drops "instead"; meaning and "não recomendado" kept. |
| `exportPlainWarning` | ok | Warning intact. |
| `exportPlainConfirm` | ok |  |
| `legacyCompatible` | ok |  |
| `legacyIncompatible` | ok |  |
| `exportButton` | ok |  |
| `exporting` | ok |  |
| `exportDone` | ok | RC3-changed key; meaning complete, including the cancelled-dialog case. |
| `exportPlainDone` | ok | RC3-changed key; meaning complete. |
| `restoreExportTitle` | ok |  |
| `restoreExportNote` | ok | Both passwords named correctly. |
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
| `replaceVerified` | ok | "ainda não foi alterado" (not yet changed) fits the check-then-replace flow. |
| `replacePreviewTitle` | ok |  |
| `replaceCounts` | suspect | "Atual $CURRENT$ entradas" lacks number agreement. Suggest: "Atuais: $CURRENT$ entradas · backup: $BACKUP$ entradas · em ambos: $BOTH$." |
| `restorePreviewEmpty` | ok |  |
| `replaceGainIntro` | ok |  |
| `replaceLoseIntro` | ok | "cópia mantida"; elsewhere "guardado" for the same kept copy. Minor, acceptable. |
| `replaceLoseNone` | ok |  |
| `replaceMore` | ok |  |
| `replaceKeepsCopy` | ok |  |
| `replaceOverwritesCopy` | suspect | "O atual, de $WHEN$, será substituído pelo seu estado presente": "atual" means the live vault state everywhere else, here it means the kept copy, so the data-loss sentence is confusing. Suggest: "Sempre há exatamente um estado anterior do cofre guardado. O que está guardado agora, de $WHEN$, será substituído pelo seu estado atual." |
| `replaceNow` | ok |  |
| `replaceDialogTitle` | ok |  |
| `replaceDialogText` | ok |  |
| `replaceDialogConfirm` | ok |  |
| `replacing` | ok |  |
| `replaceDone` | ok |  |
| `replaceCancelled` | ok |  |
| `replaceFailed` | ok |  |
| `replaceConflict` | ok |  |
| `replaceTooMany` | ok |  |
| `replaceTooLarge` | ok |  |
| `replaceInvalidFile` | ok |  |
| `replaceExpired` | ok |  |
| `previousTitle` | ok |  |
| `previousText` | ok |  |
| `previousAgeNote` | ok |  |
| `previousRestore` | ok |  |
| `previousRestoreTitle` | ok |  |
| `previousRestoreText` | ok |  |
| `previousRestoreConfirm` | ok |  |
| `previousRestored` | ok |  |
| `previousDiscard` | ok |  |
| `previousDiscardTitle` | ok |  |
| `previousDiscardText` | ok |  |
| `previousDiscardConfirm` | human-judgment | "Excluir de vez" is colloquial and differs from the title ("Excluir permanentemente"). Option: "Excluir permanentemente" (check button length). |
| `previousDiscarded` | ok |  |
| `previousGone` | ok |  |
| `changePreviousText` | ok | “Restaurar” matches `restoreExportButton`. |
| `changePreviousConfirm` | ok |  |
| `changePreviousNeeded` | ok |  |

## P3 – Permissions, privacy, security explanations (site highlighting, camera, screen capture)

43 keys: 2 suspect, 2 human-judgment, 39 ok.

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
| `qrIntro` | ok | "captura de tela" = screenshot, correct. |
| `qrShowSecret` | ok |  |
| `qrHideSecret` | ok |  |
| `qrDiscarded` | ok |  |
| `reason_otpauth_secret` | ok |  |
| `reason_otpauth_migration` | ok |  |
| `scanMethodNote` | ok | Uses "captura de tela" for the screen-capture method; see `scanMethodScreen`. |
| `scanMethodScreen` | suspect | "Captura de tela" is the standard pt-BR word for *screenshot*, which the locale also uses for screenshots (`qrIntro`, `scanCapImage`, `scanUseImageSub`). In the methods list, `scanCapScreen` "Captura de tela" and `scanCapImage` "Imagem ou captura de tela" then look like the same thing, and the feature captures only the visible tab, not the screen. Suggest "Captura da página" for the method (`scanMethodScreen`, `scanCapScreen`) and the matching nouns in `scanMethodNote`, `scanScreenNote`, `scanCaptureCancelled`, `reason_screen_unavailable`, `reason_screen_expired`; keep "captura de tela" for screenshots. Drafting notes already flagged this. |
| `scanCapScreen` | suspect | Same as `scanMethodScreen`; suggest "Captura da página". |
| `scanCapImage` | ok | "captura de tela" = screenshot is correct here; the collision is fixed on the screen-capture side (`scanMethodScreen`). |
| `scanCapUnknown` | ok |  |
| `scanCapDenied` | ok |  |
| `scanCapRestricted` | ok |  |
| `scanCapScreenPopup` | ok |  |
| `scanCapScreenRecapture` | ok |  |
| `scanCapBlocked` | ok |  |
| `scanCameraNote` | ok |  |
| `scanCameraDenied` | ok |  |
| `scanCameraDeniedRetry` | ok |  |
| `scanCameraBlocked` | human-judgment | "câmera ao vivo" is understandable; "câmera em tempo real" is an option. Keep in line with `scanCapCamera`. |
| `scanCameraCancelled` | ok |  |
| `scanUsePhotoSub` | human-judgment | Must match the pt-BR wording of Firefox for Android's own chooser ("câmera ou mídia"); verify on a device. |
| `scanMethodAndroidNote` | ok |  |
| `scanScreenNote` | ok | Uses "captura de tela" for the screen-capture method; see `scanMethodScreen`. Privacy statement itself intact. |
| `scanUseScreen` | ok |  |
| `scanUseScreenSub` | ok |  |
| `scanScreenFromPopup` | ok |  |
| `scanScreenNoSource` | ok |  |
| `scanScreenSourceLost` | ok |  |
| `scanCaptureHintTouch` | ok |  |
| `scanCaptureCancelled` | ok | Uses "captura de tela" for the screen-capture method; see `scanMethodScreen`. |
| `reason_screen_unavailable` | ok | Uses "captura de tela" for the screen-capture method; see `scanMethodScreen`. |
| `reason_screen_restricted` | ok |  |
| `reason_screen_expired` | ok | Uses "captura de tela" for the screen-capture method; see `scanMethodScreen`. |

## P4 – Account management actions and confirmation dialogs

37 keys: 0 suspect, 0 human-judgment, 37 ok.

No suspect or human-judgment keys.

Keys considered fine: 37.

## P5 – Remaining navigation and descriptive strings

117 keys: 0 suspect, 4 human-judgment, 113 ok.

| key | verdict | note |
|---|---|---|
| `tabScanner` | human-judgment | Tab "Leitor QR" while actions say "Escanear" and settings say "leitura". Acceptable; option "Leitor de QR" or "Escanear QR". References in `scanCameraDenied` / `scanCameraDeniedRetry` must follow any change. |
| `scanCapCamera` | human-judgment | "Câmera ao vivo": see `scanCameraBlocked`. |
| `scanCaptureHint` | human-judgment | "Escape cancela": keycap reads "Esc"; "Esc cancela" is more usual. |
| `scanCaptureReset` | human-judgment | "Redefinir vista": "vista" is less usual in pt-BR UI; "Redefinir visualização" is more common (check length). |

Keys considered fine: 113.

## Terminology consistency

| Concept (en) | Term(s) used in pt_BR | Variants and keys | Flag |
|---|---|---|---|
| master password | senha mestra | none | consistent |
| export password | senha de exportação | none; always distinct from "senha mestra" | consistent |
| vault | cofre | none | consistent |
| 2FA entry / account | entrada 2FA; conta | "conta" in `extDescription`, `fieldUrlHint`, `qrAccount`, `qrAdd`, `manualTitle`, `reason_duplicate`, `qrDuplicate` | mirrors en ("account"); no action |
| secret key | chave secreta; chave | short "chave" in `fieldSecretKeep`, `qrShowSecret`, `warnShort`, `secretWeak` | mirrors en; fine |
| encrypted backup / export | backup criptografado; exportação criptografada | "exportação criptografada" in `vaultDamaged`, `vaultDamagedShort`, `exportDone` | mirrors en; fine |
| restore | restaurar / restauração | "Restaurar aparência padrão" (`resetAppearance`) | acceptable; reset context |
| replace | substituir / substituição | none | consistent |
| previous vault state | estado anterior do cofre | "cofre anterior" in `previousRestore`, `previousRestored`; "estado anterior" in `previousDiscard` | minor; buttons shortened, acceptable |
| kept (copy) | mantido / guardado | "mantida" `replaceLoseIntro`, `restoreExportNote`, `replaceDialogText`; "guardado" `replaceDone`, `previousText`, `replaceOverwritesCopy`, `previousRestoreText` | minor variation; acceptable |
| duplicate | duplicata | `importPreviewNote`, `importCounts`, `statusDuplicate`, `reason_import_nothing` | consistent, but word choice is human-judgment (see `statusDuplicate`) |
| auto-lock | bloqueio automático; **Bloquear após** | `autoLock` label lacks "automático" | **flag** (see `autoLock`) |
| popup | pop-up | none | consistent |
| QR scan | escanear; leitura; Leitor QR (tab) | "leitura" in `scanPreferredMethod`, `reason_scan_expired`, `reason_screen_expired`; "Leitor QR" in `tabScanner`, `scanCameraDenied`, `scanCameraDeniedRetry` | human-judgment (see `tabScanner`) |
| screen capture | **captura de tela** | same word as screenshot: `scanMethodScreen`, `scanCapScreen`, `scanMethodNote`, `scanScreenNote`, `scanCaptureCancelled`, `reason_screen_unavailable`, `reason_screen_expired` | **flag**: collides with screenshot (see `scanMethodScreen`) |
| screenshot | captura de tela | `qrIntro`, `scanCapImage`, `scanUseImageSub` | correct pt-BR; the collision is above |
| screen region | área da tela | none | consistent; quoted “Capturar área da tela” matches `scanUseScreen` |

Register: "você" and imperative throughout ("Desbloqueie", "Escolha"); infinitive for buttons ("Exportar", "Substituir"). Consistent.

## Objectively validated (no human judgment needed)

`node scripts/check-locale.mjs pt_BR`, run 2026-12-09 for this review:

```
WARN  pt_BR: long label reason_kind: "formato de exportação desconhecido" (34) vs en "unknown export format" (21)
pt_BR: 334 keys, 0 errors, 1 length warnings
```

This script mechanically guarantees, for `src/_locales/pt_BR/messages.json`: the file is valid JSON; it has exactly the 334 keys of `en` (none missing, none extra); no message is empty; every placeholder token (`$NAME$`, `$COUNT$`, …) and the `placeholders` definitions match `en`; there is no HTML or other markup. These points need no human review.

Independent cross-check for this review: for every row of `pt_BR.tsv`, each `$TOKEN$` of the English text occurs in the pt_BR text with the same total count (awk script over the TSV): **0 differences**.

Placeholder use in context (reading each sentence that contains a placeholder): **no placeholder misuse found.** `$WHEN$` is filled with `Date.toLocaleString(uiLanguage())` (`src/options/options.js` line 624), so the preposition before it works with a date-time value. The only grammar problem near placeholders is `replaceCounts` (adjective/number agreement around `$CURRENT$`), listed under P2; the tokens themselves are used correctly.

Not checked mechanically and therefore listed above for people: meaning, register, terminology, the native UI wording of Firefox for Android (`scanUsePhotoSub`), and the rendered length of every label (`not_tested` on device for this review).

The one length warning (`reason_kind`) is an inline reason text, not a button or tab; no action expected, layout `not_tested`.

## Summary

| Priority | keys | suspect | human-judgment | ok |
|---|---|---|---|---|
| P1 | 35 | 2 | 0 | 33 |
| P2 | 102 | 2 | 3 | 97 |
| P3 | 43 | 2 | 2 | 39 |
| P4 | 37 | 0 | 0 | 37 |
| P5 | 117 | 0 | 4 | 113 |
| total | 334 | 6 | 9 | 319 |

**Top 5 for the native reviewer**

1. `scanMethodScreen` / `scanCapScreen`: "Captura de tela" for both screen capture and screenshot; suggest "Captura da página".
2. `idleLockNote` (RC3-changed): ambiguous "tela bloqueada por si só"; suggested rewrite above.
3. `replaceOverwritesCopy`: "O atual … estado presente" confuses kept copy and current state in a data-loss sentence.
4. `autoLock`: label lacks "automático"; suggest "Bloqueio automático após (minutos)".
5. `statusDuplicate` (and the other "duplicata" keys) and `previousDiscardConfirm` ("Excluir de vez"): word choice.

Also low-severity: `replaceCounts` agreement. No P1–P3 text was found that suggests password recovery, cloud or sync, or that confuses the master password with the export password; the only weakened wording is the missing "automático" in `autoLock`.
