# Chrome Web Store and Edge Add-ons listing (draft for 1.1)

Status: **draft, not submitted.** Final texts, translations into the 1.1 languages, owner review
and the publication approval belong to 1.1-C. The texts reuse the approved AMO listing
(AMO-LISTING.md) wherever the facts are the same. The Chromium build is
`npm run check:chromium` → `dist/targets/chromium.zip`.

## Fixed fields

| Field | Value |
|---|---|
| Name | Compact TOTP Authenticator |
| Category | Chrome Web Store: Privacy & Security. Edge Add-ons: Productivity (Edge has no security category; check at submission) |
| Language | English (default), German; the 1.1 languages in 1.1-C |
| Homepage | https://github.com/Shotte/compact-totp-authenticator |
| Support | https://github.com/Shotte/compact-totp-authenticator/issues |
| Privacy policy URL | the published `docs/PRIVACY.md` (GitHub URL on `main`), required because CTA handles authentication information, even locally |
| Supported browsers | Chrome 148 or newer, Microsoft Edge (Chromium). Brave, Vivaldi and Opera: compatibility-tested, not officially supported |
| Version | the release version from `src/manifest.json` (same number as Firefox) |

## Summary (max. 132 characters, Chrome Web Store)

- **en:** Compact offline TOTP codes: one row per account, click to copy. Encrypted with a master password. No network, no data collection.
- **de:** Kompakte Offline-TOTP-Codes: eine Zeile pro Konto, Klick kopiert. Mit Master-Passwort verschlüsselt. Kein Netzwerk, keine Datenerhebung.

## Description

**en:**

```text
Compact TOTP Authenticator shows your one-time codes (TOTP) in a very compact popup: one row per account, name on the left, code on the right. One click copies the code.

- Encrypted storage (AES-256-GCM) under your master password (PBKDF2-SHA-256, 600,000 iterations). The key is non-extractable and kept only in memory while unlocked.
- Automatic lock after a configurable time and on browser restart.
- No network access, no data collection, no telemetry.
- SHA-1, SHA-256 and SHA-512, 6–8 digits, custom periods (RFC 6238).
- Encrypted export. Restoring replaces the vault only after a check and a preview; the previous state stays as an encrypted copy. Backups are compatible with the Firefox version.
- Light, dark or automatic theme, font size 12–20 px.
- Keyboard: Ctrl+Shift+2 opens the popup.

Important: if you forget the master password, your accounts can only be restored from an export you made before.

Open source (MIT). Based on the interface concept of Rayquaza01/authenticator (MIT); independent project.
```

**de:** the AMO German description with the same three changes: key only in memory while
unlocked, backups compatible with Firefox, no mention of Firefox-only features.

## Single purpose (Chrome Web Store)

```text
Generate time-based one-time passwords (TOTP) for the user's own accounts and show them in a compact toolbar popup, stored encrypted on the device.
```

## Permission justifications

| Permission | Justification |
|---|---|
| `storage` | Stores the encrypted vault and the settings on the device (`storage.local`); session metadata without any key (`storage.session`) |
| `alarms` | Locks the vault automatically at the configured time |
| `activeTab` | When the user opens the popup, highlights the account that matches the current site's host. No page content is read |
| `idle` (optional, requested at runtime) | Optional: locks the vault when the computer becomes idle, if the user turns this on |
| Host permissions | none |
| Remote code | none: all code is in the package; no `eval`, no remote scripts |

## Data usage disclosure (Chrome Web Store form)

- **Data handled:** "Authentication information": TOTP secrets and the master password, only
  on the device.
- **Collected or transmitted:** nothing. No network access.
- **Sold or transferred:** no. **Used for unrelated purposes:** no. **Creditworthiness or
  lending:** no.
- Certify compliance with the Limited Use policy; the privacy policy states it.

## Note for reviewers (Chrome and Edge)

```text
No build step beyond copying files; no minification; no remote code. Source: public repository (link in the listing); the Chromium package is produced by scripts/build-targets.mjs.

Service worker keepalive: while the vault is unlocked, the service worker calls chrome.runtime.getPlatformInfo() every 20 seconds, which resets the idle timer as documented in the service worker lifecycle guide. The non-extractable session key lives only in the worker's memory and is never written to storage. The keepalive stops at the user's auto-lock deadline and on every lock; when Chrome stops the worker for any reason, the vault is locked. No offscreen document, no network.

To test: install, set a master password (12+ characters), add an account with the synthetic secret JBSWY3DPEHPK3PXP, open the popup (toolbar or Ctrl+Shift+2) and click a code.
```

## Screenshots

To be created from the Chromium build in 1.1-C (1280 × 800, synthetic accounts). The tooling is
`test/browser/amo-screenshots.mjs`, which needs a Chromium variant. The AMO images show
Firefox and must not be reused as Chrome screenshots.

## Open items for 1.1-C

- Final texts and the six additional languages; localized store descriptions.
- Owner accounts: a Chrome Web Store developer account (one-time registration fee) and
  Microsoft Partner Center for Edge Add-ons.
- Policy review of the keepalive (PLATFORMS.md); publication approval.
