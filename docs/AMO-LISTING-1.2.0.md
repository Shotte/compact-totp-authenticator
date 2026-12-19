# AMO copy for 1.2.0 (German and English)

Status: **draft for the owner's release decision.**
- It is used only with the listed 1.2.0 submission. That submission is the public release step and needs its own approval ([RELEASE-VERIFY-1.2.0.md](RELEASE-VERIFY-1.2.0.md)).
- The release notes and reviewer notes below are submitted verbatim through [amo-metadata-1.2.0.json](amo-metadata-1.2.0.json), in the same request as the version. `test/amo-metadata.test.mjs` fails if the two differ.
- The listing description, the summary and the screenshots stay as in [AMO-LISTING.md](AMO-LISTING.md) (1.1.0). This file covers only what changes for 1.2.0.

## Fixed fields for the 1.2.0 version

| Field | Value |
|---|---|
| Version | 1.2.0; compatibility from the manifest (`strict_min_version` 140.0, Android 142.0) |
| Platforms | Firefox for desktop and Firefox for Android, sent with the submission as `compatibility` in [amo-metadata-1.2.0.json](amo-metadata-1.2.0.json) |
| Data collection | none (`data_collection_permissions: none`); CTA makes no network requests (no network APIs in its code) |
| Privacy policy | [PRIVACY.md](PRIVACY.md), updated for 1.2.0; set in the Developer Hub **before** the submission |

## Permission justification (additions to AMO-LISTING.md)

| Permission | Why |
|---|---|
| `https://compact-totp-auth.github.io/*` (optional host permission, asked at runtime) | Biometric unlock of the read-only code view on **Firefox for Android**. It is requested only when the user turns the feature on in Settings → Security. Firefox lets an add-on use a WebAuthn relying-party ID only with a host permission for that domain. The domain is the passkey's identifier (RP ID). CTA makes no request to it and sends no data there; its code has no network APIs. If setup fails or is cancelled, the permission is removed again. Desktop Firefox does not offer the feature. |

The required permissions (`storage`, `alarms`, `activeTab`) and the optional `idle` are unchanged from 1.1.0.

## Reviewer notes (AMO "Notes to Reviewer")

```text
No build step and no remote code. CTA's own code is unminified; the submitted files are the
repository's src/ directory at the release commit (public repository, link in the listing).
Third-party file unchanged since 1.1.0: src/vendor/zxing/zxing.min.js (@zxing/library 0.23.0,
Apache-2.0, details in docs/THIRD-PARTY.md). Threat model and cryptography: docs/SECURITY.md;
biometric design: docs/S2-ARCHITECTURE-1.2.md.

New in 1.2.0: popup search, favorites, arrow-key navigation, selective import from an encrypted
backup into an existing vault, otpauth:// link-list and Google Authenticator export import,
link-list export (unencrypted, after the master password and a confirmation), local backup
reminder, Security settings tab, and optional biometric unlock of a read-only code view on
Firefox for Android.

New optional host permission https://compact-totp-auth.github.io/* (Firefox only): requested
only when the user enables biometric unlock; used solely as the passkey's relying-party ID for
navigator.credentials (WebAuthn PRF). CTA makes no request to that domain; its code has no
network APIs. Vault format and extension ID unchanged; the update from 1.1.0 was tested with
signed builds.

To test (desktop):
1. Install, open the options page, create a master password (12+ characters).
2. Add an account with the synthetic secret JBSWY3DPEHPK3PXP (2FA entries -> Add account
   manually).
3. Open the popup (toolbar button, or Ctrl+Shift+2) and click a code to copy it. Click the
   magnifier to search.
4. Optional: General -> Export (encrypted backup), then General -> Import and restore with a
   preview of the entries.
Biometric unlock needs Firefox for Android with a device screen lock or fingerprint.

CTA itself makes no network requests (no fetch, XMLHttpRequest, WebSocket or sendBeacon in its
code).
```

## Release notes (AMO "Release notes" field, version 1.2.0)

The full notes are in [RELEASE-NOTES-1.2.0.md](RELEASE-NOTES-1.2.0.md).

**de:**

```text
- Neu: Suche im Popup, Favoriten oben, Navigation mit den Pfeiltasten; das Popup wird auf dem Desktop bei langen Namen automatisch breiter.
- Neu: Aus einer verschlüsselten Sicherung einzelne Einträge in einen bestehenden Tresor übernehmen, mit Vorschau.
- Neu: Import von otpauth://-Linklisten und Google-Authenticator-Exporten (nur mit synthetischen Testdateien geprüft); Export als Linkliste.
- Neu: Erinnerung an die Sicherung im Export-Bereich; Sicherheitseinstellungen in einem eigenen Tab.
- Neu (optional, nur Firefox für Android): Codes mit Fingerabdruck oder Gerätesperre ansehen. Änderungen am Tresor und an der Sicherheit brauchen weiterhin das Master-Passwort. Dafür wird beim Einschalten eine optionale Berechtigung für compact-totp-auth.github.io erfragt (nur als Passkey-Kennung; CTA sendet dorthin keine Daten).
- Unverändert: Tresor, Verschlüsselung und Erweiterungs-ID; deine Daten bleiben beim Update erhalten. Pflicht-Berechtigungen unverändert.
- Übersetzungen: Die neuen Texte außer Deutsch und Englisch sind maschinengestützte Entwürfe ohne Prüfung durch Muttersprachler.
```

**en:**

```text
- New: popup search, favorites first, arrow-key navigation; on desktop the popup widens automatically for long names.
- New: add selected entries from an encrypted backup to an existing vault, with a preview.
- New: import of otpauth:// link lists and Google Authenticator exports (tested with synthetic fixtures only); link-list export.
- New: backup reminder in the export area; Security settings in their own tab.
- New (optional, Firefox for Android only): view codes with your fingerprint or device lock. Changes to the vault and to security still need the master password. Turning it on asks for an optional permission for compact-totp-auth.github.io (used only as the passkey's identifier; CTA sends no data there).
- Unchanged: vault, encryption and extension ID; your data is kept on update. Required permissions unchanged.
- Translations: the new texts other than German and English are machine-assisted drafts without native-speaker review.
```
