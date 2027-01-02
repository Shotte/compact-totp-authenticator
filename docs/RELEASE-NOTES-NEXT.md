# Release notes for the next version (draft)

Status: **draft, not published.** The version number is open. For the GitHub release and the changelog; the AMO release notes are in
[AMO-LISTING-NEXT.md](AMO-LISTING-NEXT.md).

| Feature | Firefox desktop (140+) | Firefox for Android (142+) | Chrome, Edge (148+) |
|---|---|---|---|
| Shared vault with automatic sync, conflict notice and choices | yes, since 1.3.0 | yes, since 1.3.0 | **new** |
| CTA's own consent dialog, pause after withdrawn access | new | new | new |

## English

- **Shared vault now also in CTA for Chrome and Edge** (#193), optional and off by default: use the same 2FA entries on several devices through one
  encrypted file on a Nextcloud or WebDAV server you choose. Devices with different browsers can share one vault. Without a shared vault, CTA makes
  no network requests.
- **CTA asks first:** before a shared vault is set up, CTA names the server and says what it sends. Nothing is sent before you agree, or if you refuse the
  browser's prompt. If you cancel only later, in the merge preview, no entries are merged, but CTA has already contacted the server to test the connection.
- **If you withdraw the access in your browser,** sync stays paused, also after a restart, until you choose "Allow server access again" under
  Settings → Vault or give access that includes this server back in the browser's settings. "Sync now" no longer asks for it. Codes keep working, and
  changes wait on the device.
- Existing connections keep working after the update without a new prompt. The update needs no new required permissions.
- **Translations:** the new texts other than German and English are machine-assisted drafts without native-speaker review.

## Deutsch

- **Gemeinsamer Tresor jetzt auch in CTA für Chrome und Edge** (#193), freiwillig und standardmäßig ausgeschaltet: Nutze dieselben 2FA-Einträge auf
  mehreren Geräten über eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl. Geräte mit verschiedenen Browsern können
  denselben Tresor nutzen. Ohne gemeinsamen Tresor sendet CTA keine Netzwerkanfragen.
- **CTA fragt zuerst:** Vor der Einrichtung nennt CTA den Server und die Daten, die gesendet werden. Bevor du zustimmst oder wenn du die Abfrage des
  Browsers ablehnst, sendet CTA nichts. Brichst du erst später in der Vorschau ab, werden keine Einträge zusammengeführt; für den Verbindungstest hat CTA
  den Server dann aber schon kontaktiert.
- **Wenn du den Zugriff im Browser entziehst,** bleibt der Abgleich auch nach einem Neustart angehalten, bis du unter Einstellungen → Tresor
  „Serverzugriff wieder erlauben“ wählst oder in den Browsereinstellungen wieder einen Zugriff erteilst, der diesen Server einschließt. „Jetzt
  synchronisieren“ fragt nicht mehr danach. Codes funktionieren weiter, und Änderungen warten auf dem Gerät.
- Bestehende Verbindungen funktionieren nach dem Update ohne neue Abfrage weiter. Das Update verlangt keine neuen Pflichtberechtigungen.
- **Übersetzungen:** Die neuen Texte außer Deutsch und Englisch sind maschinell unterstützte Entwürfe ohne muttersprachliche Prüfung.
