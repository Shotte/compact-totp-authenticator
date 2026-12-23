# AMO copy for 1.2.2 (German and English)

Status: **submitted with 1.2.2 on 2026-12-23** (AMO version 6913080; record in [evidence/1.2.2/RELEASE-1.2.2.md](evidence/1.2.2/RELEASE-1.2.2.md)). The text below is unchanged.
- It is used only with the listed 1.2.2 submission. That submission is the public release step and needs its own approval ([RELEASE-VERIFY-1.2.2.md](RELEASE-VERIFY-1.2.2.md)).
- The release notes and reviewer notes below are submitted verbatim through [amo-metadata-1.2.2.json](amo-metadata-1.2.2.json), in the same request as the version. `test/amo-metadata.test.mjs` fails if the two differ.
- The listing description, the summary and the screenshots stay as in [AMO-LISTING.md](AMO-LISTING.md); the 1.2.0 additions in [AMO-LISTING-1.2.0.md](AMO-LISTING-1.2.0.md) still apply. This file covers only what changes for 1.2.2.

## Fixed fields for the 1.2.2 version

| Field | Value |
|---|---|
| Version | 1.2.2; compatibility from the manifest (`strict_min_version` 140.0, Android 142.0) |
| Platforms | Firefox for desktop and Firefox for Android, sent with the submission as `compatibility` in [amo-metadata-1.2.2.json](amo-metadata-1.2.2.json) |
| Data collection | none (`data_collection_permissions: none`); CTA makes no network requests (no network APIs in its code) |
| Privacy policy | [PRIVACY.md](PRIVACY.md), unchanged: 1.2.2 changes no permission or network behavior. It adds two display settings (columns, popup height), stored only on the device and covered by "Settings" in the policy |

## Permissions

Unchanged from 1.2.1: required `storage`, `alarms`, `activeTab`; optional `idle` and the optional host permission `https://compact-totp-auth.github.io/*` (justification in [AMO-LISTING-1.2.0.md](AMO-LISTING-1.2.0.md)).

## Reviewer notes (AMO "Notes to Reviewer")

```text
No build step and no remote code. CTA's own code is unminified; the submitted files are the
repository's src/ directory at the release commit (public repository, link in the listing).
Third-party file unchanged since 1.1.0: src/vendor/zxing/zxing.min.js (@zxing/library 0.23.0,
Apache-2.0, details in docs/THIRD-PARTY.md). Threat model and cryptography: docs/SECURITY.md.

1.2.2 is a small update to 1.2.1: an optional two-column code list and an adjustable height for
the desktop popup, and QR scans that reuse an open settings tab when it has no unsaved changes and
no operation in progress.
For the tab reuse, the background and the settings pages exchange the scan method and tab ids
over a BroadcastChannel inside the extension; no vault data is sent over it.
Permissions, vault format and extension ID are unchanged; the update from 1.2.1 was tested with
signed builds.

To test (desktop):
1. Install, open the options page and create a master password (12+ characters).
2. Add an account with the synthetic secret JBSWY3DPEHPK3PXP (2FA entries -> Add account
   manually).
3. Open the popup (toolbar button, or Ctrl+Shift+2) and drag the grip below the footer to change
   its height. Click a code to copy it.
4. Options page -> Appearance -> Columns: choose 2 columns and open the popup again.
5. Leave the options page open, switch to a normal web page and start "Scan QR code" from the
   popup: the open options tab is used.

CTA itself makes no network requests (no fetch, XMLHttpRequest, WebSocket or sendBeacon in its
code).
```

## Release notes (AMO "Release notes" field, version 1.2.2)

The full notes are in [RELEASE-NOTES-1.2.2.md](RELEASE-NOTES-1.2.2.md); the 600 px popup limit and the
translation review status are stated there only.

**de:**

```text
- Neu am Computer: Das Popup kann die Codes in zwei Spalten zeigen (Einstellungen → Darstellung → „Spalten“). Standard bleibt eine Spalte. Reicht der Platz nicht, zeigt das Popup vorübergehend eine Spalte.
- Neu am Computer: Die Popup-Höhe lässt sich mit der Maus am Griff unter der Fußleiste einstellen und bleibt gespeichert. „Automatische Größe wiederherstellen“ unter „Darstellung“ setzt sie zurück.
- Verbessert: Ein QR-Scan aus dem Popup nutzt einen offenen Einstellungen-Tab nur, wenn dort keine ungespeicherten Änderungen vorliegen und kein Vorgang läuft. Sonst öffnet sich ein neuer Tab, und der vorhandene bleibt, wie er ist.
- Unverändert: Tresor, Verschlüsselung, Erweiterungs-ID und Berechtigungen; deine Daten bleiben beim Update erhalten.
```

**en:**

```text
- New on desktop: the popup can show your codes in two columns (Settings → Appearance → "Columns"). One column stays the default. If there is not enough room, the popup shows one column for now.
- New on desktop: set the popup height with the mouse using the grip below the footer; it stays saved. "Restore automatic size" under Appearance resets it.
- Improved: a QR scan from the popup reuses an open settings tab only if it has no unsaved changes and no operation in progress. Otherwise a new tab opens, and the existing tab stays as it is.
- Unchanged: vault, encryption, extension ID and permissions; your data is kept on update.
```
