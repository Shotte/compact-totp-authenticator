# Secondary translation review: Spanish (`es`)

**Machine-assisted secondary review by Claude, 2026-12-09. This is not a native-speaker or professional review and is not linguistic approval.**

Input: [es.tsv](es.tsv) (334 keys, RC3 `1.0.92`). The English text is the meaning to keep; German is the approved reference. Verdicts: `ok` = no problem seen; `suspect` = concrete problem, replacement proposed; `human-judgment` = acceptable, a native speaker should decide. Suggested replacements are proposals only; nothing in `src/` was changed.

Overall: the es text keeps the security meaning of every P1 key and the no-recovery/unencrypted-file warnings. The main issue is in the replace/restore flow: the short word "copia" is used both for the backup file and for the kept encrypted copy of the current vault, which can confuse which side loses entries.

## P1 Authentication, master password, vault unlock/lock (36 keys, all listed)

| key | en | locale text | verdict | note |
|---|---|---|---|---|
| `lockedTitle` | Locked | Bloqueado | ok |  |
| `lock` | Lock | Bloquear | ok |  |
| `autoLock` | Auto-lock after (minutes) | Bloqueo automático tras (minutos) | ok |  |
| `idleLock` | Also lock when the computer is idle | Bloquear también si el equipo está inactivo | ok |  |
| `idleLockMinutes` | Idle time before locking (minutes) | Inactividad antes de bloquear (minutos) | ok |  |
| `idleLockNote` | Uses the browser's system idle detection and needs the optional “idle” permission. Whether a locked screen alone is detected depends on the browser and system; the auto-lock time above always applies. | Usa la detección de inactividad del sistema del navegador y requiere el permiso opcional «idle». Que se detecte una pantalla bloqueada por sí sola depende del navegador y del sistema; el tiempo de bloqueo automático indicado arriba se aplica siempre. | ok |  |
| `idlePermissionDenied` | Permission not granted; the idle lock stays off. | Permiso no concedido; el bloqueo por inactividad sigue desactivado. | ok |  |
| `errLocked` | Locked. Please unlock. | Bloqueado. Desbloquee primero. | ok |  |
| `savedLocked` | The change was saved. The session was locked meanwhile; please unlock again. | El cambio se ha guardado. Entretanto la sesión se bloqueó; desbloquee de nuevo. | ok |  |
| `passwordLabel` | Master password | Contraseña maestra | ok |  |
| `unlockButton` | Unlock | Desbloquear | ok |  |
| `unlocking` | Checking password… | Comprobando contraseña… | ok |  |
| `unlockFailed` | Unlock failed. Please check the password. | Error al desbloquear. Compruebe la contraseña. | ok |  |
| `notInitialized` | Not set up yet. Create a master password in the settings. | Aún no configurado. Cree una contraseña maestra en los ajustes. | ok |  |
| `setupButton` | Set up | Configurar | ok |  |
| `setupTitle` | Create master password | Crear contraseña maestra | ok |  |
| `setupWarning` | Your 2FA entries are encrypted with this password. There is no way to recover it: if you forget it, your 2FA entries are lost. Store it safely, e.g. in a password manager. | Sus entradas 2FA se cifran con esta contraseña. No hay forma de recuperarla: si la olvida, sus entradas 2FA se pierden. Guárdela en un lugar seguro, p. ej. en un gestor de contraseñas. | ok |  |
| `newPassword` | New master password | Nueva contraseña maestra | ok |  |
| `confirmPassword` | Repeat new master password | Repetir nueva contraseña maestra | ok |  |
| `passwordRules` | At least 12 characters. Long passphrases are welcome; no special character rules. | Al menos 12 caracteres. Las frases de contraseña largas son bienvenidas; sin reglas de caracteres especiales. | ok |  |
| `setupDone` | Master password created. The vault is unlocked. | Contraseña maestra creada. La bóveda está desbloqueada. | ok |  |
| `changePasswordTitle` | Change master password | Cambiar contraseña maestra | ok |  |
| `currentPassword` | Current master password | Contraseña maestra actual | ok |  |
| `changePasswordButton` | Change password | Cambiar contraseña | ok |  |
| `changePasswordNote` | After the change the vault is locked; unlock it with the new password. | Tras el cambio la bóveda se bloquea; desbloquéela con la nueva contraseña. | ok |  |
| `passwordChanged` | Master password changed. Please unlock with the new password. | Contraseña maestra cambiada. Desbloquee con la nueva contraseña. | ok |  |
| `reason_password` | password missing or too long | falta la contraseña o es demasiado larga | ok |  |
| `reason_password_short` | the password needs at least 12 characters | la contraseña necesita al menos 12 caracteres | ok |  |
| `reason_password_long` | the password is too long (max. 1024 characters) | la contraseña es demasiado larga (máx. 1024 caracteres) | ok |  |
| `reason_password_mismatch` | the passwords do not match | las contraseñas no coinciden | ok |  |
| `reason_current_password` | the current password is wrong | la contraseña actual es incorrecta | ok |  |
| `reason_exists` | a vault already exists | ya existe una bóveda | ok |  |
| `reason_no_vault` | no vault found | no hay ninguna bóveda | ok |  |
| `lockedDuringAction` | The session expired or was locked (automatic lock). The action was not carried out and nothing was changed. Unlock CTA and try again. | La sesión caducó o se bloqueó (bloqueo automático). La acción no se realizó y no se cambió nada. Desbloquee CTA e inténtelo de nuevo. | ok |  |
| `lockedHint` | The vault is locked or not set up yet. Unlock it above with your master password, or set one there. | La bóveda está bloqueada o aún no está configurada. Desbloquéela arriba con su contraseña maestra o cree una allí. | ok |  |
| `scanUnlockFirst` | Unlock the vault to finish the QR import. | Desbloquee la bóveda para terminar la importación QR. | ok |  |

## P2 Backup, export, restore/replace/previous state, import, data-loss and delete warnings (111 keys, all listed)

| key | en | locale text | verdict | note |
|---|---|---|---|---|
| `delete` | Delete | Eliminar | ok |  |
| `confirmDelete` | Delete "$NAME$"? | ¿Eliminar «$NAME$»? | ok |  |
| `deleted` | Deleted | Eliminado | ok |  |
| `importTitle` | Import: add entries (original extension totp.json or CTA unencrypted export) | Importar: añadir entradas (totp.json de la extensión original o exportación CTA sin cifrar) | ok |  |
| `importPreviewNote` | Choose a file to see a preview. Nothing is saved until you confirm with your master password. Existing 2FA entries are never changed; duplicates are skipped; entries with the same name are kept. | Elija un archivo para ver una vista previa. No se guarda nada hasta que lo confirme con su contraseña maestra. Las entradas 2FA existentes nunca se modifican; los duplicados se omiten; las entradas con el mismo nombre se conservan. | ok |  |
| `importApply` | Import | Importar | ok |  |
| `importCounts` | $NEW$ new, $DUP$ duplicates, $CONFLICT$ name conflicts, $NONAME$ without a name, $INVALID$ invalid | $NEW$ nuevas, $DUP$ duplicadas, $CONFLICT$ conflictos de nombre, $NONAME$ sin nombre, $INVALID$ no válidas | ok |  |
| `statusNew` | New | Nueva | ok |  |
| `statusDuplicate` | Duplicate (skipped) | Duplicada (se omite) | ok |  |
| `statusNameConflict` | Name exists with a different key | Nombre existente con otra clave | ok |  |
| `statusInvalid` | Invalid | No válida | ok |  |
| `statusNeedsName` | No name: enter one | Sin nombre: escriba uno | ok |  |
| `importNameLabel` | Name for the entry without a name | Nombre para la entrada sin nombre | ok |  |
| `importUnnamed` | Unnamed $N$ | Sin nombre $N$ | ok |  |
| `importCancel` | Cancel | Cancelar | ok |  |
| `importDone` | $COUNT$ 2FA entries imported. Delete the unencrypted file now: it contains your secret keys in plain text. | $COUNT$ entradas 2FA importadas. Elimine ahora el archivo sin cifrar: contiene sus claves secretas en texto plano. | ok |  |
| `importDoneSkipped` | $IMPORTED$ 2FA entries imported, $SKIPPED$ skipped (reasons in the list below). Delete the unencrypted file now: it contains your secret keys in plain text. | $IMPORTED$ entradas 2FA importadas, $SKIPPED$ omitidas (motivos en la lista de abajo). Elimine ahora el archivo sin cifrar: contiene sus claves secretas en texto plano. | ok |  |
| `importSkippedSummary` | Show $COUNT$ skipped entries and reasons | Mostrar $COUNT$ entradas omitidas y motivos | ok |  |
| `importCancelled` | Import cancelled. Nothing was saved. | Importación cancelada. No se ha guardado nada. | ok |  |
| `reason_import_name` | every entry without a name needs a name | cada entrada sin nombre necesita un nombre | ok |  |
| `reason_import_nothing` | nothing to import (only duplicates or invalid entries) | nada que importar (solo duplicados o entradas no válidas) | ok |  |
| `reason_import_too_many` | more than 1,000 2FA entries in total | más de 1000 entradas 2FA en total | ok |  |
| `importing` | Importing… | Importando… | ok |  |
| `importReread` | The file could not be read again. Choose it again for a new preview. | No se pudo volver a leer el archivo. Elíjalo de nuevo para una nueva vista previa. | ok |  |
| `importGeneratedName` | generated name, editable | nombre generado, editable | ok |  |
| `reason_parameters` | algorithm, digits or period missing | faltan algoritmo, dígitos o intervalo | ok |  |
| `reason_file_hash` | file check failed | error al verificar archivo | ok |  |
| `reason_text` | the file is too large or unreadable | el archivo es demasiado grande o no se puede leer | ok |  |
| `reason_otpauth_migration` | exports from other authenticator apps (otpauth-migration) are not supported yet | las exportaciones de otras apps de autenticación (otpauth-migration) aún no son compatibles | ok |  |
| `openRecovery` | Open recovery in settings | Abrir restauración en los ajustes | ok |  |
| `recoverableTitle` | Restore from backup | Restaurar desde copia | ok |  |
| `recoverableText` | The current vault is damaged, but a verified backup of the same password generation is available. Restoring it may lose the most recent change. | La bóveda actual está dañada, pero hay una copia de seguridad verificada de la misma generación de contraseña. Al restaurarla puede perderse el último cambio. | ok |  |
| `vaultDamaged` | The stored data is damaged and cannot be restored safely. Trying the password again does not help. Restore your 2FA entries from an encrypted export: remove CTA, install it again, set a master password and choose “Restore from an encrypted backup”. | Los datos guardados están dañados y no se pueden restaurar de forma segura. Volver a intentar la contraseña no sirve. Restaure sus entradas 2FA desde una exportación cifrada: quite CTA, vuelva a instalarlo, establezca una contraseña maestra y elija «Restaurar desde una copia de seguridad cifrada». | ok |  |
| `vaultDamagedShort` | The stored data is damaged. Open the settings to see how to restore your 2FA entries from an encrypted export. | Los datos guardados están dañados. Abra los ajustes para ver cómo restaurar sus entradas 2FA desde una exportación cifrada. | ok |  |
| `restoreConfirm` | I understand that the most recent change may be lost. | Entiendo que el último cambio puede perderse. | ok |  |
| `restoreButton` | Restore backup | Restaurar copia | ok |  |
| `restoreDone` | Backup restored. The vault is unlocked. | Copia restaurada. La bóveda está desbloqueada. | ok |  |
| `reason_confirmation` | please confirm the restore | confirme la restauración | ok |  |
| `exportTitle` | Export and backup | Exportación y copia | human-judgment | "copia" alone for backup; fine as a heading next to "Exportación", but see terminology table. |
| `exportKind` | Format | Formato | ok |  |
| `exportEncrypted` | Encrypted CTA backup (recommended) | Copia CTA cifrada (recomendada) | ok |  |
| `exportPlain` | Unencrypted CTA file (all parameters) | Archivo CTA sin cifrar (todos los parámetros) | ok |  |
| `exportLegacy` | Unencrypted totp.json for the original extension | totp.json sin cifrar para la extensión original | ok |  |
| `exportEncryptedNote` | The file is protected by its own export password. Without that password it cannot be opened, so store the password safely and separately from the file. | El archivo está protegido con su propia contraseña de exportación. Sin esa contraseña no se puede abrir, así que guárdela en un lugar seguro y separada del archivo. | ok |  |
| `exportPassword` | Export password | Contraseña de exportación | ok | Only length warning of the locale (25 vs 15 chars); no shorter correct term. |
| `exportConfirm` | Repeat export password | Repetir contraseña de exportación | ok |  |
| `exportUseMaster` | Use my master password as export password instead (not recommended) | Usar en su lugar mi contraseña maestra como contraseña de exportación (no recomendado) | ok |  |
| `exportPlainWarning` | Warning: this file contains all secrets unencrypted. Anyone who gets it can generate your codes. Create it only when needed, keep it offline and delete it afterwards. | Atención: este archivo contiene todas las claves secretas sin cifrar. Cualquiera que lo obtenga puede generar sus códigos. Créelo solo cuando sea necesario, guárdelo sin conexión y elimínelo después. | ok |  |
| `exportPlainConfirm` | I understand that this file is not encrypted | Entiendo que este archivo no está cifrado | ok |  |
| `legacyCompatible` | All $COUNT$ 2FA entries can be written to totp.json without losing information. | Las $COUNT$ entradas 2FA pueden guardarse en totp.json sin perder información. | ok |  |
| `legacyIncompatible` | Not possible without losing information: the original extension supports only SHA-1, 6 digits and 30 seconds. Use the unencrypted CTA file instead. Affected 2FA entries: | No es posible sin perder información: la extensión original solo admite SHA-1, 6 dígitos y 30 segundos. Use en su lugar el archivo CTA sin cifrar. Entradas 2FA afectadas: | ok |  |
| `exportButton` | Export | Exportar | ok |  |
| `exporting` | Creating export… | Creando exportación… | ok |  |
| `exportDone` | Encrypted export created ($COUNT$ 2FA entries) and handed to the browser for saving. Check the browser's downloads to confirm the file was saved; if you cancelled the save dialog, no file was saved. | Exportación cifrada creada ($COUNT$ entradas 2FA) y entregada al navegador para guardarla. Compruebe en las descargas del navegador que el archivo se ha guardado; si canceló el diálogo de guardado, no se guardó ningún archivo. | ok |  |
| `exportPlainDone` | Unencrypted file created ($COUNT$ 2FA entries) and handed to the browser for saving. Check the browser's downloads to confirm it was saved, and delete the file as soon as you no longer need it. | Archivo sin cifrar creado ($COUNT$ entradas 2FA) y entregado al navegador para guardarlo. Compruebe en las descargas del navegador que se ha guardado y elimine el archivo en cuanto ya no lo necesite. | ok |  |
| `restoreExportTitle` | Restore: replace the vault with an encrypted backup | Restaurar: sustituir la bóveda por una copia de seguridad cifrada | ok |  |
| `restoreExportNote` | Unlike the import, this adds nothing: your current 2FA entries are completely replaced by the backup. You enter the export password and your master password once; CTA checks the backup and shows what would change. Your current state is kept as an encrypted copy, and your master password stays the same. | A diferencia de la importación, esto no añade nada: sus entradas 2FA actuales se sustituyen por completo por la copia de seguridad. Introducirá una vez la contraseña de exportación y su contraseña maestra; CTA comprueba la copia y muestra qué cambiaría. Su estado actual se conserva como copia cifrada y su contraseña maestra no cambia. | suspect | "copia" is used for two different things in one text: "CTA comprueba la copia" (= the backup file) and "se conserva como copia cifrada" (= the kept copy of the current vault). Suggest: "… CTA comprueba la copia de seguridad y muestra qué cambiaría. Su estado actual se conserva como copia cifrada, y su contraseña maestra no cambia." |
| `exportFile` | Backup file | Archivo de copia | human-judgment | "Archivo de copia": short for backup file. Suggest "Archivo de copia de seguridad" (layout check). |
| `restoreExportButton` | Restore | Restaurar | ok |  |
| `restoreExportDone` | $COUNT$ 2FA entries restored. | $COUNT$ entradas 2FA restauradas. | ok |  |
| `reason_export_password_same` | the export password must differ from the master password (or choose the master-password option) | la contraseña de exportación debe ser distinta de la contraseña maestra (o elija la opción de contraseña maestra) | ok |  |
| `reason_kind` | unknown export format | tipo de exportación desconocido | ok |  |
| `reason_legacy_incompatible` | some 2FA entries cannot be represented in totp.json | algunas entradas 2FA no se pueden representar en totp.json | ok |  |
| `reason_export_verify` | the export could not be verified; no file was created | no se pudo verificar la exportación; no se creó ningún archivo | ok |  |
| `reason_vault_not_empty` | restoring works only into an empty vault; your existing 2FA entries stay unchanged | solo se puede restaurar en una bóveda vacía; sus entradas 2FA existentes no cambian | ok |  |
| `reason_import_decrypt` | wrong export password or damaged file | contraseña de exportación incorrecta o archivo dañado | ok |  |
| `restoreWrongMaster` | The master password of this vault is wrong. Nothing was restored. | La contraseña maestra de esta bóveda es incorrecta. No se ha restaurado nada. | ok |  |
| `restoreDecryptFailed` | The backup could not be decrypted: the export password is wrong or the file is damaged. Nothing was restored. | No se pudo descifrar la copia de seguridad: la contraseña de exportación es incorrecta o el archivo está dañado. No se ha restaurado nada. | ok |  |
| `replaceCheck` | Check backup | Comprobar copia | human-judgment | "Comprobar copia": short form of "copia de seguridad"; on the restore screen where "copia" also means the kept copy. Consider "Comprobar copia de seguridad" (layout check). |
| `replaceChecking` | Checking the backup … | Comprobando la copia … | human-judgment | Same "copia" short form; also a space before "…" (copied from en), not usual in Spanish typography: "Comprobando la copia de seguridad…". |
| `replaceLoseIntro` | These $COUNT$ entries exist only in your current vault; after the replacement they are only in the kept copy: | Estas $COUNT$ entradas solo existen en su bóveda actual; tras la sustitución solo estarán en la copia conservada: | ok |  |
| `replaceLoseNone` | Every entry of your current vault is also in the backup. | Todas las entradas de su bóveda actual están también en la copia de seguridad. | ok |  |
| `replaceMore` | … and $COUNT$ more | … y $COUNT$ más | ok |  |
| `replaceKeepsCopy` | Before the replacement, your current state is saved and verified as an encrypted copy. You can bring it back afterwards under "Previous vault state" until you discard the copy, replace again or change your master password. | Antes de la sustitución, su estado actual se guarda y se verifica como copia cifrada. Después puede recuperarlo en «Estado anterior de la bóveda» hasta que descarte la copia, vuelva a sustituir o cambie su contraseña maestra. | ok |  |
| `replacing` | Working … | Procesando … | human-judgment | Space before "…" (copied from en): "Procesando…". |
| `replaceDone` | Vault replaced: it now holds the $NEW$ 2FA entries of the backup. Your previous state with $OLD$ entries is kept encrypted and can be brought back below under "Previous vault state". | Bóveda sustituida: ahora contiene las $NEW$ entradas 2FA de la copia de seguridad. Su estado anterior con $OLD$ entradas se conserva cifrado y puede recuperarse abajo en «Estado anterior de la bóveda». | ok |  |
| `replaceCancelled` | Cancelled. Nothing was changed. | Cancelado. No se ha cambiado nada. | ok |  |
| `replaceFailed` | The replacement failed. Your vault is unchanged; you can try again. | La sustitución ha fallado. Su bóveda no ha cambiado; puede intentarlo de nuevo. | ok |  |
| `replaceConflict` | Your vault changed after the check. Nothing was replaced. Please check the backup again. | Su bóveda cambió después de la comprobación. No se ha sustituido nada. Compruebe de nuevo la copia de seguridad. | ok |  |
| `replaceTooMany` | The backup holds more than 1,000 2FA entries. Nothing was changed. | La copia de seguridad contiene más de 1000 entradas 2FA. No se ha cambiado nada. | ok |  |
| `replaceInvalidFile` | The file is not a valid encrypted CTA backup. Nothing was changed. | El archivo no es una copia de seguridad CTA cifrada válida. No se ha cambiado nada. | ok |  |
| `previousText` | Previous vault state from $WHEN$ with $COUNT$ 2FA entries – kept encrypted, opened by your master password. | Estado anterior de la bóveda del $WHEN$ con $COUNT$ entradas 2FA: se conserva cifrado y se abre con su contraseña maestra. | ok |  |
| `previousTitle` | Previous vault state | Estado anterior de la bóveda | ok |  |
| `previousRestore` | Restore previous vault | Restaurar bóveda anterior | ok |  |
| `previousDiscard` | Delete previous vault state | Eliminar estado anterior | ok |  |
| `previousRestored` | Previous vault restored: $COUNT$ 2FA entries. The replaced state is now the previous vault state. | Bóveda anterior restaurada: $COUNT$ entradas 2FA. El estado sustituido es ahora el estado anterior de la bóveda. | ok |  |
| `previousDiscarded` | The previous vault state was deleted. | Se ha eliminado el estado anterior de la bóveda. | ok |  |
| `previousGone` | There is no previous vault state any more. Nothing was changed. | Ya no hay ningún estado anterior de la bóveda. No se ha cambiado nada. | ok |  |
| `replaceOverwritesCopy` | There is always exactly one kept previous vault state. The current one from $WHEN$ will be replaced by your present state. | Siempre se conserva exactamente un estado anterior de la bóveda. El actual, del $WHEN$, se sustituirá por su estado presente. | suspect | "El actual, del $WHEN$, se sustituirá por su estado presente": everywhere else "actual" means the current vault, so this reads as if the current vault were replaced. Suggest: "Siempre se conserva exactamente un estado anterior de la bóveda. El que se conserva ahora, del $WHEN$, se sustituirá por su estado actual." |
| `changePreviousText` | Only relevant if you change the master password: the previous vault state from $WHEN$ is encrypted with your current master password and would be deleted by the change. If you still need it, restore it first under "Restore" or export your entries. | Solo importa si cambia la contraseña maestra: el estado anterior de la bóveda del $WHEN$ está cifrado con su contraseña maestra actual y se eliminaría con el cambio. Si aún lo necesita, restáurelo antes en «Restaurar» o exporte sus entradas. | ok |  |
| `changePreviousConfirm` | I understand that the previous vault state is deleted when I change the password. | Entiendo que el estado anterior de la bóveda se elimina al cambiar la contraseña. | ok |  |
| `changePreviousNeeded` | Please confirm first that the previous vault state may be deleted. The password was not changed. | Confirme primero que el estado anterior de la bóveda puede eliminarse. La contraseña no se ha cambiado. | ok |  |
| `replaceCheckNote` | Checking changes nothing yet. | La comprobación aún no cambia nada. | ok |  |
| `replacePreviewTitle` | Preview | Vista previa | ok |  |
| `replaceCounts` | Current $CURRENT$ entries · backup $BACKUP$ entries · in both $BOTH$. | Actual: $CURRENT$ entradas · copia: $BACKUP$ entradas · en ambas: $BOTH$. | suspect | Same backup/kept-copy ambiguity on the preview. Suggest: "Actual: $CURRENT$ entradas · copia de seguridad: $BACKUP$ entradas · en ambas: $BOTH$." |
| `restorePreviewEmpty` | Your vault is empty. The backup holds $COUNT$ 2FA entries. | Su bóveda está vacía. La copia de seguridad contiene $COUNT$ entradas 2FA. | ok |  |
| `replaceGainIntro` | Only in the backup ($COUNT$): | Solo en la copia ($COUNT$): | suspect | "Solo en la copia" (= backup) appears on the same preview as `replaceLoseIntro` "la copia conservada" (= kept copy of the current vault); the user can confuse which side gains/loses entries. Suggest: "Solo en la copia de seguridad ($COUNT$):" |
| `replaceNow` | Replace vault now | Sustituir bóveda ahora | ok |  |
| `replaceDialogTitle` | Replace the vault now? | ¿Sustituir la bóveda ahora? | ok |  |
| `replaceDialogText` | Your $CURRENT$ current 2FA entries will be replaced by the $BACKUP$ entries of the backup. The current state is kept as an encrypted copy and can be brought back under "Previous vault state". | Sus $CURRENT$ entradas 2FA actuales se sustituirán por las $BACKUP$ entradas de la copia de seguridad. El estado actual se conserva como copia cifrada y puede recuperarse en «Estado anterior de la bóveda». | ok |  |
| `replaceDialogConfirm` | Replace | Sustituir | ok |  |
| `replaceExpired` | The check is no longer valid (after 3 minutes, a lock or a change). Nothing was changed. Enter the passwords and check the backup again; the file stays selected. | La comprobación ya no es válida (tras 3 minutos, un bloqueo o un cambio). No se ha cambiado nada. Introduzca las contraseñas y compruebe de nuevo la copia de seguridad; el archivo sigue seleccionado. | ok |  |
| `replaceTooLarge` | The backup is too large to restore. Nothing was changed. | La copia de seguridad es demasiado grande para restaurarla. No se ha cambiado nada. | ok |  |
| `previousRestoreTitle` | Bring back the previous vault state? | ¿Recuperar el estado anterior? | ok |  |
| `previousRestoreText` | Your current state ($CURRENT$ entries) and the previous vault state from $WHEN$ ($COUNT$ entries) are exchanged. Nothing is lost: your current state is kept as the previous vault state afterwards. | Su estado actual ($CURRENT$ entradas) y el estado anterior de la bóveda del $WHEN$ ($COUNT$ entradas) se intercambian. No se pierde nada: después, su estado actual se conserva como estado anterior de la bóveda. | ok |  |
| `previousRestoreConfirm` | Exchange | Intercambiar | ok |  |
| `previousDiscardTitle` | Delete the previous vault state permanently? | ¿Eliminar definitivamente el estado anterior de la bóveda? | ok |  |
| `previousDiscardText` | The encrypted copy from $WHEN$ with $COUNT$ entries will be deleted. This cannot be undone. Your current entries stay unchanged. | Se eliminará la copia cifrada del $WHEN$ con $COUNT$ entradas. Esta acción no se puede deshacer. Sus entradas actuales no cambian. | ok |  |
| `previousDiscardConfirm` | Delete permanently | Eliminar definitivamente | ok |  |
| `replaceVerified` | Backup verified successfully. Your vault has not been changed. | Copia de seguridad verificada correctamente. Su bóveda no se ha modificado. | ok |  |
| `previousAgeNote` | Note: Your previous vault state is more than 30 days old. You can still restore or delete it if you no longer need it. | Nota: su estado anterior de la bóveda tiene más de 30 días. Puede seguir restaurándolo o eliminarlo si ya no lo necesita. | ok |  |

## P3 Permissions, privacy, security explanations (site highlighting, camera, screen capture, secret key) (39 keys, all listed)

| key | en | locale text | verdict | note |
|---|---|---|---|---|
| `fieldSecret` | Secret key | Clave secreta | ok |  |
| `fieldSecretKeep` | Leave empty to keep the current key. | Déjelo vacío para conservar la clave actual. | ok |  |
| `reason_secret_format` | secret key is not valid Base32 | la clave secreta no es Base32 válido | human-judgment | "no es Base32 válido" is understandable; smoother: "la clave secreta no está en formato Base32 válido". |
| `secretWeak` | Short key (fewer than 16 characters): it works, but it is weaker than usual. Check that you copied the whole key. | Clave corta (menos de 16 caracteres): funciona, pero es más débil de lo habitual. Compruebe que ha copiado la clave completa. | ok |  |
| `savedWeak` | Saved. Note: the key is shorter than 16 characters (weak but usable). | Guardado. Nota: la clave tiene menos de 16 caracteres (débil, pero utilizable). | ok |  |
| `warnShort` | short key | clave corta | ok |  |
| `fieldUrlHint` | Used to highlight matching accounts when visiting this website. | Se usa para resaltar las cuentas correspondientes al visitar este sitio web. | ok |  |
| `qrIntro` | Scan the QR code a service shows, choose a screenshot, or paste an otpauth:// link. The image is decoded on this device and not stored. | Escanee el código QR que muestra el servicio, elija una captura de pantalla o pegue un enlace otpauth://. La imagen se descodifica en este dispositivo y no se guarda. | ok |  |
| `qrShowSecret` | Show key | Mostrar clave | ok |  |
| `qrHideSecret` | Hide key | Ocultar clave | ok |  |
| `qrDiscarded` | Discarded. Nothing was saved. | Descartado. No se ha guardado nada. | ok |  |
| `reason_otpauth_secret` | the link has no valid secret key | el enlace no contiene una clave secreta válida | ok |  |
| `scanMethodNote` | Automatic uses the screen capture of the current page first. If a method is unavailable or refused, the next one is offered. | En modo automático se usa primero la captura de pantalla de la página actual. Si un método no está disponible o se rechaza, se ofrece el siguiente. | ok |  |
| `scanMethodScreen` | Screen capture | Captura de pantalla | human-judgment | "Captura de pantalla" (live tab capture) is also the locale's word for a screenshot file (`qrIntro`). Suggest "Captura de la pestaña" or "Captura de la página". |
| `scanCapScreen` | Screen capture | Captura de pantalla | human-judgment | Same ambiguity; in the methods list next to "Imagen o captura". Suggest "Captura de la página". |
| `scanCapImage` | Image or screenshot | Imagen o captura | human-judgment | "captura" = screenshot here, "Captura de pantalla" = live capture in `scanCapScreen`. Keep if `scanCapScreen` is renamed. |
| `scanCameraNote` | The list shows the cameras the browser allows. Names appear after the camera has been allowed once. | La lista muestra las cámaras que permite el navegador. Los nombres aparecen después de haber permitido la cámara una vez. | ok |  |
| `scanCapUnknown` | available (the browser asks for permission) | disponible (el navegador pide permiso) | ok |  |
| `scanCapDenied` | permission refused | permiso denegado | ok |  |
| `scanCapRestricted` | not possible here | no es posible aquí | ok |  |
| `scanCapBlocked` | blocked by this browser for extensions (use the camera app photo) | bloqueado por este navegador para extensiones (use la foto de la app de cámara) | ok |  |
| `scanCameraBlocked` | This browser does not allow extensions to use the live camera. Take a photo with the camera app instead. | Este navegador no permite que las extensiones usen la cámara en directo. Haga una foto con la app de cámara. | ok |  |
| `scanCapScreenPopup` | available from the CTA button on the page with the QR code | disponible con el botón de CTA en la página con el código QR | ok |  |
| `scanScreenNote` | Screen capture takes only the visible part of the current browser tab when you choose it in the CTA popup. It never records your screen or other apps. | La captura de pantalla toma solo la parte visible de la pestaña actual del navegador cuando la elige en el popup de CTA. Nunca graba su pantalla ni otras apps. | ok |  |
| `scanCameraDenied` | Camera access was refused. Choose an image or paste a link instead, or allow the camera and try again in the QR Scanner tab. | Se denegó el acceso a la cámara. Elija una imagen o pegue un enlace, o permita la cámara e inténtelo de nuevo en la pestaña «Escáner QR». | ok |  |
| `scanCameraDeniedRetry` | Camera access was refused earlier. Use “Try the camera again” in the QR Scanner tab, or choose an image. | El acceso a la cámara se denegó anteriormente. Use «Reintentar la cámara» en la pestaña «Escáner QR» o elija una imagen. | ok |  |
| `reason_screen_unavailable` | this browser does not offer screen capture | este navegador no ofrece captura de pantalla | ok |  |
| `reason_screen_restricted` | this page cannot be captured (browser or store pages, or no permission for this tab) | esta página no se puede capturar (páginas del navegador o de la tienda, o sin permiso para esta pestaña) | ok |  |
| `scanUseScreen` | Capture a screen region | Capturar zona de pantalla | ok |  |
| `scanScreenFromPopup` | Open the web page with the QR code, click the CTA button and choose “Capture a screen region”. | Abra la página web con el código QR, haga clic en el botón de CTA y elija «Capturar zona de pantalla». | ok |  |
| `scanScreenNoSource` | For a screen region, open CTA on the web page with the QR code: menu (⋮) → Extensions → CTA → “Scan QR code” → “Capture a screen region”. | Para capturar una zona de pantalla, abra CTA en la página web con el código QR: menú (⋮) → Extensiones → CTA → «Escanear código QR» → «Capturar zona de pantalla». | ok |  |
| `scanScreenSourceLost` | The web page cannot be captured again (it changed or was closed). Open CTA there again from the menu. | La página web no se puede volver a capturar (cambió o se cerró). Vuelva a abrir CTA allí desde el menú. | ok |  |
| `scanCapScreenRecapture` | captures the web page you opened CTA on again | vuelve a capturar la página web en la que abrió CTA | ok |  |
| `scanCaptureHint` | Draw a rectangle around the whole QR code, with a little margin. Escape cancels. | Dibuje un rectángulo alrededor de todo el código QR, con algo de margen. Escape cancela. | human-judgment | "Escape cancela": Spanish keyboards label the key "Esc". Suggest "… con algo de margen. Pulse Esc para cancelar." |
| `scanCaptureHintTouch` | 1 finger: frame the whole QR code with some margin. 2 fingers: move, zoom. Only the visible part of the page is captured. | 1 dedo: enmarque todo el código QR con algo de margen. 2 dedos: mover, ampliar. Solo se captura la parte visible de la página. | ok |  |
| `scanCaptureCancelled` | Screen capture cancelled. Nothing was saved. | Captura de pantalla cancelada. No se ha guardado nada. | ok |  |
| `scanCameraCancelled` | Camera closed. Nothing was saved. | Cámara cerrada. No se ha guardado nada. | ok |  |
| `scanMethodAndroidNote` | On Android, “Scan QR code” always shows the choice first, so no camera or file picker opens before you pick a method. | En Android, «Escanear código QR» muestra siempre primero la selección, así que no se abre ninguna cámara ni selector de archivos antes de que elija un método. | ok |  |
| `scanUsePhotoSub` | Opens the camera app (Firefox first asks: camera or media) | Abre la app de cámara (Firefox pregunta antes: cámara o archivos) | human-judgment | en says "camera or media"; es says "cámara o archivos". Correct only if Firefox for Android's Spanish prompt says "Archivos"; verify on device, otherwise "cámara o multimedia". |

## P4 Account management actions and confirmation dialogs (47 keys, only flagged keys listed)

| key | en | locale text | verdict | note |
|---|---|---|---|---|
| `reason_period` | period must be 10–300 seconds | el intervalo debe ser de 10–300 segundos | human-judgment | "de 10–300 segundos": more natural "de 10 a 300 segundos". |
| `errInvalid` | Invalid input: $REASON$ | Entrada no válida: $REASON$ | human-judgment | "Entrada" is the locale's term for a 2FA entry; here en means "input". Readable either way, but "Datos no válidos: $REASON$" avoids the collision. |

Keys considered fine: **45** of 47.

## P5 Remaining navigation and descriptive strings (101 keys, only flagged keys listed)

| key | en | locale text | verdict | note |
|---|---|---|---|---|
| `rowAuto` | Automatic, matching the font size | Automática, según la letra | suspect | "según la letra" does not say "matching the font size" (reads "according to the letter/font"). Suggest "Automática, según el tamaño de letra". |
| `rowEffectiveNote` | Effective row height in the popup: $PX$ px. | Altura de fila real en el popup: $PX$ px. | human-judgment | "popup" kept in English, also in `sortNote`, `contrastAdjustedDetail`, `scanScreenNote`; consistent. Alternative "ventana emergente"; decide once. |
| `sortNote` | Sorting applies to the popup display. The table of 2FA entries here keeps your manual order. | El orden se aplica a la vista del popup. La tabla de entradas 2FA de aquí mantiene su orden manual. | human-judgment | "La tabla de entradas 2FA de aquí" is awkward. Suggest "La tabla de entradas 2FA de esta página mantiene su orden manual." |
| `qrScan` | Take a photo with the camera app | Hacer una foto con la cámara | human-judgment | "Hacer una foto" (Spain) vs "Tomar una foto" (Latin America); also `scanUsePhoto`, `scanPhotoTap`, `scanCameraBlocked`. The `es` locale serves all Spanish browsers without `es_419`; decide the variant. |

Keys considered fine: **97** of 101.

## Terminology consistency

| Concept | Term(s) used in es | Keys with variants | Flag |
|---|---|---|---|
| master password | contraseña maestra | — | consistent |
| export password | contraseña de exportación | — | consistent; never confused with master password |
| vault | bóveda | — | consistent |
| 2FA entry / account | entrada 2FA; cuenta | "cuenta" only where en says "account"; **"Entrada" also used for "input" in `errInvalid`** | flag (human-judgment) |
| secret key | clave secreta; clave | "claves secretas" for en "secrets" in `exportPlainWarning` | consistent |
| encrypted backup / export | copia de seguridad (cifrada); copia; exportación cifrada | short "copia" = backup in `exportTitle`, `exportEncrypted`, `exportFile`, `recoverableTitle`, `restoreButton`, `restoreDone`, `replaceCheck`, `replaceChecking`, `replaceGainIntro`, `replaceCounts`, `restoreExportNote` | **flag: "copia" also means the kept copy (below) → suspect in `restoreExportNote`, `replaceGainIntro`, `replaceCounts`** |
| kept copy of current vault | copia cifrada; copia conservada | `replaceLoseIntro`, `replaceKeepsCopy`, `replaceDialogText`, `restoreExportNote`, `previousDiscardText` | collides with short "copia" = backup |
| restore | restaurar; recuperar | "recuperar" for bringing back the previous state (`replaceKeepsCopy`, `replaceDone`, `replaceDialogText`, `previousRestoreTitle`) | mirrors en Restore/Bring back; acceptable |
| replace | sustituir / sustitución | — | consistent |
| previous vault state | estado anterior de la bóveda | short "estado anterior" in `previousDiscard`, `previousRestoreTitle`; "bóveda anterior" in `previousRestore`, `previousRestored` | acceptable (labels next to the section title) |
| duplicate | duplicado/-a | — | consistent |
| auto-lock | bloqueo automático | — | consistent |
| popup | popup | `rowEffectiveNote`, `sortNote`, `contrastAdjustedDetail`, `scanScreenNote` | consistent; term choice **flag (human-judgment)** |
| QR scan | escanear código QR; escaneo; Escáner QR (tab) | — | consistent |
| screen region / screen capture | zona de pantalla; captura de pantalla | "captura (de pantalla)" = both live tab capture (`scanMethodScreen`, `scanCapScreen`) and screenshot (`qrIntro`, `scanCapImage`, `scanUseImageSub`) | **flag: ambiguous (human-judgment)** |
| take a photo | hacer (una) foto | `qrScan` "Hacer una foto" vs `scanUsePhoto` "Hacer foto" (quoted correctly in `scanPhotoTap`) | Spain variant; flag (human-judgment) |
| current vs present | actual | `replaceOverwritesCopy` uses "actual" for the kept previous state | **flag: suspect** |

## Objectively validated (no human judgment needed)

Mechanically guaranteed by `scripts/check-locale.mjs` (re-run on 2026-12-09: `node scripts/check-locale.mjs es` → "334 keys, 0 errors, 1 length warnings"):

- the key set equals `en` (334 keys, none missing, none extra);
- every `$NAME$`-style placeholder of `en` is present and unchanged, with matching `placeholders` definitions;
- `messages.json` is valid JSON; no message is empty; no HTML/markup in messages.

Additional check for this review: a script compared the placeholder tokens of every `es` message with `en` (0 differences), and every row with a placeholder was read for grammatical fit. **No placeholder misuse found.**

Register check: all imperatives and possessives use *usted* ("Elija", "su contraseña"); a scan for *tú* forms found none.

Not mechanically checkable (needs a human): meaning, register, idiom, regional variant, on-device layout.

## Summary

| Priority | keys | ok | suspect | human-judgment |
|---|---|---|---|---|
| P1 | 36 | 36 | 0 | 0 |
| P2 | 111 | 102 | 4 | 5 |
| P3 | 39 | 33 | 0 | 6 |
| P4 | 47 | 45 | 0 | 2 |
| P5 | 101 | 97 | 1 | 3 |
| **Total** | 334 | 313 | 5 | 16 |

Security meaning check (P1/P2): no text suggests password recovery, cloud or sync; no warning is weakened; master password and export password are always distinct terms.

### Top 5 for the native reviewer

1. "copia" = backup vs "copia" = kept copy of the current vault: `restoreExportNote`, `replaceGainIntro`, `replaceCounts` (suspect), plus `replaceCheck`, `replaceChecking`, `exportFile`.
2. `replaceOverwritesCopy`: "El actual … por su estado presente" can be read as replacing the current vault (suspect).
3. `rowAuto`: "según la letra" → "según el tamaño de letra" (suspect).
4. `scanMethodScreen` / `scanCapScreen` vs `scanCapImage`: "captura de pantalla" for both live capture and screenshot.
5. Regional variant ("Hacer una foto" vs "Tomar una foto", "Ajustes") and `scanUsePhotoSub` "archivos" vs en "media" against the real Firefox prompt.
