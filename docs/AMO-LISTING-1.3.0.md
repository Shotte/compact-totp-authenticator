# AMO copy for 1.3.0 (German and English)

Status: **approved by the owner on 2026-12-28 at `c281738` as the source for the other six languages; public on AMO since 2026-12-28** ([record](evidence/1.3.0/RELEASE-1.3.0.md))**.** Valid only for the version that contains the shared vault
(PR #182). RC-21 to RC-25 passed on 2026-12-28. The release notes in all eight languages and the reviewer notes below are submitted verbatim
through [amo-metadata-1.3.0.json](amo-metadata-1.3.0.json); `test/amo-metadata.test.mjs` fails if they differ. The reviewer notes were
submitted with the version. Summary, description and images were entered after the publication ([RELEASE-VERIFY-1.3.0.md](RELEASE-VERIFY-1.3.0.md)).

**Base:** the description that all three stores show publicly for 1.2.2 (read on 2026-12-28), changed only where 1.3.0 changes something.

**The listing must change with this version.** The published descriptions say "no … external network access" in all eight languages. That is no longer true for Firefox once a shared vault is set up. Summary and
description belong to the version: change them when it is public, not before. The privacy policy is entered before the submission; it names the versions it applies to.

## Fixed fields

| Field | Value |
|---|---|
| Version | 1.3.0; compatibility from the manifest (`strict_min_version` 140.0, Android 142.0) |
| Platforms | Firefox for desktop and Firefox for Android; the shared vault works on both |
| Data collection | required: none; **optional: `authenticationInfo`** (consent asked when a shared vault is set up) |
| Optional host permission | `https://*/*`: lets Firefox ask for the **one** server the user enters. Requested at setup, removed on disconnecting |
| Privacy policy | [PRIVACY.md](PRIVACY.md), rewritten for 1.3.0; it links the previous policy for 1.2.2 and earlier |

## Summary (max. 250 characters)

- **de:** Kompakte 2FA-Codes in Firefox, auch offline. Per Klick oder Tippen kopieren, per QR-Code hinzufügen, verschlüsselt speichern. Auf Wunsch gemeinsamer Tresor über einen Nextcloud- oder WebDAV-Server deiner Wahl.
- **en:** Compact 2FA codes for Firefox, also offline. Click or tap to copy, add accounts via QR code, store them encrypted. Optional shared vault through a Nextcloud or WebDAV server you choose.

## Description – Deutsch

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

Gemeinsamer Tresor (freiwillig)

Nutze dieselben Konten in Firefox am Computer und unter Android. CTA speichert dafür eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl. Änderungen werden automatisch abgeglichen, und deine Codes funktionieren auch offline. Wurde dasselbe Konto auf zwei Geräten unterschiedlich geändert oder auf einem gelöscht und auf dem anderen geändert, bleibt die zweite Version erhalten, bis du entscheidest. Der gemeinsame Tresor hat ein eigenes Passwort; jedes Gerät behält sein lokales CTA-Passwort. CTA für Chrome und Edge hat diese Funktion nicht.

Datenschutz und Sicherheit

CTA verwendet keine Telemetrie, Analysedienste oder Tracking. Ohne gemeinsamen Tresor funktioniert CTA vollständig offline und sendet keine Netzwerkanfragen. Mit ihm nimmt CTA nur Verbindung zu dem Server auf, den du einträgst. Im Tresor auf deinem Gerät und in der Datei auf dem Server sind deine geheimen TOTP-Schlüssel verschlüsselt.

Wenn du dein lokales CTA-Passwort vergisst, kannst du den Tresor auf diesem Gerät nicht mehr entsperren. Deine Konten bekommst du aus einer verschlüsselten Sicherung zurück, wenn du die Datei und ihr Export-Passwort hast, oder aus dem gemeinsamen Tresor, wenn du ihn nutzt und sein Passwort kennst. CTA hat keinen Wiederherstellungsschlüssel, und niemand kann eines dieser Passwörter zurücksetzen.

Quelloffen unter der MIT-Lizenz. Die Oberfläche basiert auf dem Konzept von Rayquaza01/authenticator. Compact TOTP Authenticator ist ein eigenständiges Projekt ohne Verbindung zum ursprünglichen Autor.

Quellcode und Support
https://github.com/Shotte/compact-totp-authenticator

Verfügbar für Firefox am Computer und auf Android. Zwei Spalten und eine einstellbare Popup-Höhe gibt es am Computer.
```

## Description – English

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

Shared vault (optional)

Use the same accounts in Firefox on desktop and Android. CTA stores one encrypted file on a Nextcloud or WebDAV server you choose. Changes sync automatically, and your codes keep working offline. If the same account was changed differently on two devices, or deleted on one and changed on another, the second version is kept until you decide. The shared vault has a password of its own; every device keeps its local CTA password. CTA for Chrome and Edge does not have this feature.

Privacy and security

CTA uses no telemetry, analytics or tracking. Without a shared vault, CTA works entirely offline and makes no network requests. With one, it connects only to the server you enter. Your TOTP secrets are encrypted in the vault on your device and in the file on the server.

If you forget your local CTA password, you cannot unlock the vault on that device. You can get your accounts back from an encrypted backup if you have the file and its export password, or from the shared vault if you use one and know its password. CTA has no recovery key, and nobody can reset any of these passwords.

Open source under the MIT license. Based on the interface concept of Rayquaza01/authenticator. Compact TOTP Authenticator is an independent project with no affiliation to the original author.

Source code and support:
https://github.com/Shotte/compact-totp-authenticator

Available for Firefox on desktop and Android. The two-column layout and adjustable popup height are available on desktop.
```

The published descriptions in the other six languages (es, fr, it, nl, pl, pt-BR) also deny external network access, name the
"master password" and list the 1.2.2 backup limitation. Their replacements, translated from the approved text, are in
[AMO-LISTING-1.3.0-TRANSLATIONS.md](AMO-LISTING-1.3.0-TRANSLATIONS.md). The listing shows no privacy policy yet; enter it with this version.

## Permissions

Required, unchanged from 1.2.2: `storage`, `alarms`, `activeTab`. Optional: `idle` and `https://compact-totp-auth.github.io/*` as before
(justification in [AMO-LISTING-1.2.0.md](AMO-LISTING-1.2.0.md)). New and optional: the host permission `https://*/*` and the data type
`authenticationInfo`. CTA asks for both only for the one server the user enters.

## Reviewer notes (AMO "Notes to Reviewer")

```text
No build step and no remote code. CTA's own code is unminified; the submitted files are the
repository's src/ directory at the release commit (public repository, link in the listing).
Third-party file unchanged since 1.1.0: src/vendor/zxing/zxing.min.js (@zxing/library 0.23.0,
Apache-2.0, details in docs/THIRD-PARTY.md). Threat model and cryptography: docs/SECURITY.md
(shared vault: section 18).

New in 1.3.0: an optional shared vault. The user can keep the same entries on several devices
through one encrypted file on a Nextcloud or WebDAV server of their own choice.

Network: without a shared vault CTA makes no network requests. The only fetch() is in
background.js and is used by lib/webdav.js. It uses HTTPS only, sends no cookies, follows no
redirects, and contacts only the server the user entered.
What is sent: user name and app password for that server (HTTP Basic), and the file
cta-shared-vault.json, encrypted on the device with AES-256-GCM. No password of the vault is sent.
Nothing is sent to the developer.
Setup also writes a temporary test file next to it, cta-shared-vault.json.test-<16 random hex
digits>. It holds a single digit and no user data. CTA overwrites it to prove that the server
honors If-Match and If-None-Match, then deletes it, also when the check fails. If the DELETE
request itself fails, the file can stay on the server; the user can delete it there.

Why the optional host permission https://*/*: the server is chosen by the user, so its address
is not known in advance. CTA requests only https://<that host>/* together with the data
permission authenticationInfo, from the user's click during setup. If the setup fails or is
cancelled, permissions newly granted for it are removed; "Disconnect" removes them too.

Extension ID and required permissions are unchanged. The update from 1.2.2 was tested with
signed builds.

To test without a server:
1. Install, open the options page and create a local CTA password (12+ characters).
2. Add an account with the synthetic secret JBSWY3DPEHPK3PXP (2FA entries -> Add account
   manually).
3. Open the popup (toolbar button, or Ctrl+Shift+2) and click the code to copy it.
4. Options page -> Vault: create an encrypted export and check it under "Import and restore".

To test the shared vault you need a Nextcloud account with an app password, or a WebDAV folder
that honors If-Match and If-None-Match:
5. Options page -> Vault -> Shared vault: enter server, user name, app password and a new shared
   vault password. Firefox asks for the permissions.
6. In a second profile, connect to the same server with the same shared vault password. A preview
   shows what will be merged.
7. Change an entry in one profile. It appears in the other one while CTA is open and unlocked.
```

## Release notes (AMO "Release notes" field, version 1.3.0)

**de:**

```text
- Neu, freiwillig: gemeinsamer Tresor für Firefox am Computer und unter Android über eine verschlüsselte Datei auf einem Nextcloud- oder WebDAV-Server deiner Wahl (Einstellungen → Tresor). Der Abgleich läuft automatisch, Codes funktionieren auch offline. CTA für Chrome und Edge hat diese Funktion nicht.
- Neu: Wurde derselbe Eintrag auf zwei Geräten unterschiedlich geändert oder auf einem gelöscht und auf dem anderen geändert, zeigt das Popup einen Hinweis. Du siehst beide Stände nebeneinander und entscheidest.
- Neu: Auch die manuelle Reihenfolge der Konten wird abgeglichen. Neue Einträge kommen ans Ende, Favoriten bleiben oben.
- Neu: Der gemeinsame Tresor hat ein eigenes Passwort, unabhängig vom lokalen CTA-Passwort jedes Geräts. Mit dem aktuellen Passwort lässt es sich auf jedem verbundenen Gerät ändern; die anderen fragen einmal nach dem neuen.
- Das bisherige „Master-Passwort“ heißt jetzt „lokales CTA-Passwort“. Es bleibt unverändert gültig.
- Neu: Tab „Tresor“ mit Import, Export und Sicherung.
- Verbessert: Jedes Passwortfeld lässt sich anzeigen; Meldungen stehen direkt am Feld, Eingaben bleiben zum Korrigieren stehen. Nach dem Bearbeiten steht das Ergebnis beim Eintrag.
- Behoben: Sicherungen mit mehr als 1.000 Einträgen lassen sich wiederherstellen.
- Für den gemeinsamen Tresor fragt Firefox bei der Einrichtung nach dem Zugriff auf deinen Server und nach der Zustimmung zum Senden der Anmeldedaten. Das Update selbst verlangt keine neuen Berechtigungen, und deine Daten bleiben erhalten.
```

**en:**

```text
- New, optional: a shared vault for Firefox on desktop and Android, through one encrypted file on a Nextcloud or WebDAV server you choose (Settings → Vault). It syncs by itself, and codes keep working offline. CTA for Chrome and Edge does not have this feature.
- New: if the same entry was changed differently on two devices, or deleted on one and changed on another, the popup tells you. You see both states side by side and decide.
- New: the manual order of your accounts is synced too. New entries go to the end, favorites stay on top.
- New: the shared vault has a password of its own, independent of each device's local CTA password. With the current password you can change it on any connected device; the others ask for the new one once.
- The former "master password" is now called "local CTA password". It stays valid unchanged.
- New: a "Vault" tab with import, export and backup.
- Improved: every password field can be shown; messages appear at the field, and what you entered stays for correcting. After editing, the result stands at the entry.
- Fixed: backups with more than 1,000 entries can be restored.
- For the shared vault, Firefox asks during setup for access to your server and for consent to send your login information. The update itself needs no new permissions, and your data is kept.
```

Images and captions: [SCREENSHOTS-1.3.0.md](SCREENSHOTS-1.3.0.md).
