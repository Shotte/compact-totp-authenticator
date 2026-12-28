# Release notes 1.3.0

Status: **draft, not released.** The manual checks of the shared vault passed on 2026-12-28:
RC-21 to RC-25 ([RELEASE-CHECKLIST-1.3.0.md](RELEASE-CHECKLIST-1.3.0.md)). The text becomes final with the merge of PR #182.

| Feature | Firefox desktop (140+) | Firefox for Android (142+) | Chrome, Edge (148+) |
|---|---|---|---|
| Shared vault with automatic sync, conflict notice and choices | yes | yes | **no**, not offered |
| Vault tab, password fields, large backups | yes | yes | yes |

## English

- **Shared vault, optional, Firefox on desktop and Android only** (#24): use the same 2FA entries on several
  devices. CTA keeps one encrypted file on your own Nextcloud or WebDAV server, protected by a shared vault password
  of its own. Set it up under Settings → Vault. Before a device joins, CTA shows what will be merged. **CTA for Chrome and Edge
  does not have this feature.**
  - Changes sync by themselves while CTA is unlocked with your password; "Sync now" stays available. On
    Android, CTA catches up when you return to it. Your codes keep working offline.
  - If an entry was changed or deleted in two places, the popup shows how many decisions are open and takes you to
    them. Settings shows both versions side by side and says what each choice does.
  - Anyone who gets hold of the file can try to guess the shared vault password, so use a strong one.
  - **Two independent passwords:** the local CTA password unlocks CTA on one device, the shared vault password is only
    for the shared file. Joining, or changing one of them, never changes the other.
  - You can change the shared vault password on any device if you know the current one. Your other devices keep working offline and ask for the
    new one once. The popup also tells you when a sync needs you, for example after a refused login.
  - Store the shared vault password safely: nobody can reset it. If it is lost, do not delete the file on the server; the
    [user guide](USER-GUIDE.md) (section 5) describes how to move to a replacement without losing entries.
  - Without a shared vault, CTA makes no network requests. With one, it contacts only the server you entered.
- **New "Vault" tab in Settings** (#24): import and restore, export and backup are now in one place.
- **New name:** the former "master password" is now called "local CTA password". It stays valid unchanged.
- **Easier password entry** (#175, #177): every password field has a button to show what you typed. Messages
  appear at the field, and what you entered stays so that you only correct it. A wrong current password when
  changing the local CTA password still locks the vault.
- **Clearer feedback in Settings:** after editing, moving or marking an entry, the result stands at that entry, and
  messages stay in view without scrolling.
- **Fixed** (#166): encrypted backups with more than 1,000 entries can be restored, including ones you already have.
- **Translations:** the new texts other than German and English are machine-assisted drafts without native-speaker
  review.

## Deutsch

- **Gemeinsamer Tresor, freiwillig, nur in Firefox am Computer und unter Android** (#24): Nutze dieselben
  2FA-Einträge auf mehreren Geräten. CTA legt dafür eine verschlüsselte Datei auf deinem eigenen Nextcloud- oder
  WebDAV-Server ab, geschützt durch ein eigenes Tresor-Passwort. Du richtest das unter Einstellungen → Tresor
  ein. Bevor ein Gerät dazukommt, zeigt CTA, was zusammengeführt wird. **CTA für Chrome und Edge hat diese Funktion
  nicht.**
  - Änderungen werden automatisch abgeglichen, solange CTA mit deinem Passwort entsperrt ist; „Jetzt
    synchronisieren“ gibt es weiterhin. Unter Android holt CTA alles nach, sobald du zurückkehrst. Deine Codes
    funktionieren auch offline.
  - Wurde ein Eintrag an zwei Stellen geändert oder gelöscht, zeigt das Popup die Zahl der offenen Entscheidungen
    und führt dich dorthin. Die Einstellungen zeigen beide Versionen nebeneinander und sagen, was jede Auswahl bewirkt.
  - Wer an die Datei gelangt, kann versuchen, das Passwort des gemeinsamen Tresors zu erraten. Verwende deshalb ein
    starkes.
  - **Zwei unabhängige Passwörter:** Das lokale CTA-Passwort entsperrt CTA auf einem Gerät, das Passwort des gemeinsamen
    Tresors gilt nur für die gemeinsame Datei. Verbinden oder eines davon ändern ändert nie das andere.
  - Das Passwort des gemeinsamen Tresors kannst du auf jedem Gerät ändern, wenn du das aktuelle kennst. Deine anderen Geräte funktionieren offline
    weiter und fragen einmal nach dem neuen. Das Popup zeigt auch, wenn ein Abgleich dich braucht, etwa nach einer
    abgelehnten Anmeldung.
  - Bewahre das Passwort des gemeinsamen Tresors sicher auf: Niemand kann es zurücksetzen. Ist es verloren, lösche die Datei
    auf dem Server nicht; die [Anleitung](USER-GUIDE.md) (Abschnitt 5, Englisch) beschreibt den Umzug in einen Ersatztresor ohne
    Verlust von Einträgen.
  - Ohne gemeinsamen Tresor sendet CTA keine Netzwerkanfragen. Mit ihm nimmt CTA nur Verbindung zu dem Server auf,
    den du eingetragen hast.
- **Neuer Tab „Tresor“ in den Einstellungen** (#24): Import, Wiederherstellung, Export und Sicherung stehen jetzt an
  einer Stelle.
- **Neuer Name:** Das bisherige „Master-Passwort“ heißt jetzt „lokales CTA-Passwort“. Es bleibt unverändert gültig.
- **Passwörter leichter eingeben** (#175, #177): Jedes Passwortfeld hat einen Knopf zum Anzeigen. Meldungen stehen
  direkt am Feld, und deine Eingaben bleiben zum Korrigieren stehen. Ein falsches aktuelles Passwort beim Ändern des
  lokalen CTA-Passworts sperrt den Tresor weiterhin.
- **Klarere Rückmeldungen in den Einstellungen:** Nach dem Bearbeiten, Verschieben oder Markieren steht das Ergebnis
  direkt beim Eintrag, und Meldungen bleiben ohne Scrollen sichtbar.
- **Behoben** (#166): Verschlüsselte Sicherungen mit mehr als 1.000 Einträgen lassen sich wiederherstellen, auch
  bereits vorhandene.
- **Übersetzungen:** Die neuen Texte außer Deutsch und Englisch sind maschinengestützte Entwürfe ohne Prüfung durch
  Muttersprachler.
