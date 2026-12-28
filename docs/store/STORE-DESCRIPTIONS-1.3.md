# Chrome Web Store and Edge Add-ons descriptions 1.3.0 (German and English)

Status: **draft for the owner's review, not submitted.** One text for both stores; it does not contain
"Chrome" (Edge listing rule). The AMO text is separate: [AMO-LISTING-1.3.0.md](../AMO-LISTING-1.3.0.md).

- **Base:** the description that all three stores show publicly for 1.2.2 (read on 2026-12-28), changed only where 1.3.0 changes something.
- **The shared vault is not offered in Chrome and Edge.** The package has no host permission, and the section is
  hidden (seen in both browsers, 2026-12-26). "No network access" therefore stays true here.
- **Do not claim "contains no network APIs" for 1.3.0**, neither in reviewer notes nor in the privacy form: the
  package carries the shared code with one `fetch()` that is never set up there. Say "makes no network requests".
- Privacy policy: one text for all stores, draft [PRIVACY-1.3.0.md](../PRIVACY-1.3.0.md). It says that these versions make no
  network requests. The privacy form stays "no data collected".
- The other six languages: if the dashboards hold them, "master password" and the 1.2.2 limitation must be replaced there too.

## en

```text
Compact TOTP Authenticator shows your one-time codes (TOTP) in a compact popup. On desktop, you can switch to two columns to see more accounts at once and adjust the height of the popup. Click any code to copy it to your clipboard.

Features

- Encrypted local storage using AES-256-GCM and your local CTA password (PBKDF2-SHA-256, 600,000 iterations).
- Automatic vault locking after a configurable period of inactivity and when the browser restarts.
- Add accounts by scanning a QR code from a screen region or an image, or by pasting an otpauth:// link. QR codes are decoded locally. You can preview entries with their secrets masked, and CTA detects duplicates.
- QR scans reuse an open settings tab when it has no unsaved changes and no operation in progress. Otherwise, a new tab opens and the existing tab stays as it is.
- Highlight matching accounts based on the address of the active browser tab. Processing takes place locally.
- SHA-1, SHA-256 and SHA-512, 6–8 digits, with configurable time periods (RFC 6238).
- Encrypted backup and restoration with a preview.
- Eight interface languages with manual or automatic language selection.
- Search for accounts directly in the popup and pin favorites to the top of the list.
- On desktop, customize the popup under Settings → Appearance. Choose one or two columns, and drag the grip below the footer to adjust the height. Your chosen height is saved. The popup uses one column temporarily if there is not enough room for two.
- Show or hide what you type in every password field.

Privacy and security

CTA works offline, with no telemetry, analytics, tracking, or external network access. Your TOTP secrets remain encrypted locally on your device.

This version does not sync between devices. To move your accounts, use an encrypted backup. The optional shared vault exists only in CTA for Firefox on desktop and Android.

If you forget your local CTA password, you cannot unlock your existing vault. To recover your accounts from an encrypted backup, you need the backup file and its export password. CTA has no recovery key, and nobody can reset the password.

Open source under the MIT license. Based on the interface concept of Rayquaza01/authenticator. Compact TOTP Authenticator is an independent project with no affiliation to the original author.

Source code and support:
https://github.com/Shotte/compact-totp-authenticator
```

## de

```text
Compact TOTP Authenticator zeigt deine Einmalcodes (TOTP) in einem kompakten Popup an. Am Computer kannst du auf zwei Spalten umstellen, um mehr Konten gleichzeitig zu sehen, und die Höhe des Popups anpassen. Ein Klick auf einen Code kopiert ihn in die Zwischenablage.

Funktionen

- Verschlüsselte lokale Speicherung mit AES-256-GCM und deinem lokalen CTA-Passwort (PBKDF2-SHA-256, 600.000 Iterationen).
- Der Tresor wird nach einer einstellbaren Zeit ohne Aktivität und beim Neustart des Browsers automatisch gesperrt.
- Füge Konten hinzu, indem du einen QR-Code aus einem Bildschirmbereich oder einer Bilddatei scannst oder einen otpauth://-Link einfügst. QR-Codes werden lokal ausgewertet. In der Vorschau sind die geheimen Schlüssel verdeckt, und CTA erkennt doppelte Einträge.
- QR-Scans nutzen einen offenen Einstellungs-Tab erneut, wenn dort weder ungespeicherte Änderungen vorliegen noch ein Vorgang läuft. Andernfalls öffnet sich ein neuer Tab, und der vorhandene Tab bleibt unverändert.
- CTA hebt passende Konten anhand der Adresse des aktiven Browser-Tabs hervor. Die Verarbeitung erfolgt lokal.
- SHA-1, SHA-256 und SHA-512, 6 bis 8 Stellen und einstellbare Zeitintervalle (RFC 6238).
- Verschlüsselte Sicherung und Wiederherstellung mit Vorschau.
- Acht Oberflächensprachen mit manueller oder automatischer Sprachauswahl.
- Suche direkt im Popup nach Konten und hefte Favoriten oben in der Liste an.
- Passe das Popup am Computer unter Einstellungen → Darstellung an. Wähle eine oder zwei Spalten und ziehe am Griff unter der Fußleiste, um die Höhe zu ändern. Die gewählte Höhe wird gespeichert. Reicht der Platz für zwei Spalten nicht aus, zeigt das Popup vorübergehend eine Spalte.
- Jedes Passwortfeld lässt sich beim Eingeben anzeigen oder ausblenden.

Datenschutz und Sicherheit

CTA funktioniert offline, ohne Telemetrie, Analysedienste, Tracking oder externe Netzwerkzugriffe. Deine geheimen TOTP-Schlüssel bleiben lokal auf deinem Gerät verschlüsselt.

Diese Version gleicht nicht zwischen Geräten ab. Zum Übertragen deiner Konten nutzt du eine verschlüsselte Sicherung. Den freiwilligen gemeinsamen Tresor gibt es nur in CTA für Firefox am Computer und unter Android.

Wenn du dein lokales CTA-Passwort vergisst, kannst du deinen bestehenden Tresor nicht mehr entsperren. Um deine Konten aus einer verschlüsselten Sicherung wiederherzustellen, brauchst du die Sicherungsdatei und ihr Export-Passwort. CTA hat keinen Wiederherstellungsschlüssel, und niemand kann das Passwort zurücksetzen.

Quelloffen unter der MIT-Lizenz. Die Oberfläche basiert auf dem Konzept von Rayquaza01/authenticator. Compact TOTP Authenticator ist ein eigenständiges Projekt ohne Verbindung zum ursprünglichen Autor.

Quellcode und Support
https://github.com/Shotte/compact-totp-authenticator
```
