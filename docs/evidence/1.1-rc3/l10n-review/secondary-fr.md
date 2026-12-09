# Secondary translation review: French (`fr`)

**Machine-assisted secondary review by Claude, 2026-12-09. This is not a native-speaker or professional review and is not linguistic approval.**

Input: [fr.tsv](fr.tsv) (334 keys, RC3 `1.0.92`). The English text is the meaning to keep; German is the approved reference. Verdicts: `ok` = no problem seen; `suspect` = concrete problem, replacement proposed; `human-judgment` = acceptable, a native speaker should decide. Suggested replacements are proposals only; nothing in `src/` was changed.

Overall: the fr text keeps the security meaning of every P1/P2 key. Master password ("mot de passe principal") and export password ("mot de passe d'export") are never mixed up; the no-recovery warning (`setupWarning`) and the unencrypted-file warnings are at full strength. Findings are mostly style and one UI term.

## P1 Authentication, master password, vault unlock/lock (36 keys, all listed)

| key | en | locale text | verdict | note |
|---|---|---|---|---|
| `lockedTitle` | Locked | Verrouillé | ok |  |
| `lock` | Lock | Verrouiller | ok |  |
| `autoLock` | Auto-lock after (minutes) | Verrouillage automatique après (minutes) | ok |  |
| `idleLock` | Also lock when the computer is idle | Verrouiller aussi quand l'ordinateur est inactif | ok |  |
| `idleLockMinutes` | Idle time before locking (minutes) | Durée d'inactivité avant verrouillage (minutes) | ok |  |
| `idleLockNote` | Uses the browser's system idle detection and needs the optional “idle” permission. Whether a locked screen alone is detected depends on the browser and system; the auto-lock time above always applies. | Utilise la détection d'inactivité du système du navigateur et nécessite l'autorisation facultative « idle ». La détection d'un écran verrouillé seul dépend du navigateur et du système ; le délai de verrouillage automatique ci-dessus s'applique toujours. | ok |  |
| `idlePermissionDenied` | Permission not granted; the idle lock stays off. | Autorisation non accordée ; le verrouillage en cas d'inactivité reste désactivé. | ok |  |
| `errLocked` | Locked. Please unlock. | Verrouillé. Veuillez déverrouiller. | ok |  |
| `savedLocked` | The change was saved. The session was locked meanwhile; please unlock again. | La modification a été enregistrée. La session a été verrouillée entre-temps ; veuillez déverrouiller à nouveau. | ok |  |
| `passwordLabel` | Master password | Mot de passe principal | ok |  |
| `unlockButton` | Unlock | Déverrouiller | ok |  |
| `unlocking` | Checking password… | Vérification… | human-judgment | "Vérification…" drops "password"; the key is also the progress text of the setup/change-password forms. Closer to en/de: "Vérification du mot de passe…". |
| `unlockFailed` | Unlock failed. Please check the password. | Échec du déverrouillage. Vérifiez le mot de passe. | ok |  |
| `notInitialized` | Not set up yet. Create a master password in the settings. | Pas encore configuré. Créez un mot de passe principal dans les paramètres. | ok |  |
| `setupButton` | Set up | Configurer | ok |  |
| `setupTitle` | Create master password | Créer le mot de passe principal | ok |  |
| `setupWarning` | Your 2FA entries are encrypted with this password. There is no way to recover it: if you forget it, your 2FA entries are lost. Store it safely, e.g. in a password manager. | Vos entrées 2FA sont chiffrées avec ce mot de passe. Il est impossible de le récupérer : si vous l'oubliez, vos entrées 2FA sont perdues. Conservez-le en lieu sûr, par exemple dans un gestionnaire de mots de passe. | ok |  |
| `newPassword` | New master password | Nouveau mot de passe principal | ok |  |
| `confirmPassword` | Repeat new master password | Répéter le nouveau mot de passe principal | ok |  |
| `passwordRules` | At least 12 characters. Long passphrases are welcome; no special character rules. | Au moins 12 caractères. Les longues phrases de passe sont les bienvenues ; aucune règle de caractères spéciaux. | ok |  |
| `setupDone` | Master password created. The vault is unlocked. | Mot de passe principal créé. Le coffre est déverrouillé. | ok |  |
| `changePasswordTitle` | Change master password | Modifier le mot de passe principal | ok |  |
| `currentPassword` | Current master password | Mot de passe principal actuel | ok |  |
| `changePasswordButton` | Change password | Modifier le mot de passe | ok |  |
| `changePasswordNote` | After the change the vault is locked; unlock it with the new password. | Après la modification, le coffre est verrouillé ; déverrouillez-le avec le nouveau mot de passe. | ok |  |
| `passwordChanged` | Master password changed. Please unlock with the new password. | Mot de passe principal modifié. Veuillez déverrouiller avec le nouveau mot de passe. | ok |  |
| `reason_password` | password missing or too long | mot de passe manquant ou trop long | ok |  |
| `reason_password_short` | the password needs at least 12 characters | le mot de passe doit comporter au moins 12 caractères | ok |  |
| `reason_password_long` | the password is too long (max. 1024 characters) | le mot de passe est trop long (1024 caractères max.) | ok |  |
| `reason_password_mismatch` | the passwords do not match | les mots de passe ne correspondent pas | ok |  |
| `reason_current_password` | the current password is wrong | le mot de passe actuel est incorrect | ok |  |
| `reason_exists` | a vault already exists | un coffre existe déjà | ok |  |
| `reason_no_vault` | no vault found | aucun coffre trouvé | ok |  |
| `lockedDuringAction` | The session expired or was locked (automatic lock). The action was not carried out and nothing was changed. Unlock CTA and try again. | La session a expiré ou a été verrouillée (verrouillage automatique). L'action n'a pas été effectuée et rien n'a été modifié. Déverrouillez CTA et réessayez. | ok |  |
| `lockedHint` | The vault is locked or not set up yet. Unlock it above with your master password, or set one there. | Le coffre est verrouillé ou pas encore configuré. Déverrouillez-le ci-dessus avec votre mot de passe principal, ou créez-en un au même endroit. | ok |  |
| `scanUnlockFirst` | Unlock the vault to finish the QR import. | Déverrouillez le coffre pour terminer l'importation QR. | ok |  |

## P2 Backup, export, restore/replace/previous state, import, data-loss and delete warnings (111 keys, all listed)

| key | en | locale text | verdict | note |
|---|---|---|---|---|
| `delete` | Delete | Supprimer | ok |  |
| `confirmDelete` | Delete "$NAME$"? | Supprimer « $NAME$ » ? | ok |  |
| `deleted` | Deleted | Supprimé | ok |  |
| `importTitle` | Import: add entries (original extension totp.json or CTA unencrypted export) | Importer : ajouter des entrées (totp.json de l'extension d'origine ou export CTA non chiffré) | ok |  |
| `importPreviewNote` | Choose a file to see a preview. Nothing is saved until you confirm with your master password. Existing 2FA entries are never changed; duplicates are skipped; entries with the same name are kept. | Choisissez un fichier pour voir un aperçu. Rien n'est enregistré avant votre confirmation avec votre mot de passe principal. Les entrées 2FA existantes ne sont jamais modifiées ; les doublons sont ignorés ; les entrées portant le même nom sont conservées. | ok |  |
| `importApply` | Import | Importer | ok |  |
| `importCounts` | $NEW$ new, $DUP$ duplicates, $CONFLICT$ name conflicts, $NONAME$ without a name, $INVALID$ invalid | $NEW$ nouvelles, $DUP$ doublons, $CONFLICT$ conflits de nom, $NONAME$ sans nom, $INVALID$ non valides | ok |  |
| `statusNew` | New | Nouveau | human-judgment | Masculine "Nouveau", while `importCounts` says "nouvelles" (entrées). Suggest "Nouvelle" for agreement with "entrée". |
| `statusDuplicate` | Duplicate (skipped) | Doublon (ignoré) | ok |  |
| `statusNameConflict` | Name exists with a different key | Nom existant avec une autre clé | ok |  |
| `statusInvalid` | Invalid | Non valide | ok |  |
| `statusNeedsName` | No name: enter one | Sans nom : saisissez-en un | ok |  |
| `importNameLabel` | Name for the entry without a name | Nom pour l'entrée sans nom | ok |  |
| `importUnnamed` | Unnamed $N$ | Sans nom $N$ | ok |  |
| `importCancel` | Cancel | Annuler | ok |  |
| `importDone` | $COUNT$ 2FA entries imported. Delete the unencrypted file now: it contains your secret keys in plain text. | $COUNT$ entrées 2FA importées. Supprimez maintenant le fichier non chiffré : il contient vos clés secrètes en clair. | ok |  |
| `importDoneSkipped` | $IMPORTED$ 2FA entries imported, $SKIPPED$ skipped (reasons in the list below). Delete the unencrypted file now: it contains your secret keys in plain text. | $IMPORTED$ entrées 2FA importées, $SKIPPED$ ignorées (motifs dans la liste ci-dessous). Supprimez maintenant le fichier non chiffré : il contient vos clés secrètes en clair. | ok |  |
| `importSkippedSummary` | Show $COUNT$ skipped entries and reasons | Afficher les $COUNT$ entrées ignorées et les motifs | ok |  |
| `importCancelled` | Import cancelled. Nothing was saved. | Importation annulée. Rien n'a été enregistré. | ok |  |
| `reason_import_name` | every entry without a name needs a name | chaque entrée sans nom doit recevoir un nom | ok |  |
| `reason_import_nothing` | nothing to import (only duplicates or invalid entries) | rien à importer (uniquement des doublons ou des entrées non valides) | ok |  |
| `reason_import_too_many` | more than 1,000 2FA entries in total | plus de 1 000 entrées 2FA au total | ok |  |
| `importing` | Importing… | Importation… | ok |  |
| `importReread` | The file could not be read again. Choose it again for a new preview. | Le fichier n'a pas pu être relu. Choisissez-le à nouveau pour un nouvel aperçu. | ok |  |
| `importGeneratedName` | generated name, editable | nom généré, modifiable | ok |  |
| `reason_parameters` | algorithm, digits or period missing | algorithme, chiffres ou période manquants | ok |  |
| `reason_file_hash` | file check failed | contrôle du fichier échoué | human-judgment | Telegraphic. Suggest "échec du contrôle du fichier". |
| `reason_text` | the file is too large or unreadable | le fichier est trop volumineux ou illisible | ok |  |
| `reason_otpauth_migration` | exports from other authenticator apps (otpauth-migration) are not supported yet | les exports d'autres applications d'authentification (otpauth-migration) ne sont pas encore pris en charge | ok |  |
| `openRecovery` | Open recovery in settings | Ouvrir la restauration dans les paramètres | ok |  |
| `recoverableTitle` | Restore from backup | Restaurer depuis la sauvegarde | ok |  |
| `recoverableText` | The current vault is damaged, but a verified backup of the same password generation is available. Restoring it may lose the most recent change. | Le coffre actuel est endommagé, mais une sauvegarde vérifiée de la même génération de mot de passe est disponible. La restaurer peut faire perdre la modification la plus récente. | ok |  |
| `vaultDamaged` | The stored data is damaged and cannot be restored safely. Trying the password again does not help. Restore your 2FA entries from an encrypted export: remove CTA, install it again, set a master password and choose “Restore from an encrypted backup”. | Les données enregistrées sont endommagées et ne peuvent pas être restaurées de façon sûre. Réessayer le mot de passe n'y changera rien. Restaurez vos entrées 2FA depuis un export chiffré : supprimez CTA, réinstallez-le, définissez un mot de passe principal et choisissez « Restaurer depuis une sauvegarde chiffrée ». | ok | The quoted label «Restaurer depuis une sauvegarde chiffrée» has no identical UI string; the same is true in en, so this is a source-level point, not a translation defect. |
| `vaultDamagedShort` | The stored data is damaged. Open the settings to see how to restore your 2FA entries from an encrypted export. | Les données enregistrées sont endommagées. Ouvrez les paramètres pour savoir comment restaurer vos entrées 2FA depuis un export chiffré. | ok |  |
| `restoreConfirm` | I understand that the most recent change may be lost. | Je comprends que la modification la plus récente peut être perdue. | ok |  |
| `restoreButton` | Restore backup | Restaurer | human-judgment | Shortened to "Restaurer" (en "Restore backup"). Suggest "Restaurer la sauvegarde" if the layout allows. |
| `restoreDone` | Backup restored. The vault is unlocked. | Sauvegarde restaurée. Le coffre est déverrouillé. | ok |  |
| `reason_confirmation` | please confirm the restore | veuillez confirmer la restauration | ok |  |
| `exportTitle` | Export and backup | Export et sauvegarde | ok |  |
| `exportKind` | Format | Format | ok |  |
| `exportEncrypted` | Encrypted CTA backup (recommended) | Sauvegarde CTA chiffrée (recommandé) | human-judgment | "(recommandé)" does not agree with "sauvegarde" (f.). Invariant "(recommandé)" is common in UI; strict agreement: "(recommandée)". |
| `exportPlain` | Unencrypted CTA file (all parameters) | Fichier CTA non chiffré (tous les paramètres) | ok |  |
| `exportLegacy` | Unencrypted totp.json for the original extension | totp.json non chiffré pour l'extension d'origine | ok |  |
| `exportEncryptedNote` | The file is protected by its own export password. Without that password it cannot be opened, so store the password safely and separately from the file. | Le fichier est protégé par son propre mot de passe d'export. Sans ce mot de passe, il ne peut pas être ouvert : conservez donc ce mot de passe en lieu sûr et séparément du fichier. | ok |  |
| `exportPassword` | Export password | Mot de passe d'export | human-judgment | "export" as a noun ("mot de passe d'export") is used throughout, while import nouns use "importation". Consistent within itself; a native speaker should choose "export" or "exportation" for all ~15 keys at once. |
| `exportConfirm` | Repeat export password | Répéter le mot de passe d'export | ok |  |
| `exportUseMaster` | Use my master password as export password instead (not recommended) | Utiliser plutôt mon mot de passe principal comme mot de passe d'export (déconseillé) | ok |  |
| `exportPlainWarning` | Warning: this file contains all secrets unencrypted. Anyone who gets it can generate your codes. Create it only when needed, keep it offline and delete it afterwards. | Attention : ce fichier contient tous les secrets en clair. Toute personne qui l'obtient peut générer vos codes. Créez-le uniquement si nécessaire, conservez-le hors ligne et supprimez-le ensuite. | ok |  |
| `exportPlainConfirm` | I understand that this file is not encrypted | Je comprends que ce fichier n'est pas chiffré | ok |  |
| `legacyCompatible` | All $COUNT$ 2FA entries can be written to totp.json without losing information. | Les $COUNT$ entrées 2FA peuvent toutes être écrites dans totp.json sans perte d'information. | ok |  |
| `legacyIncompatible` | Not possible without losing information: the original extension supports only SHA-1, 6 digits and 30 seconds. Use the unencrypted CTA file instead. Affected 2FA entries: | Impossible sans perte d'information : l'extension d'origine ne prend en charge que SHA-1, 6 chiffres et 30 secondes. Utilisez plutôt le fichier CTA non chiffré. Entrées 2FA concernées : | ok |  |
| `exportButton` | Export | Exporter | ok |  |
| `exporting` | Creating export… | Création de l'export… | ok |  |
| `exportDone` | Encrypted export created ($COUNT$ 2FA entries) and handed to the browser for saving. Check the browser's downloads to confirm the file was saved; if you cancelled the save dialog, no file was saved. | Export chiffré créé ($COUNT$ entrées 2FA) et transmis au navigateur pour l'enregistrement. Vérifiez les téléchargements du navigateur pour confirmer que le fichier a été enregistré ; si vous avez annulé la boîte de dialogue d'enregistrement, aucun fichier n'a été enregistré. | ok |  |
| `exportPlainDone` | Unencrypted file created ($COUNT$ 2FA entries) and handed to the browser for saving. Check the browser's downloads to confirm it was saved, and delete the file as soon as you no longer need it. | Fichier non chiffré créé ($COUNT$ entrées 2FA) et transmis au navigateur pour l'enregistrement. Vérifiez les téléchargements du navigateur pour confirmer qu'il a été enregistré, et supprimez le fichier dès que vous n'en avez plus besoin. | ok |  |
| `restoreExportTitle` | Restore: replace the vault with an encrypted backup | Restaurer : remplacer le coffre par une sauvegarde chiffrée | ok |  |
| `restoreExportNote` | Unlike the import, this adds nothing: your current 2FA entries are completely replaced by the backup. You enter the export password and your master password once; CTA checks the backup and shows what would change. Your current state is kept as an encrypted copy, and your master password stays the same. | Contrairement à l'importation, rien n'est ajouté : vos entrées 2FA actuelles sont entièrement remplacées par la sauvegarde. Vous saisissez une fois le mot de passe d'export et votre mot de passe principal ; CTA vérifie la sauvegarde et montre ce qui changerait. Votre état actuel est conservé sous forme de copie chiffrée, et votre mot de passe principal reste le même. | ok |  |
| `exportFile` | Backup file | Sauvegarde | human-judgment | File-input label shortened to "Sauvegarde" (en "Backup file"). Suggest "Fichier de sauvegarde". |
| `restoreExportButton` | Restore | Restaurer | ok |  |
| `restoreExportDone` | $COUNT$ 2FA entries restored. | $COUNT$ entrées 2FA restaurées. | ok |  |
| `reason_export_password_same` | the export password must differ from the master password (or choose the master-password option) | le mot de passe d'export doit être différent du mot de passe principal (ou choisissez l'option du mot de passe principal) | ok |  |
| `reason_kind` | unknown export format | format d'export inconnu | ok |  |
| `reason_legacy_incompatible` | some 2FA entries cannot be represented in totp.json | certaines entrées 2FA ne peuvent pas être représentées dans totp.json | ok |  |
| `reason_export_verify` | the export could not be verified; no file was created | l'export n'a pas pu être vérifié ; aucun fichier n'a été créé | ok |  |
| `reason_vault_not_empty` | restoring works only into an empty vault; your existing 2FA entries stay unchanged | la restauration n'est possible que dans un coffre vide ; vos entrées 2FA existantes restent inchangées | ok |  |
| `reason_import_decrypt` | wrong export password or damaged file | mot de passe d'export incorrect ou fichier endommagé | ok |  |
| `restoreWrongMaster` | The master password of this vault is wrong. Nothing was restored. | Le mot de passe principal de ce coffre est incorrect. Rien n'a été restauré. | ok |  |
| `restoreDecryptFailed` | The backup could not be decrypted: the export password is wrong or the file is damaged. Nothing was restored. | La sauvegarde n'a pas pu être déchiffrée : le mot de passe d'export est incorrect ou le fichier est endommagé. Rien n'a été restauré. | ok |  |
| `replaceCheck` | Check backup | Vérifier | human-judgment | Shortened to "Vérifier" (en "Check backup"). Suggest "Vérifier la sauvegarde" if the layout allows. |
| `replaceChecking` | Checking the backup … | Vérification de la sauvegarde… | ok |  |
| `replaceLoseIntro` | These $COUNT$ entries exist only in your current vault; after the replacement they are only in the kept copy: | Ces $COUNT$ entrées n'existent que dans votre coffre actuel ; après le remplacement, elles ne seront plus que dans la copie conservée : | ok |  |
| `replaceLoseNone` | Every entry of your current vault is also in the backup. | Chaque entrée de votre coffre actuel figure aussi dans la sauvegarde. | ok |  |
| `replaceMore` | … and $COUNT$ more | … et $COUNT$ de plus | human-judgment | "… et $COUNT$ de plus" is understandable; more idiomatic: "… et $COUNT$ autres". |
| `replaceKeepsCopy` | Before the replacement, your current state is saved and verified as an encrypted copy. You can bring it back afterwards under "Previous vault state" until you discard the copy, replace again or change your master password. | Avant le remplacement, votre état actuel est enregistré et vérifié sous forme de copie chiffrée. Vous pourrez ensuite le rétablir sous « État précédent du coffre », tant que vous ne supprimez pas la copie, ne remplacez pas à nouveau le coffre et ne modifiez pas votre mot de passe principal. | ok |  |
| `replacing` | Working … | En cours… | ok |  |
| `replaceDone` | Vault replaced: it now holds the $NEW$ 2FA entries of the backup. Your previous state with $OLD$ entries is kept encrypted and can be brought back below under "Previous vault state". | Coffre remplacé : il contient maintenant les $NEW$ entrées 2FA de la sauvegarde. Votre état précédent avec $OLD$ entrées est conservé chiffré et peut être rétabli ci-dessous sous « État précédent du coffre ». | ok |  |
| `replaceCancelled` | Cancelled. Nothing was changed. | Annulé. Rien n'a été modifié. | ok |  |
| `replaceFailed` | The replacement failed. Your vault is unchanged; you can try again. | Le remplacement a échoué. Votre coffre est inchangé ; vous pouvez réessayer. | ok |  |
| `replaceConflict` | Your vault changed after the check. Nothing was replaced. Please check the backup again. | Votre coffre a changé après la vérification. Rien n'a été remplacé. Veuillez vérifier à nouveau la sauvegarde. | ok |  |
| `replaceTooMany` | The backup holds more than 1,000 2FA entries. Nothing was changed. | La sauvegarde contient plus de 1 000 entrées 2FA. Rien n'a été modifié. | ok |  |
| `replaceInvalidFile` | The file is not a valid encrypted CTA backup. Nothing was changed. | Le fichier n'est pas une sauvegarde CTA chiffrée valide. Rien n'a été modifié. | ok |  |
| `previousText` | Previous vault state from $WHEN$ with $COUNT$ 2FA entries – kept encrypted, opened by your master password. | État précédent du coffre du $WHEN$ avec $COUNT$ entrées 2FA – conservé chiffré, ouvert avec votre mot de passe principal. | ok |  |
| `previousTitle` | Previous vault state | État précédent du coffre | ok |  |
| `previousRestore` | Restore previous vault | Restaurer le coffre précédent | ok | "Restaurer" here, "Rétablir" in `previousRestoreTitle`/`replaceKeepsCopy`; mirrors en (Restore / Bring back). |
| `previousDiscard` | Delete previous vault state | Supprimer l'état précédent du coffre | ok |  |
| `previousRestored` | Previous vault restored: $COUNT$ 2FA entries. The replaced state is now the previous vault state. | Coffre précédent restauré : $COUNT$ entrées 2FA. L'état remplacé est désormais l'état précédent du coffre. | ok |  |
| `previousDiscarded` | The previous vault state was deleted. | L'état précédent du coffre a été supprimé. | ok |  |
| `previousGone` | There is no previous vault state any more. Nothing was changed. | Il n'y a plus d'état précédent du coffre. Rien n'a été modifié. | ok |  |
| `replaceOverwritesCopy` | There is always exactly one kept previous vault state. The current one from $WHEN$ will be replaced by your present state. | Il existe toujours un seul état précédent du coffre conservé. Celui du $WHEN$ sera remplacé par votre état actuel. | ok |  |
| `changePreviousText` | Only relevant if you change the master password: the previous vault state from $WHEN$ is encrypted with your current master password and would be deleted by the change. If you still need it, restore it first under "Restore" or export your entries. | Concerne uniquement la modification du mot de passe principal : l'état précédent du coffre du $WHEN$ est chiffré avec votre mot de passe principal actuel et serait supprimé par la modification. Si vous en avez encore besoin, restaurez-le d'abord via « Restaurer » ou exportez vos entrées. | ok |  |
| `changePreviousConfirm` | I understand that the previous vault state is deleted when I change the password. | Je comprends que l'état précédent du coffre sera supprimé si je modifie le mot de passe. | ok |  |
| `changePreviousNeeded` | Please confirm first that the previous vault state may be deleted. The password was not changed. | Veuillez d'abord confirmer que l'état précédent du coffre peut être supprimé. Le mot de passe n'a pas été modifié. | ok |  |
| `replaceCheckNote` | Checking changes nothing yet. | La vérification ne modifie encore rien. | human-judgment | "ne modifie encore rien" is slightly awkward. Suggest "La vérification ne modifie rien pour l'instant." |
| `replacePreviewTitle` | Preview | Aperçu | ok |  |
| `replaceCounts` | Current $CURRENT$ entries · backup $BACKUP$ entries · in both $BOTH$. | Actuel : $CURRENT$ entrées · sauvegarde : $BACKUP$ entrées · dans les deux : $BOTH$. | ok |  |
| `restorePreviewEmpty` | Your vault is empty. The backup holds $COUNT$ 2FA entries. | Votre coffre est vide. La sauvegarde contient $COUNT$ entrées 2FA. | ok |  |
| `replaceGainIntro` | Only in the backup ($COUNT$): | Uniquement dans la sauvegarde ($COUNT$) : | ok |  |
| `replaceNow` | Replace vault now | Remplacer le coffre | ok | Shortened ("now" dropped); the dialog title carries "maintenant". |
| `replaceDialogTitle` | Replace the vault now? | Remplacer le coffre maintenant ? | ok |  |
| `replaceDialogText` | Your $CURRENT$ current 2FA entries will be replaced by the $BACKUP$ entries of the backup. The current state is kept as an encrypted copy and can be brought back under "Previous vault state". | Vos $CURRENT$ entrées 2FA actuelles seront remplacées par les $BACKUP$ entrées de la sauvegarde. L'état actuel est conservé sous forme de copie chiffrée et peut être rétabli sous « État précédent du coffre ». | ok |  |
| `replaceDialogConfirm` | Replace | Remplacer | ok |  |
| `replaceExpired` | The check is no longer valid (after 3 minutes, a lock or a change). Nothing was changed. Enter the passwords and check the backup again; the file stays selected. | La vérification n'est plus valide (après 3 minutes, un verrouillage ou une modification). Rien n'a été modifié. Saisissez les mots de passe et vérifiez à nouveau la sauvegarde ; le fichier reste sélectionné. | ok |  |
| `replaceTooLarge` | The backup is too large to restore. Nothing was changed. | La sauvegarde est trop volumineuse pour être restaurée. Rien n'a été modifié. | ok |  |
| `previousRestoreTitle` | Bring back the previous vault state? | Rétablir l'état précédent du coffre ? | ok |  |
| `previousRestoreText` | Your current state ($CURRENT$ entries) and the previous vault state from $WHEN$ ($COUNT$ entries) are exchanged. Nothing is lost: your current state is kept as the previous vault state afterwards. | Votre état actuel ($CURRENT$ entrées) et l'état précédent du coffre du $WHEN$ ($COUNT$ entrées) sont échangés. Rien n'est perdu : votre état actuel est ensuite conservé comme état précédent du coffre. | ok |  |
| `previousRestoreConfirm` | Exchange | Échanger | ok |  |
| `previousDiscardTitle` | Delete the previous vault state permanently? | Supprimer définitivement l'état précédent du coffre ? | ok |  |
| `previousDiscardText` | The encrypted copy from $WHEN$ with $COUNT$ entries will be deleted. This cannot be undone. Your current entries stay unchanged. | La copie chiffrée du $WHEN$ avec $COUNT$ entrées sera supprimée. Cette action est irréversible. Vos entrées actuelles restent inchangées. | ok |  |
| `previousDiscardConfirm` | Delete permanently | Supprimer définitivement | ok |  |
| `replaceVerified` | Backup verified successfully. Your vault has not been changed. | Sauvegarde vérifiée avec succès. Votre coffre n'a pas été modifié. | ok |  |
| `previousAgeNote` | Note: Your previous vault state is more than 30 days old. You can still restore or delete it if you no longer need it. | Remarque : votre état précédent du coffre date de plus de 30 jours. Vous pouvez toujours le restaurer, ou le supprimer si vous n'en avez plus besoin. | ok |  |

## P3 Permissions, privacy, security explanations (site highlighting, camera, screen capture, secret key) (39 keys, all listed)

| key | en | locale text | verdict | note |
|---|---|---|---|---|
| `fieldSecret` | Secret key | Clé secrète | ok |  |
| `fieldSecretKeep` | Leave empty to keep the current key. | Laissez vide pour conserver la clé actuelle. | ok |  |
| `reason_secret_format` | secret key is not valid Base32 | la clé secrète n'est pas en Base32 valide | ok |  |
| `secretWeak` | Short key (fewer than 16 characters): it works, but it is weaker than usual. Check that you copied the whole key. | Clé courte (moins de 16 caractères) : elle fonctionne, mais elle est plus faible que d'habitude. Vérifiez que vous avez copié la clé entière. | ok |  |
| `savedWeak` | Saved. Note: the key is shorter than 16 characters (weak but usable). | Enregistré. Remarque : la clé fait moins de 16 caractères (faible mais utilisable). | ok |  |
| `warnShort` | short key | clé courte | ok |  |
| `fieldUrlHint` | Used to highlight matching accounts when visiting this website. | Sert à mettre en évidence les comptes correspondants lorsque vous visitez ce site web. | ok |  |
| `qrIntro` | Scan the QR code a service shows, choose a screenshot, or paste an otpauth:// link. The image is decoded on this device and not stored. | Scannez le code QR affiché par un service, choisissez une capture d'écran ou collez un lien otpauth://. L'image est décodée sur cet appareil et n'est pas conservée. | ok |  |
| `qrShowSecret` | Show key | Afficher la clé | ok |  |
| `qrHideSecret` | Hide key | Masquer la clé | ok |  |
| `qrDiscarded` | Discarded. Nothing was saved. | Abandonné. Rien n'a été enregistré. | ok |  |
| `reason_otpauth_secret` | the link has no valid secret key | le lien ne contient pas de clé secrète valide | ok |  |
| `scanMethodNote` | Automatic uses the screen capture of the current page first. If a method is unavailable or refused, the next one is offered. | En mode automatique, la capture de la page actuelle est utilisée en premier. Si une méthode n'est pas disponible ou est refusée, la suivante est proposée. | ok |  |
| `scanMethodScreen` | Screen capture | Capture d'écran | human-judgment | "Capture d'écran" (live capture of the tab) is the same phrase the locale uses for a screenshot file (`qrIntro`, `scanCapImage`, `scanUseImageSub`). Suggest "Capture de la page" (already used in `scanMethodNote`). |
| `scanCapScreen` | Screen capture | Capture d'écran | human-judgment | Same ambiguity; in the "Méthodes disponibles" list it sits next to "Image ou capture d'écran". Suggest "Capture de la page". |
| `scanCapImage` | Image or screenshot | Image ou capture d'écran | human-judgment | "capture d'écran" = screenshot here, but = live tab capture in `scanCapScreen`. Keep if `scanCapScreen` is renamed. |
| `scanCameraNote` | The list shows the cameras the browser allows. Names appear after the camera has been allowed once. | La liste affiche les caméras autorisées par le navigateur. Les noms apparaissent une fois la caméra autorisée. | ok |  |
| `scanCapUnknown` | available (the browser asks for permission) | disponible (le navigateur demande l'autorisation) | ok |  |
| `scanCapDenied` | permission refused | autorisation refusée | ok |  |
| `scanCapRestricted` | not possible here | impossible ici | ok |  |
| `scanCapBlocked` | blocked by this browser for extensions (use the camera app photo) | bloqué par ce navigateur pour les extensions (utilisez une photo de l'appareil photo) | ok |  |
| `scanCameraBlocked` | This browser does not allow extensions to use the live camera. Take a photo with the camera app instead. | Ce navigateur n'autorise pas les extensions à utiliser la caméra en direct. Prenez plutôt une photo avec l'appareil photo. | ok |  |
| `scanCapScreenPopup` | available from the CTA button on the page with the QR code | disponible via le bouton CTA sur la page contenant le code QR | ok |  |
| `scanScreenNote` | Screen capture takes only the visible part of the current browser tab when you choose it in the CTA popup. It never records your screen or other apps. | La capture d'écran ne prend que la partie visible de l'onglet actuel lorsque vous la choisissez dans la fenêtre popup de CTA. Elle n'enregistre jamais votre écran ni d'autres applications. | ok |  |
| `scanCameraDenied` | Camera access was refused. Choose an image or paste a link instead, or allow the camera and try again in the QR Scanner tab. | L'accès à la caméra a été refusé. Choisissez plutôt une image ou collez un lien, ou autorisez la caméra et réessayez dans l'onglet Scanner QR. | ok |  |
| `scanCameraDeniedRetry` | Camera access was refused earlier. Use “Try the camera again” in the QR Scanner tab, or choose an image. | L'accès à la caméra a été refusé précédemment. Utilisez « Réessayer la caméra » dans l'onglet Scanner QR, ou choisissez une image. | ok |  |
| `reason_screen_unavailable` | this browser does not offer screen capture | ce navigateur ne propose pas la capture d'écran | ok |  |
| `reason_screen_restricted` | this page cannot be captured (browser or store pages, or no permission for this tab) | cette page ne peut pas être capturée (pages du navigateur ou de la boutique, ou pas d'autorisation pour cet onglet) | ok |  |
| `scanUseScreen` | Capture a screen region | Capturer une zone de l'écran | ok |  |
| `scanScreenFromPopup` | Open the web page with the QR code, click the CTA button and choose “Capture a screen region”. | Ouvrez la page web contenant le code QR, cliquez sur le bouton CTA et choisissez « Capturer une zone de l'écran ». | ok |  |
| `scanScreenNoSource` | For a screen region, open CTA on the web page with the QR code: menu (⋮) → Extensions → CTA → “Scan QR code” → “Capture a screen region”. | Pour une zone de l'écran, ouvrez CTA sur la page web contenant le code QR : menu (⋮) → Extensions → CTA → « Scanner un code QR » → « Capturer une zone de l'écran ». | ok |  |
| `scanScreenSourceLost` | The web page cannot be captured again (it changed or was closed). Open CTA there again from the menu. | La page web ne peut pas être capturée à nouveau (elle a changé ou a été fermée). Rouvrez CTA sur cette page depuis le menu. | ok |  |
| `scanCapScreenRecapture` | captures the web page you opened CTA on again | capture à nouveau la page web depuis laquelle vous avez ouvert CTA | ok |  |
| `scanCaptureHint` | Draw a rectangle around the whole QR code, with a little margin. Escape cancels. | Tracez un rectangle autour de tout le code QR, avec une petite marge. Escape pour annuler. | suspect | "Escape" is the English key name; French keyboards and UIs use "Échap". Suggest: "Tracez un rectangle autour de tout le code QR, avec une petite marge. Échap pour annuler." |
| `scanCaptureHintTouch` | 1 finger: frame the whole QR code with some margin. 2 fingers: move, zoom. Only the visible part of the page is captured. | 1 doigt : encadrez tout le code QR avec une marge. 2 doigts : déplacer, zoomer. Seule la partie visible de la page est capturée. | ok |  |
| `scanCaptureCancelled` | Screen capture cancelled. Nothing was saved. | Capture d'écran annulée. Rien n'a été enregistré. | ok |  |
| `scanCameraCancelled` | Camera closed. Nothing was saved. | Caméra fermée. Rien n'a été enregistré. | ok |  |
| `scanMethodAndroidNote` | On Android, “Scan QR code” always shows the choice first, so no camera or file picker opens before you pick a method. | Sur Android, « Scanner un code QR » affiche toujours le choix en premier : aucune caméra ni aucun sélecteur de fichiers ne s'ouvre avant que vous choisissiez une méthode. | ok |  |
| `scanUsePhotoSub` | Opens the camera app (Firefox first asks: camera or media) | Ouvre l'appareil photo (Firefox demande d'abord : caméra ou médias) | human-judgment | Should match Firefox for Android's own French prompt ("caméra ou médias" is a literal rendering of en); verify on device. |

## P4 Account management actions and confirmation dialogs (47 keys, only flagged keys listed)

No keys flagged.

Keys considered fine: **47** of 47.

## P5 Remaining navigation and descriptive strings (101 keys, only flagged keys listed)

| key | en | locale text | verdict | note |
|---|---|---|---|---|
| `rowEffectiveNote` | Effective row height in the popup: $PX$ px. | Hauteur de ligne effective dans la fenêtre popup : $PX$ px. | human-judgment | "fenêtre popup": also in `sortNote`, `contrastAdjustedDetail`, `scanScreenNote`; consistent, but Mozilla/Microsoft French use "fenêtre contextuelle". Decide once for all four keys. |
| `previewName1` | Example Mail 01 | Courriel démo 01 | human-judgment | "Courriel" is Québec-leaning (France: "Messagerie"/"E-mail"); capitalisation differs from "Cloud Démo 02". Sample names only. |

Keys considered fine: **99** of 101.

## Terminology consistency

| Concept | Term(s) used in fr | Keys with variants | Flag |
|---|---|---|---|
| master password | mot de passe principal | — (all P1/P2 keys) | consistent |
| export password | mot de passe d'export | — (`exportPassword`, `exportConfirm`, `restoreExportNote`, `reason_*`, `replaceExpired` "les mots de passe") | consistent; never confused with master password |
| vault | coffre | — | consistent |
| 2FA entry / account | entrée 2FA; compte | "compte" only where en says "account" (`fieldUrlHint`, `qrAdd`, `manualTitle`, `reason_duplicate`, `qrDuplicate`) | consistent with en |
| secret key | clé secrète; clé | short "clé" in `fieldSecretKeep`, `qrShowSecret`, `secretWeak`, `warnShort`; "secrets" in `exportPlainWarning` (en "secrets") | consistent with en |
| encrypted backup / export | sauvegarde (CTA) chiffrée; export chiffré | "export chiffré" in `vaultDamaged`, `vaultDamagedShort`, `exportDone` (mirrors en "encrypted export") | consistent with en; "export" vs "importation" noun style: **flag (human-judgment)** |
| restore | restaurer; rétablir | "rétablir" for bringing back the previous state (`replaceKeepsCopy`, `replaceDone`, `replaceDialogText`, `previousRestoreTitle`) | mirrors en Restore/Bring back; acceptable |
| replace | remplacer / remplacement | — | consistent |
| previous vault state | état précédent du coffre | `previousRestore`/`previousRestored` "coffre précédent" (en "previous vault") | consistent with en |
| kept copy | copie (chiffrée / conservée) | — ; distinct from "sauvegarde" | consistent, no backup/copy ambiguity |
| duplicate | doublon | — | consistent |
| auto-lock | verrouillage automatique | — | consistent |
| popup | fenêtre popup | `rowEffectiveNote`, `sortNote`, `contrastAdjustedDetail`, `scanScreenNote` | consistent; term choice **flag (human-judgment)** |
| QR scan | scanner un code QR; scan; Scanner QR (tab) | — | consistent |
| screen region / screen capture | zone de l'écran; capture d'écran | "capture d'écran" = both live tab capture (`scanMethodScreen`, `scanCapScreen`, `scanUseScreen` context) and screenshot file (`qrIntro`, `scanCapImage`, `scanUseImageSub`) | **flag: ambiguous (human-judgment)** |
| delete / discard | supprimer | discard (`replaceKeepsCopy`) also "supprimer"; `qrDiscarded` "Abandonné" | acceptable |
| Escape key | Escape | `scanCaptureHint` | **flag: suspect, use "Échap"** |

## Objectively validated (no human judgment needed)

Mechanically guaranteed by `scripts/check-locale.mjs` (re-run on 2026-12-09: `node scripts/check-locale.mjs fr` → "334 keys, 0 errors, 1 length warnings"):

- the key set equals `en` (334 keys, none missing, none extra);
- every `$NAME$`-style placeholder of `en` is present and unchanged, with matching `placeholders` definitions;
- `messages.json` is valid JSON; no message is empty; no HTML/markup in messages.

Additional check for this review: a script compared the placeholder tokens of every `fr` message with `en` (0 differences), and every row with a placeholder was read for grammatical fit. **No placeholder misuse found.**

Typographic observation (not an error of the checks): fr messages contain no non-breaking spaces (U+00A0/U+202F). French typography puts a non-breaking space before `: ; ? !` and inside « »; with normal spaces a line break can separate "?" or "»" from the word (e.g. `confirmDelete`, `replaceDialogTitle`). `human-judgment`, applies to the whole file.

Not mechanically checkable (needs a human): meaning, register, idiom, regional variant, on-device layout.

## Summary

| Priority | keys | ok | suspect | human-judgment |
|---|---|---|---|---|
| P1 | 36 | 35 | 0 | 1 |
| P2 | 111 | 102 | 0 | 9 |
| P3 | 39 | 34 | 1 | 4 |
| P4 | 47 | 47 | 0 | 0 |
| P5 | 101 | 99 | 0 | 2 |
| **Total** | 334 | 317 | 1 | 16 |

Security meaning check (P1/P2): no text suggests password recovery, cloud or sync; no warning is weakened; master password and export password are always distinct terms.

### Top 5 for the native reviewer

1. `scanMethodScreen` / `scanCapScreen` vs `scanCapImage`: "capture d'écran" means both live tab capture and screenshot file; decide a distinct term (e.g. "Capture de la page").
2. `scanCaptureHint`: "Escape" → "Échap".
3. `exportPassword` and all export nouns: "export" vs "exportation" (import side uses "importation"); decide once.
4. Shortened restore/backup buttons and labels: `restoreButton`, `replaceCheck`, `exportFile` (layout vs clarity).
5. "fenêtre popup" vs "fenêtre contextuelle", and non-breaking spaces before `: ; ? !` and inside « » across the file.
