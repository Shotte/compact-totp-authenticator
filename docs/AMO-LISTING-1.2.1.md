# AMO copy for 1.2.1 (German and English)

Status: **submitted with 1.2.1 on 2026-12-21** (AMO version 6901756; record in [evidence/1.2.1/RELEASE-1.2.1.md](evidence/1.2.1/RELEASE-1.2.1.md)). The text below is unchanged.
- It was used only with the listed 1.2.1 submission. That submission is the public release step and needs its own approval ([RELEASE-VERIFY-1.2.1.md](RELEASE-VERIFY-1.2.1.md)).
- The release notes and reviewer notes below are submitted verbatim through [amo-metadata-1.2.1.json](amo-metadata-1.2.1.json), in the same request as the version. `test/amo-metadata.test.mjs` fails if the two differ.
- The listing description, the summary and the screenshots stay as in [AMO-LISTING.md](AMO-LISTING.md); the 1.2.0 additions in [AMO-LISTING-1.2.0.md](AMO-LISTING-1.2.0.md) still apply. This file covers only what changes for 1.2.1.

## Fixed fields for the 1.2.1 version

| Field | Value |
|---|---|
| Version | 1.2.1; compatibility from the manifest (`strict_min_version` 140.0, Android 142.0) |
| Platforms | Firefox for desktop and Firefox for Android, sent with the submission as `compatibility` in [amo-metadata-1.2.1.json](amo-metadata-1.2.1.json) |
| Data collection | none (`data_collection_permissions: none`); CTA makes no network requests (no network APIs in its code) |
| Privacy policy | [PRIVACY.md](PRIVACY.md), unchanged since 1.2.0: 1.2.1 changes no permission, stored data or network behavior |

## Permissions

Unchanged from 1.2.0: required `storage`, `alarms`, `activeTab`; optional `idle` and the optional host permission `https://compact-totp-auth.github.io/*` (justification in [AMO-LISTING-1.2.0.md](AMO-LISTING-1.2.0.md)).

## Reviewer notes (AMO "Notes to Reviewer")

```text
No build step and no remote code. CTA's own code is unminified; the submitted files are the
repository's src/ directory at the release commit (public repository, link in the listing).
Third-party file unchanged since 1.1.0: src/vendor/zxing/zxing.min.js (@zxing/library 0.23.0,
Apache-2.0, details in docs/THIRD-PARTY.md). Threat model and cryptography: docs/SECURITY.md.

1.2.1 is a small update to 1.2.0: show/hide buttons for the new master-password fields, a load
error with a retry button when the settings page gets no answer from the background, a notice
when a language change discards an open vault-replacement preview, and clearer wording in two
help texts.
Permissions, vault format and extension ID are unchanged; the update from 1.2.0 was tested with
signed builds.

To test (desktop):
1. Install, open the options page. While creating the master password (12+ characters), use the
   eye buttons at the right edge of both fields to show and hide the text.
2. Add an account with the synthetic secret JBSWY3DPEHPK3PXP (2FA entries -> Add account
   manually).
3. Open the popup (toolbar button, or Ctrl+Shift+2) and click a code to copy it.

CTA itself makes no network requests (no fetch, XMLHttpRequest, WebSocket or sendBeacon in its
code).
```

## Release notes (AMO "Release notes" field, version 1.2.1)

The full notes are in [RELEASE-NOTES-1.2.1.md](RELEASE-NOTES-1.2.1.md).

**de:**

```text
- Neu: Augen-Symbol zum Anzeigen oder Verbergen des neuen Master-Passworts beim Anlegen des Tresors und beim Ändern des Passworts. Beim Absenden sind die Felder sofort wieder verborgen.
- Behoben: Antwortet der Hintergrund der Erweiterung nicht, zeigt die Einstellungsseite einen Ladefehler mit „Erneut versuchen“ statt einer leeren Seite.
- Behoben: Ein Sprachwechsel bei offener Vorschau zum Ersetzen des Tresors aus einer Sicherung sagt jetzt, dass die Vorschau verworfen wurde.
- Klarere Texte zum vorherigen Tresorstand und zum beschädigten Tresor; sie nennen die echten Knöpfe und Bereiche.
- Unverändert: Tresor, Verschlüsselung, Erweiterungs-ID und Berechtigungen; deine Daten bleiben beim Update erhalten.
- Übersetzungen: Die neuen Texte außer Deutsch und Englisch sind maschinengestützte Entwürfe ohne Prüfung durch Muttersprachler.
```

**en:**

```text
- New: eye button to show or hide the new master password when you create the vault or change the password. The fields are hidden again as soon as the form is sent.
- Fixed: if the extension's background does not answer, the settings page shows a load error with "Try again" instead of an empty page.
- Fixed: changing the language while the preview for replacing the vault from a backup is open now says that the preview was discarded.
- Clearer texts about the previous vault state and a damaged vault; they name the real buttons and sections.
- Unchanged: vault, encryption, extension ID and permissions; your data is kept on update.
- Translations: the new texts other than German and English are machine-assisted drafts without native-speaker review.
```
