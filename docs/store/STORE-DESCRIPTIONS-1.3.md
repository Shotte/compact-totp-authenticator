# Chrome Web Store and Edge Add-ons descriptions 1.3.0 (German and English)

Status: **draft for the owner's review, not submitted.** One text for both stores; it does not contain
"Chrome" (Edge listing rule). The AMO text is separate: [AMO-LISTING-1.3.0.md](../AMO-LISTING-1.3.0.md).

- **The shared vault is not offered in Chrome and Edge.** The package has no host permission, and the section is
  hidden (seen in both browsers, 2026-12-26). "No network access" therefore stays true here.
- **Do not claim "contains no network APIs" for 1.3.0**, neither in reviewer notes nor in the privacy form: the
  package carries the shared code with one `fetch()` that is never set up there. Say "makes no network requests".
- Privacy policy: one text for all stores, draft [PRIVACY-1.3.0.md](../PRIVACY-1.3.0.md). It says that these versions make no
  network requests. The privacy form stays "no data collected".
- The other six languages (1.1 texts) contain nothing that becomes wrong. They do not mention two columns yet.

## en

```text
Compact TOTP Authenticator shows your one-time codes (TOTP) in a very compact popup: one row per account, name on the left, code on the right. One click copies the code.

- Encrypted storage (AES-256-GCM) under your local CTA password (PBKDF2-SHA-256, 600,000 iterations).
- Automatic lock after a configurable time and on browser restart.
- Add accounts from a QR code: use the camera, capture a region of the current tab, choose an image or paste an otpauth:// link. Decoding happens on your device; you confirm a preview before anything is stored. Accounts that are already stored are not added twice.
- CTA can highlight matching accounts using the address of the active browser tab. Processing takes place locally in your browser.
- Popup with adjustable height and, if you like, two columns.
- No network access, no data collection, no telemetry.
- SHA-1, SHA-256 and SHA-512, 6–8 digits, custom periods (RFC 6238).
- Encrypted export and restore with a preview; the previous state stays as an encrypted copy.
- Eight languages, selectable in the settings.

This version does not synchronize between devices. To move your accounts, use an encrypted export. (The optional shared vault exists only in CTA for Firefox on desktop and Android.)

Important: if you forget the local CTA password, your accounts can only be restored from an export you made before. CTA has no recovery key, and nobody can reset the password.

Open source (MIT). Based on the interface concept of Rayquaza01/authenticator (MIT); independent project.
```

## de

```text
Compact TOTP Authenticator zeigt deine Einmalcodes (TOTP) in einem sehr kompakten Popup: eine Zeile pro Konto, links der Name, rechts der Code. Ein Klick kopiert den Code.

- Verschlüsselte Speicherung (AES-256-GCM) unter deinem lokalen CTA-Passwort (PBKDF2-SHA-256, 600.000 Iterationen).
- Automatische Sperre nach einstellbarer Zeit und beim Neustart des Browsers.
- Konten per QR-Code hinzufügen: Kamera verwenden, Ausschnitt des aktuellen Tabs aufnehmen, Bild wählen oder otpauth://-Link einfügen. Die Erkennung läuft auf deinem Gerät; du bestätigst eine Vorschau, bevor etwas gespeichert wird. Bereits gespeicherte Konten werden nicht doppelt angelegt.
- CTA kann passende Konten anhand der Adresse des aktiven Browser-Tabs hervorheben. Die Verarbeitung erfolgt lokal in deinem Browser.
- Popup mit einstellbarer Höhe und auf Wunsch zwei Spalten.
- Kein Netzwerkzugriff, keine Datenerhebung, keine Telemetrie.
- SHA-1, SHA-256 und SHA-512, 6–8 Stellen, eigene Intervalle (RFC 6238).
- Verschlüsselter Export und Wiederherstellung mit Vorschau; der vorherige Stand bleibt als verschlüsselte Kopie erhalten.
- Acht Sprachen, in den Einstellungen wählbar.

Diese Version gleicht nicht zwischen Geräten ab. Zum Übertragen deiner Konten nutzt du einen verschlüsselten Export. (Den freiwilligen gemeinsamen Tresor gibt es nur in CTA für Firefox am Computer und unter Android.)

Wichtig: Wenn du das lokale CTA-Passwort vergisst, lassen sich deine Konten nur aus einem vorher erstellten Export wiederherstellen. CTA hat keinen Wiederherstellungsschlüssel, und niemand kann das Passwort zurücksetzen.

Open Source (MIT). Basiert auf dem Bedienkonzept von Rayquaza01/authenticator (MIT); eigenständiges Projekt.
```
