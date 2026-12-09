# Changelog

Version numbers: numeric `major.minor.patch`. Each version can be signed by AMO only once.
0.9.x is reserved for the signed update test builds (docs/SIGNING.md); 1.0.0 is the first
distribution release.

## 1.1.0 – unreleased (release date set at publication)

Cross-platform and multilingual release. Accepted as release candidate RC4 (`1.0.93`: RC3 `1.0.92` plus 14 corrected
messages in 6 locale files); the 1.1.0
package differs from it only in the version number
([RELEASE-DECISION-1.1.0.md](docs/RELEASE-DECISION-1.1.0.md)).

- **Firefox for Android** (142 or newer): touch layout, larger rows, tap to copy, long press shows
  the full name, mobile settings page.
- **Google Chrome and Microsoft Edge** (148 or newer) from the same code base.
- **QR import:**
  - capture a region of the current tab, choose an image, take a photo, paste an `otpauth://`
    link, or use the live camera where the browser allows it;
  - decoded offline;
  - a preview with the secret masked comes first;
  - accounts that are already stored are not added twice.
- **Site highlighting:** the popup highlights accounts whose website matches the current tab;
  the address is not stored. The settings explain this under "Website (optional)".
- **Eight languages:** French, Spanish, Italian, Brazilian Portuguese, Dutch and Polish join German
  and English. A language setting offers "Automatic" (browser language, default) or a fixed
  language.
- **Settings in tabs** (2FA entries, Appearance, QR scanner, General).
- **Unchanged:**
  - the vault format, encryption (AES-256-GCM, PBKDF2-SHA-256 with 600,000 iterations) and the
    extension ID; data from 1.0.0 is kept on update;
  - no new permissions, no network access, no data collection.
- **Known limitations:**
  - on Firefox for Android the live camera is not available in extension pages (Firefox bug
    1878830); "Take a photo" uses the camera app;
  - the extension name in browser menus follows the browser language.

## 1.0.0 – 2026-11-29

First public release, listed on addons.mozilla.org: <https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/> (Mozilla-managed updates). Signed XPI SHA-256
`9e966e681bb0b5df58a4c901de89d1b5343da44a3d5dba72fef08443a21f5178`.

**Compact TOTP Authenticator 1.0.0**: a compact, offline TOTP authenticator for Firefox.
It is an independent project and not the original "Authenticator" extension.

- New icons: a shield with three code dots in the toolbar, with light and dark variants for
  Firefox's light and dark themes, and a gear for the settings button in the popup.
- Compact toolbar popup: one 25 px row per account, click or keyboard to copy, highlight
  for the current website, light/dark/automatic theme and custom colours.
- TOTP per RFC 6238: SHA-1/256/512, 6–8 digits, custom periods.
- Encrypted vault (AES-256-GCM) under a master password (PBKDF2-SHA-256, 600,000
  iterations). Auto-lock, optional lock when the computer is idle, locked after a browser
  restart.
- Encrypted backup export with its own password. Restore replaces the vault only after a
  check and a preview of the differences; the replaced state stays as an encrypted copy that
  can be swapped back or deleted, with a reminder after 30 days. Unencrypted exports only
  after a warning.
- Keyboard: Ctrl+Shift+2 opens the popup (customisable in Firefox's add-on shortcuts).
- Import from the original extension's `totp.json` and from CTA's unencrypted export, with
  a preview and duplicate detection. Existing accounts are never overwritten.
- German and English user interface.
- Firefox for desktop only (Windows, macOS, Linux), Firefox 140 or newer.
- The 0.x development notice is removed from the options page. The setup page keeps the warning
  that a forgotten master password cannot be recovered.

Known limitations:
- A forgotten master password cannot be recovered without an export.
- Download success is visible only in Firefox's downloads panel.
- Importing an encrypted export into a vault that already has accounts is not supported
  yet (issue #17).
- Real keyboard and clipboard are verified by hand on Windows and, with 0.9.6, on Debian 13
  (Firefox ESR 153 and ESR 140). Native file dialogs are verified on Windows. macOS is covered
  by the automated headless suite only. Screen-reader output is not verified (roles and labels
  are checked).
- Firefox 161 shows the light-theme toolbar icon in the dark extensions menu (Firefox
  behaviour; ESR 140 picks the right one). The icon uses a mid-grey there that stays legible.

Release candidate report: docs/evidence/phase-d/RC-1.0.0.md. 1.0.0 is distributed
through AMO listed, with Mozilla-managed updates and no `update_url`, only after the
operator's explicit release approval.

## 0.1.0 – development builds (not released)

Phases A–C6 on `main`. Unsigned, for development and review only.

| Phase | Content |
|---|---|
| B | popup, accounts, appearance, legacy import preview |
| C1–C2 | encrypted vault, master password, recovery |
| C3 | session security |
| C4 | export and restore |
| C5 | import apply |
| C6 | release verification |

Details: README and docs/ARCHITECTURE.md.
