# Release notes 1.3.0

Status: **published on 2026-12-28** on [AMO](https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/) (version ID `6941404`) and as
[GitHub release v1.3.0](https://github.com/Shotte/compact-totp-authenticator/releases/tag/v1.3.0). Chrome Web Store and Edge Add-ons: public, checked on 2026-12-29 and 2026-12-28.
Record: [RELEASE-1.3.0.md](evidence/1.3.0/RELEASE-1.3.0.md). The manual checks of the shared vault passed on 2026-12-28:
RC-21 to RC-25 ([RELEASE-CHECKLIST-1.3.0.md](RELEASE-CHECKLIST-1.3.0.md)).

| Feature | Firefox desktop (140+) | Firefox for Android (142+) | Chrome, Edge (148+) |
|---|---|---|---|
| Shared vault with automatic sync, conflict notice and choices | yes | yes | **no**, not offered |
| Vault tab, password fields, large backups | yes | yes | yes |

## English

- **Shared vault, optional, Firefox on desktop and Android only** (#24): use the same 2FA entries on several
  devices. CTA keeps one encrypted file on a Nextcloud or WebDAV server you choose, protected by a shared vault password
  of its own. Set it up under Settings → Vault. Before a device joins, CTA shows what will be merged. **CTA for Chrome and Edge
  does not have this feature.**
  - Changes sync by themselves while CTA is unlocked with the local CTA password: after unlocking and after a change,
    about every 15 seconds while the popup or Settings is visible, and otherwise about every 15 minutes. "Sync now" stays
    available. On Android, the system can pause Firefox in the background; CTA then syncs when you return to it and it is
    unlocked. Your codes keep working offline.
  - The manual order of your accounts is synced too. New entries go to the end, and favorites stay on top. When a device
    joins, the order of the shared vault applies. If you move the same entry on two devices, one of the moves applies
    everywhere, without a question.
  - CTA asks you to decide when the same entry was changed differently on two devices, when it was deleted on one and
    changed on another, and when the same account was added on two devices under different names or websites. The shared
    vault keeps one state (after a deletion: deleted), and the other version waits for your decision. The popup shows how many
    decisions are open and takes you to them; Settings shows both states side by side and says what each choice does.
  - During setup, Firefox asks for access to your server and for consent to send your login information. The update to
    1.3.0 itself needs no new permissions.
  - Anyone who gets hold of the file can try to guess the shared vault password, so use a strong one.
  - **Two independent passwords:** the local CTA password unlocks CTA on one device, the shared vault password is only
    for the shared file. Joining, or changing one of them, never changes the other.
  - You can change the shared vault password on any connected device if you know the current one. Your other devices keep working offline and ask for the
    new one once. The popup also tells you when a sync needs you, for example after a refused login.
  - Store the shared vault password safely: nobody can reset it, and CTA has no recovery key. If it is lost, you can
    move to a replacement shared vault only with a device whose local copy you can still unlock. Before you disconnect any device,
    check every device for changes that have not been synced and for open decisions, make an encrypted backup and verify it.
    Do not delete the file on the server. The [user guide](USER-GUIDE.md) (section 5) describes the steps.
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
  2FA-Einträge auf mehreren Geräten. CTA legt dafür eine verschlüsselte Datei auf einem Nextcloud- oder
  WebDAV-Server deiner Wahl ab, geschützt durch ein eigenes Passwort des gemeinsamen Tresors. Du richtest das unter Einstellungen → Tresor
  ein. Bevor ein Gerät dazukommt, zeigt CTA, was zusammengeführt wird. **CTA für Chrome und Edge hat diese Funktion
  nicht.**
  - Änderungen werden automatisch abgeglichen, solange CTA mit dem lokalen CTA-Passwort entsperrt ist: nach dem Entsperren
    und nach einer Änderung, etwa alle 15 Sekunden, solange Popup oder Einstellungen sichtbar sind, und sonst etwa alle 15
    Minuten. „Jetzt synchronisieren“ gibt es weiterhin. Unter Android kann das System Firefox im Hintergrund anhalten; CTA
    gleicht dann ab, sobald du zurückkehrst und CTA entsperrt ist. Deine Codes funktionieren auch offline.
  - Auch die manuelle Reihenfolge deiner Konten wird abgeglichen. Neue Einträge kommen ans Ende, und Favoriten bleiben oben.
    Beim Verbinden gilt die Reihenfolge des gemeinsamen Tresors. Verschiebst du denselben Eintrag auf zwei Geräten, gilt
    überall eine der beiden Verschiebungen, ohne Rückfrage.
  - CTA fragt dich, wenn derselbe Eintrag auf zwei Geräten unterschiedlich geändert wurde, wenn er auf einem gelöscht und
    auf dem anderen geändert wurde und wenn dasselbe Konto auf zwei Geräten unter verschiedenen Namen oder Websites angelegt
    wurde. Im gemeinsamen Tresor gilt ein Stand (nach einer Löschung: gelöscht), die andere Version wartet auf deine
    Entscheidung. Das Popup zeigt die Zahl der offenen Entscheidungen und führt dich dorthin; die Einstellungen zeigen beide
    Stände nebeneinander und sagen, was jede Auswahl bewirkt.
  - Bei der Einrichtung fragt Firefox nach dem Zugriff auf deinen Server und nach der Zustimmung zum Senden der
    Anmeldedaten. Das Update auf 1.3.0 selbst verlangt keine neuen Berechtigungen.
  - Wer an die Datei gelangt, kann versuchen, das Passwort des gemeinsamen Tresors zu erraten. Verwende deshalb ein
    starkes.
  - **Zwei unabhängige Passwörter:** Das lokale CTA-Passwort entsperrt CTA auf einem Gerät, das Passwort des gemeinsamen
    Tresors gilt nur für die gemeinsame Datei. Verbinden oder eines davon ändern ändert nie das andere.
  - Das Passwort des gemeinsamen Tresors kannst du auf jedem verbundenen Gerät ändern, wenn du das aktuelle kennst. Deine anderen Geräte funktionieren offline
    weiter und fragen einmal nach dem neuen. Das Popup zeigt auch, wenn ein Abgleich dich braucht, etwa nach einer
    abgelehnten Anmeldung.
  - Bewahre das Passwort des gemeinsamen Tresors sicher auf: Niemand kann es zurücksetzen, und CTA hat keinen
    Wiederherstellungsschlüssel. Ist es verloren, kannst du nur mit einem Gerät in einen Ersatztresor umziehen, dessen
    lokale Kopie du noch entsperren kannst. Bevor du ein Gerät trennst, prüfe auf jedem Gerät, ob Änderungen noch nicht
    abgeglichen oder Entscheidungen offen sind, erstelle eine verschlüsselte Sicherung und prüfe sie. Lösche die Datei auf dem
    Server nicht. Die [Anleitung](USER-GUIDE.md) (Abschnitt 5, Englisch) beschreibt die Schritte.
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
