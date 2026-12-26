# Release notes 1.3.0

Status: **draft, not released.** The shared-vault part becomes final only after the owner's manual checks RC-8 to
RC-10 ([RELEASE-CHECKLIST-1.3.0.md](RELEASE-CHECKLIST-1.3.0.md)) and the merge of PR #182.

| Feature | Firefox desktop (140+) | Firefox for Android (142+) | Chrome, Edge (148+) |
|---|---|---|---|
| Shared vault with automatic sync, conflict notice and choices | yes | yes | **no**, not offered |
| Vault tab, password fields, large backups | yes | yes | yes |

## English

- **Shared vault, optional, Firefox on desktop and Android only** (#24): use the same 2FA entries on several
  devices. CTA keeps one encrypted file on your own Nextcloud or WebDAV server, protected by one master password.
  Set it up under Settings → Vault. Before a device joins, CTA shows what will be merged. **CTA for Chrome and Edge
  does not have this feature.**
  - Changes sync by themselves while CTA is unlocked with the master password; "Sync now" stays available. On
    Android, CTA catches up when you return to it. Your codes keep working offline.
  - If an entry was changed or deleted in two places, the popup shows how many decisions are open and takes you to
    them. Settings shows both versions side by side and says what each choice does.
  - Anyone who gets hold of the file can try to guess the master password, so use a strong one. The master password
    cannot be changed while a shared vault is connected.
  - Without a shared vault, CTA makes no network requests. With one, it contacts only the server you entered.
- **New "Vault" tab in Settings** (#24): import and restore, export and backup are now in one place.
- **Easier password entry** (#175, #177): every password field has a button to show what you typed. Messages
  appear at the field, and what you entered stays so that you only correct it. A wrong current password when
  changing the master password still locks the vault.
- **Fixed** (#166): encrypted backups with more than 1,000 entries can be restored, including ones you already have.
- **Translations:** the new texts other than German and English are machine-assisted drafts without native-speaker
  review.

## Deutsch

- **Gemeinsamer Tresor, freiwillig, nur in Firefox am Computer und unter Android** (#24): Nutze dieselben
  2FA-Einträge auf mehreren Geräten. CTA legt dafür eine verschlüsselte Datei auf deinem eigenen Nextcloud- oder
  WebDAV-Server ab, geschützt durch ein gemeinsames Master-Passwort. Du richtest das unter Einstellungen → Tresor
  ein. Bevor ein Gerät dazukommt, zeigt CTA, was zusammengeführt wird. **CTA für Chrome und Edge hat diese Funktion
  nicht.**
  - Änderungen werden automatisch abgeglichen, solange CTA mit dem Master-Passwort entsperrt ist; „Jetzt
    synchronisieren“ gibt es weiterhin. Unter Android holt CTA alles nach, sobald du zurückkehrst. Deine Codes
    funktionieren auch offline.
  - Wurde ein Eintrag an zwei Stellen geändert oder gelöscht, zeigt das Popup die Zahl der offenen Entscheidungen
    und führt dich dorthin. Die Einstellungen zeigen beide Versionen nebeneinander und sagen, was jede Auswahl bewirkt.
  - Wer an die Datei gelangt, kann versuchen, das Master-Passwort zu erraten. Verwende deshalb ein starkes. Solange
    ein gemeinsamer Tresor verbunden ist, lässt sich das Master-Passwort nicht ändern.
  - Ohne gemeinsamen Tresor sendet CTA keine Netzwerkanfragen. Mit ihm nimmt CTA nur Verbindung zu dem Server auf,
    den du eingetragen hast.
- **Neuer Tab „Tresor“ in den Einstellungen** (#24): Import, Wiederherstellung, Export und Sicherung stehen jetzt an
  einer Stelle.
- **Passwörter leichter eingeben** (#175, #177): Jedes Passwortfeld hat einen Knopf zum Anzeigen. Meldungen stehen
  direkt am Feld, und deine Eingaben bleiben zum Korrigieren stehen. Ein falsches aktuelles Passwort beim Ändern des
  Master-Passworts sperrt den Tresor weiterhin.
- **Behoben** (#166): Verschlüsselte Sicherungen mit mehr als 1.000 Einträgen lassen sich wiederherstellen, auch
  bereits vorhandene.
- **Übersetzungen:** Die neuen Texte außer Deutsch und Englisch sind maschinengestützte Entwürfe ohne Prüfung durch
  Muttersprachler.
