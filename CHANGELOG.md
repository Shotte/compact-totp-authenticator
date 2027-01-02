# Changelog

Version numbers: numeric `major.minor.patch`. Each version can be signed by AMO only once.
0.9.x is reserved for the signed update test builds (docs/SIGNING.md); 1.0.0 is the first
distribution release.

## Unreleased

- **Shared vault, consent (#193):** before anything is sent, CTA names the server and says what it sends, and starts only
  after "Agree and continue". Cancelling changes nothing. The browser's own prompt still follows.
  The dialog opens on its title, so a screen reader reads the whole text before the buttons.
- **Shared vault, withdrawn access (#193):** "Sync now" no longer asks for access again. The Vault tab explains why sync is
  paused and offers "Allow server access again". Access to a different server does not end the pause. Existing connections keep working without a new question.
- **Shared vault in Chrome and Edge (#193, not released):** the same feature as in Firefox. Only the server
  entered at setup is requested; without a shared vault CTA still makes no network requests there.
  Privacy policy (en, de), user guide and the draft store texts describe it ([draft](docs/store/CHROMIUM-SYNC-DRAFT.md)).

## 1.3.0 – 2026-12-28

Public on AMO (Firefox desktop and Android), in the Chrome Web Store, on Edge Add-ons and as GitHub release.
Release record: [docs/evidence/1.3.0/RELEASE-1.3.0.md](docs/evidence/1.3.0/RELEASE-1.3.0.md).
Candidate `1.2.2.92` (`7afce6f`), verification in
[docs/RELEASE-CHECKLIST-1.3.0.md](docs/RELEASE-CHECKLIST-1.3.0.md). Release notes:
[docs/RELEASE-NOTES-1.3.0.md](docs/RELEASE-NOTES-1.3.0.md).

- **Settings, new "Vault" tab** (after "2FA entries"): import and restore, export and backup, and the
  previous vault state moved there from General, unchanged. General keeps language and sorting (#24).
- **Shared vault (optional; Firefox for desktop and Android only, not offered in Chrome and Edge):** the same entries on several devices through one encrypted file on
  the user's Nextcloud or WebDAV server, with a shared vault password. Set up in the Vault tab; opt-in,
  requests go only to the configured server (#24). Devices synchronize by themselves; "Sync now" stays as a
  fallback. The popup shows how many conflicts are open and leads to them; Settings shows both versions of
  an entry side by side and says what each choice does. The manual order is shared too; new entries go to the end.
  Every device keeps its own local CTA password. The shared vault password can be changed on any device; the others
  keep working and ask for the new one once. The former "master password" is now called "local CTA password".
  The popup also shows, until it is solved, when a sync needs the user (new password, refused login,
  withdrawn permission, full server and similar).
- **Feedback where you act:** after saving an edited entry, moving it or marking it as a favorite, the result
  stands in the entry's row and the focus stays there. A refused name or interval is explained at its field.
  Messages in Settings stay in view while their section is on the screen, in Firefox for Android also above the keyboard.
- **Password forms:** every password field in Settings and in the popup can be shown or hidden. Initial
  setup, master-password change and export show what is wrong at the field, also in Firefox for Android.
  Refused entries stay and only need correcting; a wrong current password when changing the master
  password still locks the vault and clears the form (#175). Unlock, backup check and the other forms say
  so too when a required field is empty (#177). The secret key of a manual entry behaves the same way: it can
  be shown, and a refused key stays for correcting.
- **Fixed:** encrypted backups with more than 1,000 2FA entries can be restored, also existing ones. Files
  from other sources keep the limit of 1,000 entries (#166).

## 1.2.2 – 2026-12-23

Small update to 1.2.1. Release record:
[docs/evidence/1.2.2/RELEASE-1.2.2.md](docs/evidence/1.2.2/RELEASE-1.2.2.md). Candidate `1.2.1.90` (`c35e4a1`), verification in
[docs/RELEASE-CHECKLIST-1.2.2.md](docs/RELEASE-CHECKLIST-1.2.2.md). Release notes:
[docs/RELEASE-NOTES-1.2.2.md](docs/RELEASE-NOTES-1.2.2.md).

- **Desktop popup, two columns (optional):** "Columns" under Appearance, default 1; falls back to
  one column while the popup does not fit, the choice is kept (#140).
- **Desktop popup, adjustable height:** a mouse grip below the footer; the height is saved per
  browser profile, limited by the 600 px popup maximum and the browser window; "Restore automatic
  size" under Appearance (#140).
- **QR scans from the popup** reuse an open settings tab that holds no unsaved work, otherwise a
  new tab opens; new scan tabs open next to the current tab (#84).
- **Android:** no grip and no "Columns" setting; the tab reuse applies there too.

## 1.2.1 – 2026-12-21

Small update to 1.2.0. Release record: [docs/evidence/1.2.1/RELEASE-1.2.1.md](docs/evidence/1.2.1/RELEASE-1.2.1.md). Candidate `1.2.0.90` (`da14bd2`), verification in
[docs/evidence/1.2.1-rc/CANDIDATE.md](docs/evidence/1.2.1-rc/CANDIDATE.md). Release notes:
[docs/RELEASE-NOTES-1.2.1.md](docs/RELEASE-NOTES-1.2.1.md).

- **Master password show/hide:** an eye button on the new-password fields at setup and password
  change; fields are masked again on submit, tab change and lock (#152).
- **Settings page start:** bounded retries, then a load error with a manual retry instead of an
  empty page when the background does not answer (#86).
- **Language change** during an open replace preview says that the check was discarded (#93).
- **Wording:** `changePreviousText` and `vaultDamaged` name the real controls in all 8 locales;
  pt-BR `autoLock` (#94).
- **Release tooling:** four-part versions only for unlisted candidates (`--unlisted-candidate`) (#157).

## 1.2.0 – 2026-12-20

Usability, biometric unlocking on Android, and local import, backup and export. Content of
release candidate RC1 (`1.1.90`); acceptance and open checks in
[docs/evidence/1.2-rc1/ACCEPTANCE.md](docs/evidence/1.2-rc1/ACCEPTANCE.md). Release notes:
[docs/RELEASE-NOTES-1.2.0.md](docs/RELEASE-NOTES-1.2.0.md).

- **Popup:**
  - search by name, case- and accent-insensitive; the query is never stored (#104);
  - Up/Down, Home/End move between rows (#103);
  - favorites first, marked with a star under 2FA entries and kept in the encrypted backup (#120);
  - desktop width grows once from 270 up to 360 px for long names (#121);
  - Android: the font-size setting scales the account rows (#101).
- **Biometric unlock (optional, Firefox for Android only):** a passkey with PRF opens a read-only
  code view; every change still needs the master password (#108, #110).
- **Settings:** new Security tab with automatic lock, idle lock, biometric unlock and the master
  password change (#114).
- **Import and restore:**
  - one section; selected entries from an encrypted CTA backup are added to an existing vault,
    existing entries are never changed (#123, #17);
  - text files with `otpauth://` links and Google Authenticator `otpauth-migration://` exports, as
    a file or a scanned QR code (#109).
- **Backup reminder** in the export area: no encrypted backup yet, or changes and the last backup
  older than 30 days; counted only after "Yes, saved"; can be turned off (#111, #106).
- **Export:** unencrypted `otpauth://` link list for other authenticator apps; master password and
  confirmation required; not a CTA backup (#122, #105).
- **QR scanner:**
  - "Close the capture view after the import" now takes effect after "Add account" in a
    screen-capture tab (#129);
  - Escape during a screen capture closes that tab and returns to the source page (#119, #85).
- **Unchanged:**
  - vault format v1, encryption (AES-256-GCM, PBKDF2-SHA-256 with 600,000 iterations) and the
    extension ID; data from 1.1.0 is kept on update;
  - required permissions unchanged; CTA makes no network requests and collects no data. New optional host permission
    `https://compact-totp-auth.github.io/*` (Firefox only, requested when biometric unlock is
    turned on); the Chromium package requests nothing new;
  - minimum versions: Firefox 140, Firefox for Android 142, Chrome and Edge 148.
- **Known limitations:**
  - biometric unlock is not offered on desktop Firefox, Chrome or Edge (#61);
  - CTA 1.1 cannot read an encrypted backup that contains favorites;
  - Google Authenticator import and the link-list export are tested with synthetic data only; no
    compatibility with another app is verified (#105);
  - new texts in six languages are AI-assisted drafts without native-speaker review.

## 1.1.0 – 2026-12-09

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
