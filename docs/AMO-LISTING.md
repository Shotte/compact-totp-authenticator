# AMO listing for 1.1.0 (German and English)

Status: **final text for the owner's approval, not submitted.**
- This text is used for the listed 1.1.0 submission (PLAN-WP8-RC-1.1.0.md §9) only after the
  owner's explicit release approval.
- The 1.0.0 listing text is in the git history of this file (tag `v1.0.0`).
- Screenshots use synthetic accounts only.
- The other six languages: `store/STORE-DESCRIPTIONS-1.1.md`. They are machine-drafted, and their
  use depends on the translation decision (RELEASE-DECISION-1.1.0.md §4).

## Fixed fields

| Field | Value |
|---|---|
| Name | Compact TOTP Authenticator |
| Add-on ID | `{f587432b-b553-483e-b08d-4feac6378113}` |
| Public listing | <https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/> (slug `compact-totp-authenticator`; first assigned automatically as `b6d63835a4834f55a37a`) |
| License | MIT (AMO: "The MIT License") |
| Categories | Privacy & Security (desktop); on Android, the matching security category the Developer Hub offers |
| Homepage / support site | https://github.com/Shotte/compact-totp-authenticator |
| Support e-mail | owner decision; optional, the issue tracker is the support channel |
| Source code | public repository above; CTA's own code is unminified, with no build step |
| Data collection | none (`data_collection_permissions: none`); no network access |
| Permissions shown to users | storage, alarms, activeTab; optional idle. **No change from 1.0.0** |
| Icon | from the manifest (`icons/icon.svg`). If AMO asks for an upload: [`amo/icon-128.png`](amo/icon-128.png) |
| Platforms | **Firefox for desktop** (Windows, macOS, Linux) 140 or newer, and **Firefox for Android** 142 or newer (`gecko_android`, decision D-2). In the Developer Hub, tick both "Firefox" and "Firefox for Android" for the 1.1.0 version |
| Version | 1.1.0; compatibility from the manifest (`strict_min_version` 140.0, Android 142.0) |

## Summary (max. 250 characters)

- **de:** Kompakte Offline-TOTP-Codes: eine Zeile pro Konto, Klick kopiert. Verschlüsselt, kein Netzwerk, QR-Import.
- **en:** Compact, offline TOTP codes: one row per account, click to copy. Encrypted, no network access, QR import.

## Description – Deutsch

```text
Compact TOTP Authenticator zeigt deine Einmalcodes (TOTP) in einem sehr kompakten Popup: eine Zeile pro Konto, links der Name, rechts der Code. Ein Klick (oder Tippen) kopiert den Code.

- Verschlüsselte Speicherung (AES-256-GCM) unter deinem Master-Passwort (PBKDF2-SHA-256, 600.000 Iterationen).
- Automatische Sperre nach einstellbarer Zeit und beim Neustart des Browsers.
- Konten per QR-Code hinzufügen: Ausschnitt des aktuellen Tabs aufnehmen, Bild wählen, Foto aufnehmen oder otpauth://-Link einfügen. Die Erkennung läuft auf deinem Gerät; du bestätigst eine Vorschau, bevor etwas gespeichert wird. Bereits gespeicherte Konten werden nicht doppelt angelegt.
- CTA kann passende Konten anhand der Adresse des aktiven Browser-Tabs hervorheben. Die Verarbeitung erfolgt lokal in deinem Browser.
- Kein Netzwerkzugriff, keine Datenerhebung, keine Telemetrie.
- SHA-1, SHA-256 und SHA-512, 6–8 Stellen, eigene Intervalle (RFC 6238).
- Verschlüsselter Export und Wiederherstellung mit Vorschau; der vorherige Stand bleibt als verschlüsselte Kopie erhalten.
- Firefox am Desktop und unter Android, mit Touch-Oberfläche auf dem Smartphone. Acht Sprachen, in den Einstellungen wählbar.

Wichtig: Wenn du das Master-Passwort vergisst, lassen sich deine Konten nur aus einem vorher erstellten Export wiederherstellen.

Open Source (MIT). Basiert auf dem Bedienkonzept von Rayquaza01/authenticator (MIT); eigenständiges Projekt, nicht mit dem ursprünglichen Autor verbunden.
```

## Description – English

```text
Compact TOTP Authenticator shows your one-time codes (TOTP) in a very compact popup: one row per account, name on the left, code on the right. One click (or tap) copies the code.

- Encrypted storage (AES-256-GCM) under your master password (PBKDF2-SHA-256, 600,000 iterations).
- Automatic lock after a configurable time and on browser restart.
- Add accounts from a QR code: capture a region of the current tab, choose an image, take a photo or paste an otpauth:// link. Decoding happens on your device; you confirm a preview before anything is stored. Accounts that are already stored are not added twice.
- CTA can highlight matching accounts using the address of the active browser tab. Processing takes place locally in your browser.
- No network access, no data collection, no telemetry.
- SHA-1, SHA-256 and SHA-512, 6–8 digits, custom periods (RFC 6238).
- Encrypted export and restore with a preview; the previous state stays as an encrypted copy.
- Firefox on desktop and on Android, with a touch layout on phones. Eight languages, selectable in the settings.

Important: if you forget the master password, your accounts can only be restored from an export you made before.

Open source (MIT). Based on the interface concept of Rayquaza01/authenticator (MIT); independent project, not affiliated with the original author.
```

The AMO texts name only Firefox, because AMO distributes only the Firefox package. The texts in
`STORE-DESCRIPTIONS-1.1.md`, which also name Chrome and Edge, are for the other stores.

## Screenshots (synthetic data only)

Images in [`amo/screenshots/`](amo/screenshots/), 1280 × 800, one set per language (de, en). They
are made with `test/browser/amo-screenshots.mjs --src=<accepted candidate source>` (taken from the RC3 source;
RC4 changes no string these screens show), in a temporary
profile, with fictional names and the `CTA-SYNTHETIC-*` test secrets.

| File | Caption (en) | Caption (de) |
|---|---|---|
| `<lang>-1-popup-light.png` | One compact row per account; click a code to copy it. | Eine kompakte Zeile pro Konto; ein Klick kopiert den Code. |
| `<lang>-2-popup-dark.png` | Dark theme. | Dunkles Design. |
| `<lang>-3-accounts.png` | Settings in tabs: manage, edit and reorder your accounts. | Einstellungen in Tabs: Konten verwalten, bearbeiten und sortieren. |
| `<lang>-4-appearance.png` | Theme, colours with contrast check, font size and row height. | Design, Farben mit Kontrastprüfung, Schriftgröße und Zeilenhöhe. |

Still needs a human capture (optional; the harness does not cover them):
- **QR preview:** the masked-secret preview after a screen-region scan. Use the synthetic QR in
  `docs/acceptance/android-qr-testkarte.png`.
- **Android:** the popup and the settings on a phone, with synthetic accounts.

## Privacy and data handling

- **AMO form:** data collection "none" (matches `data_collection_permissions: none`).
- **Privacy policy:** [PRIVACY.md](PRIVACY.md), the same text for all stores. It can be linked, or
  pasted into AMO's privacy-policy field (owner choice).

Permission justification for reviewers:

| Permission | Why |
|---|---|
| `storage` | the encrypted vault and the settings in `storage.local`; the session key in `storage.session` |
| `alarms` | auto-lock after the configured time |
| `activeTab` | only after a user action: when the popup opens, highlight the account that matches the current site; when the user picks "screen region", capture the visible tab once for QR selection (decoded locally, then discarded) |
| `idle` (optional, asked at runtime) | optional lock when the computer is idle |

The camera (live QR scan) uses the web `getUserMedia` prompt, not a manifest permission. On Firefox
for Android, extension pages cannot use it (bug 1878830); "Take a photo" uses the camera app.

## Reviewer notes (AMO "Notes to Reviewer")

```text
No build step and no remote code. CTA's own code is unminified; the submitted files are the
repository's src/ directory at the release commit (public repository, link in the listing).
One third-party file: src/vendor/zxing/zxing.min.js = umd/index.min.js of the npm package
@zxing/library 0.23.0, unchanged (Apache-2.0; licence files next to it). Version, source,
tarball integrity and SHA-256 are in docs/THIRD-PARTY.md.
docs/SECURITY.md describes the threat model and the cryptography.

New in 1.1.0: Firefox for Android (gecko_android 142), QR import (decoded locally), eight
languages, settings in tabs. No new permissions; vault format and extension ID unchanged
(update from 1.0.0 tested with the signed builds).

To test:
1. Install, open the options page, create a master password (12+ characters).
2. Add an account with the synthetic secret JBSWY3DPEHPK3PXP (2FA entries -> Add account
   manually), or paste otpauth://totp/Test?secret=JBSWY3DPEHPK3PXP into the QR card.
3. Open the popup (toolbar button, or Ctrl+Shift+2 on desktop) and click a code to copy it.
4. Optional: General -> Export (encrypted backup), then General -> Restore with a preview.

No network requests are made.
```

## Release notes

For AMO's "Release notes" field (version 1.1.0). The full notes are in
[RELEASE-NOTES-1.1.0.md](RELEASE-NOTES-1.1.0.md) and [CHANGELOG.md](../CHANGELOG.md).

**de:**

```text
- Neu: Firefox für Android (ab 142) mit Touch-Oberfläche.
- Neu: Konten per QR-Code hinzufügen (Tab-Ausschnitt, Bild, Foto, otpauth://-Link); Erkennung offline, Vorschau mit verdecktem Schlüssel, keine Duplikate.
- Neu: Hervorhebung passender Konten anhand der Adresse des aktuellen Tabs (wird nicht gespeichert).
- Neu: acht Sprachen mit Spracheinstellung; Einstellungen in Tabs.
- Unverändert: Tresor, Verschlüsselung und Erweiterungs-ID; deine Daten bleiben beim Update erhalten. Keine neuen Berechtigungen.
Bekannte Einschränkungen: Unter Android ist die Live-Kamera in Erweiterungsseiten nicht verfügbar (Firefox-Bug 1878830); „Foto aufnehmen“ nutzt die Kamera-App.
```

**en:**

```text
- New: Firefox for Android (142 or newer) with a touch layout.
- New: add accounts from a QR code (tab region, image, photo, otpauth:// link); decoded offline, preview with the secret masked, no duplicates.
- New: highlighting of matching accounts using the current tab's address (not stored).
- New: eight languages with a language setting; settings in tabs.
- Unchanged: vault, encryption and extension ID; your data is kept on update. No new permissions.
Known limitations: on Android the live camera is not available in extension pages (Firefox bug 1878830); "Take a photo" uses the camera app.
```
