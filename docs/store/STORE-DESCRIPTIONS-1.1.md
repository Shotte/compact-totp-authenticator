# Store descriptions 1.1 (draft, eight languages)

Status: **draft for owner review**, 2026-12-04 (R1.10). Used for AMO (Firefox desktop and Android),
Edge Add-ons and, after a separate owner decision, the Chrome Web Store.
- Nothing has been submitted.
- The fr, es, it, pt-BR, nl and pl texts are machine-drafted and need a native-speaker review.
- Claims are limited to implemented and tested behaviour (`docs/COMPATIBILITY-1.1.md`).

Limits: AMO summary at most 250 characters; Chrome Web Store summary at most 132 characters. The
summaries below stay under 132 characters, so both stores can use them.

## en

**Summary:** Compact, offline TOTP codes: one row per account, click to copy. Encrypted, no network access, QR import.

**Description:**

```text
Compact TOTP Authenticator shows your one-time codes (TOTP) in a very compact popup: one row per account, name on the left, code on the right. One click (or tap) copies the code.

- Encrypted storage (AES-256-GCM) under your master password (PBKDF2-SHA-256, 600,000 iterations). The key is kept only while the vault is unlocked.
- Automatic lock after a configurable time and on browser restart.
- Add accounts from a QR code: capture a region of the current tab, choose an image, take a photo or paste an otpauth:// link. Decoding happens on your device; you confirm a preview before anything is stored. Accounts that are already stored are not added twice.
- No network access, no data collection, no telemetry.
- SHA-1, SHA-256 and SHA-512, 6–8 digits, custom periods (RFC 6238).
- Encrypted export and restore with a preview; the previous state stays as an encrypted copy.
- Firefox (desktop and Android), Chrome and Edge. Eight languages, selectable in the settings.

Important: if you forget the master password, your accounts can only be restored from an export you made before.

Open source (MIT). Based on the interface concept of Rayquaza01/authenticator (MIT); independent project.
```

## de

**Kurzbeschreibung:** Kompakte Offline-TOTP-Codes: eine Zeile pro Konto, Klick kopiert. Verschlüsselt, kein Netzwerk, QR-Import.

**Beschreibung:**

```text
Compact TOTP Authenticator zeigt deine Einmalcodes (TOTP) in einem sehr kompakten Popup: eine Zeile pro Konto, links der Name, rechts der Code. Ein Klick (oder Tippen) kopiert den Code.

- Verschlüsselte Speicherung (AES-256-GCM) unter deinem Master-Passwort (PBKDF2-SHA-256, 600.000 Iterationen). Der Schlüssel existiert nur, solange der Tresor entsperrt ist.
- Automatische Sperre nach einstellbarer Zeit und beim Neustart des Browsers.
- Konten per QR-Code hinzufügen: Ausschnitt des aktuellen Tabs aufnehmen, Bild wählen, Foto aufnehmen oder otpauth://-Link einfügen. Die Erkennung läuft auf deinem Gerät; du bestätigst eine Vorschau, bevor etwas gespeichert wird. Bereits gespeicherte Konten werden nicht doppelt angelegt.
- Kein Netzwerkzugriff, keine Datenerhebung, keine Telemetrie.
- SHA-1, SHA-256 und SHA-512, 6–8 Stellen, eigene Intervalle (RFC 6238).
- Verschlüsselter Export und Wiederherstellung mit Vorschau; der vorherige Stand bleibt als verschlüsselte Kopie erhalten.
- Firefox (Desktop und Android), Chrome und Edge. Acht Sprachen, in den Einstellungen wählbar.

Wichtig: Wenn du das Master-Passwort vergisst, lassen sich deine Konten nur aus einem vorher erstellten Export wiederherstellen.

Open Source (MIT). Basiert auf dem Bedienkonzept von Rayquaza01/authenticator (MIT); eigenständiges Projekt.
```
