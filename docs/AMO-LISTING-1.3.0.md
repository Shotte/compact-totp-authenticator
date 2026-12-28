# AMO copy for 1.3.0 (German and English)

Status: **draft for the owner's review, not submitted.** Valid only for the version that contains the shared vault
(PR #182). RC-21 to RC-25 passed on 2026-12-28. `amo-metadata-1.3.0.json` follows with the version PR, together with its test.

**The listing must change with this version.** The published texts say "no network access" and "No network access, no
data collection". That is no longer true for Firefox once a shared vault is set up. Summary, description and privacy
policy must go live together with the version, not before.

## Fixed fields

| Field | Value |
|---|---|
| Version | 1.3.0; compatibility from the manifest (`strict_min_version` 140.0, Android 142.0) |
| Platforms | Firefox for desktop and Firefox for Android; the shared vault works on both |
| Data collection | required: none; **optional: `authenticationInfo`** (consent asked when a shared vault is set up) |
| Optional host permission | `https://*/*`: lets Firefox ask for the **one** server the user enters. Requested at setup, removed on disconnecting |
| Privacy policy | Draft: [PRIVACY-1.3.0.md](PRIVACY-1.3.0.md). It replaces [PRIVACY.md](PRIVACY.md) with the version; the current text ("does not … transmit", "no network requests", "No accounts, no cloud, no synchronization") contradicts the shared vault |

## Summary (max. 250 characters)

- **de:** Kompakte TOTP-Codes: eine Zeile pro Konto, Klick kopiert. Verschlüsselt und offline nutzbar, QR-Import. Auf Wunsch gemeinsamer Tresor über einen Nextcloud- oder WebDAV-Server deiner Wahl.
- **en:** Compact TOTP codes: one row per account, click to copy. Encrypted, works offline, QR import. Optional shared vault through a Nextcloud or WebDAV server you choose.

## Description – Deutsch

```text
Compact TOTP Authenticator zeigt deine Einmalcodes (TOTP) in einem sehr kompakten Popup: eine Zeile pro Konto, links der Name, rechts der Code. Ein Klick (oder Tippen) kopiert den Code.

- Verschlüsselte Speicherung (AES-256-GCM) unter deinem lokalen CTA-Passwort (PBKDF2-SHA-256, 600.000 Iterationen).
- Automatische Sperre nach einstellbarer Zeit und beim Neustart des Browsers.
- Gemeinsamer Tresor (freiwillig): dieselben Einträge in Firefox am Computer und unter Android, über eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl. Er hat ein eigenes Passwort; jedes Gerät behält sein lokales CTA-Passwort. Der Abgleich läuft automatisch; deine Codes funktionieren auch offline. CTA für Chrome und Edge hat diese Funktion nicht.
- Konten per QR-Code hinzufügen: Ausschnitt des aktuellen Tabs aufnehmen, Bild wählen, Foto aufnehmen oder otpauth://-Link einfügen. Die Erkennung läuft auf deinem Gerät; du bestätigst eine Vorschau, bevor etwas gespeichert wird. Bereits gespeicherte Konten werden nicht doppelt angelegt.
- CTA kann passende Konten anhand der Adresse des aktiven Browser-Tabs hervorheben. Die Verarbeitung erfolgt lokal in deinem Browser.
- Popup am Computer mit einstellbarer Höhe und auf Wunsch zwei Spalten.
- Keine Telemetrie, keine Werbung. Ohne gemeinsamen Tresor sendet CTA keine Netzwerkanfragen; mit ihm nur an den Server, den du einträgst.
- SHA-1, SHA-256 und SHA-512, 6–8 Stellen, eigene Intervalle (RFC 6238).
- Verschlüsselter Export und Wiederherstellung mit Vorschau; der vorherige Stand bleibt als verschlüsselte Kopie erhalten.
- Firefox am Desktop und unter Android, mit Touch-Oberfläche auf dem Smartphone. Acht Sprachen, in den Einstellungen wählbar.

Wichtig: Wenn du das lokale CTA-Passwort vergisst, lassen sich deine Konten nur aus einem vorher erstellten Export wiederherstellen, oder aus dem gemeinsamen Tresor, wenn du einen nutzt und sein Passwort kennst. CTA hat keinen Wiederherstellungsschlüssel, und niemand kann eines der beiden Passwörter zurücksetzen.

Open Source (MIT). Basiert auf dem Bedienkonzept von Rayquaza01/authenticator (MIT); eigenständiges Projekt, nicht mit dem ursprünglichen Autor verbunden.
```

## Description – English

```text
Compact TOTP Authenticator shows your one-time codes (TOTP) in a very compact popup: one row per account, name on the left, code on the right. One click (or tap) copies the code.

- Encrypted storage (AES-256-GCM) under your local CTA password (PBKDF2-SHA-256, 600,000 iterations).
- Automatic lock after a configurable time and on browser restart.
- Shared vault (optional): the same entries in Firefox on desktop and Android, through one encrypted file on a Nextcloud or WebDAV server you choose. It has a password of its own; every device keeps its local CTA password. It syncs by itself, and your codes keep working offline. CTA for Chrome and Edge does not have this feature.
- Add accounts from a QR code: capture a region of the current tab, choose an image, take a photo or paste an otpauth:// link. Decoding happens on your device; you confirm a preview before anything is stored. Accounts that are already stored are not added twice.
- CTA can highlight matching accounts using the address of the active browser tab. Processing takes place locally in your browser.
- Desktop popup with adjustable height and, if you like, two columns.
- No telemetry, no advertising. Without a shared vault CTA makes no network requests; with one, only to the server you enter.
- SHA-1, SHA-256 and SHA-512, 6–8 digits, custom periods (RFC 6238).
- Encrypted export and restore with a preview; the previous state stays as an encrypted copy.
- Firefox on desktop and on Android, with a touch layout on phones. Eight languages, selectable in the settings.

Important: if you forget the local CTA password, your accounts can only be restored from an export you made before, or from the shared vault if you use one and know its password. CTA has no recovery key, and nobody can reset either password.

Open source (MIT). Based on the interface concept of Rayquaza01/authenticator (MIT); independent project, not affiliated with the original author.
```

If AMO shows descriptions in the other six languages, their "no network access" line must be replaced too. That needs
a translation decision; no draft here.

## Release notes (AMO "Release notes" field, version 1.3.0)

**de:**

```text
- Neu, freiwillig: gemeinsamer Tresor für Firefox am Computer und unter Android über eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl (Einstellungen → Tresor). Der Abgleich läuft automatisch, Codes funktionieren auch offline. CTA für Chrome und Edge hat diese Funktion nicht.
- Neu: Wurde ein Eintrag an zwei Stellen geändert oder gelöscht, zeigt das Popup einen Hinweis. Du siehst beide Versionen nebeneinander und entscheidest.
- Neu: Der gemeinsame Tresor hat ein eigenes Passwort, unabhängig vom lokalen CTA-Passwort jedes Geräts. Mit dem aktuellen Passwort lässt es sich auf jedem verbundenen Gerät ändern; die anderen fragen einmal nach dem neuen.
- Das bisherige „Master-Passwort“ heißt jetzt „lokales CTA-Passwort“. Es bleibt unverändert gültig.
- Neu: Tab „Tresor“ mit Import, Export und Sicherung.
- Verbessert: Jedes Passwortfeld lässt sich anzeigen; Meldungen stehen direkt am Feld, Eingaben bleiben zum Korrigieren stehen. Nach dem Bearbeiten steht das Ergebnis beim Eintrag.
- Behoben: Sicherungen mit mehr als 1.000 Einträgen lassen sich wiederherstellen.
- Neue Berechtigungen fragt Firefox nur ab, wenn du einen gemeinsamen Tresor einrichtest. Deine Daten bleiben beim Update erhalten.
```

**en:**

```text
- New, optional: a shared vault for Firefox on desktop and Android, through one encrypted file on a Nextcloud or WebDAV server you choose (Settings → Vault). It syncs by itself, and codes keep working offline. CTA for Chrome and Edge does not have this feature.
- New: if an entry was changed or deleted in two places, the popup tells you. You see both versions side by side and decide.
- New: the shared vault has a password of its own, independent of each device's local CTA password. With the current password you can change it on any connected device; the others ask for the new one once.
- The former "master password" is now called "local CTA password". It stays valid unchanged.
- New: a "Vault" tab with import, export and backup.
- Improved: every password field can be shown; messages appear at the field, and what you entered stays for correcting. After editing, the result stands at the entry.
- Fixed: backups with more than 1,000 entries can be restored.
- Firefox asks for new permissions only when you set up a shared vault. Your data is kept on update.
```

Images and captions: [SCREENSHOTS-1.3.0.md](SCREENSHOTS-1.3.0.md).
