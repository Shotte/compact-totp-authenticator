# Privacy policy – Compact TOTP Authenticator

This policy applies to Compact TOTP Authenticator 1.2.0 and later, for Firefox (desktop and
Android), Chrome and Edge.

## Summary

Compact TOTP Authenticator does not collect, transmit, sell or share any data. CTA itself makes
no network requests (its code contains no network APIs) and has no analytics and no telemetry.

## What the extension handles, on your device only

- **Your TOTP accounts:** name, optional website, secret and code settings.
  - They are stored in your browser profile, encrypted with AES-256-GCM under a key derived from
    your master password (PBKDF2-SHA-256, 600,000 iterations).
- **Your master password:**
  - It is used only to derive the key and is never stored.
  - While the vault is unlocked, the non-extractable key is kept in memory: in Chrome and Edge
    in the extension's service worker, in Firefox in the browser's session storage. It is
    removed when the vault locks.
- **Settings:** for example the theme, font size and auto-lock time.
- **The current tab's address**, only when you open the popup, to highlight the matching
  account. It is not stored or sent anywhere.
- **The clipboard**, only when you copy a code.
- **QR codes (1.1):**
  - An image you pick, a photo you take, a region of the current tab you capture, or the live
    camera picture when you start it.
  - All of these are decoded on your device and then discarded. A captured tab region is held
    only in memory, for at most 60 seconds, until the scan page takes it.
  - Only the account you confirm is stored, encrypted like any other account.
  - Recapturing a page keeps, for the browser session only, the tab number and a one-way
    fingerprint (SHA-256) of the page address, never the address itself or the page content.
- **Your language choice**, as a setting on your device.
- **Backup reminder (1.2):** the time of your last confirmed encrypted backup and the vault's
  revision number at that time, stored on your device. No account data is part of it.
- **Biometric unlock (1.2, optional, Firefox for Android only):**
  - Turning it on creates a passkey with your device's fingerprint or screen lock. The passkey
    and your biometric data are handled by the browser and the operating system; the extension
    never sees a fingerprint or a PIN.
  - The extension keeps an encrypted, signed copy of the codes' data for the read-only code view
    and wrapped keys in your browser profile. The passkey's result opens that copy; it is never
    stored.
  - If your passkey provider syncs passkeys between your devices (for example Google, Samsung or
    Apple), that sync is done by the provider, not by the extension.
  - It needs the optional permission for `compact-totp-auth.github.io`, requested only when you
    turn the feature on. Firefox allows an add-on to use a passkey domain only with this
    permission. The domain is the passkey's identifier. CTA makes no request to it and sends no data
    there. What the browser, the operating system or your passkey provider do with the passkey is
    outside CTA and not covered by this policy. If setup fails or is cancelled,
    a permission granted for that attempt is removed again.

## Exports

Exports are files that you save yourself. An encrypted export is protected with its own password.
An unencrypted export is created only after an explicit warning and confirmation.

## Shared vault (development, Firefox only, optional)

*Not part of any published version yet; this section takes effect with the version that ships it.*

- It is off until you set it up. Without it, the extension makes no network requests.
- When set up, CTA stores one encrypted file with your entries on the Nextcloud or WebDAV server **you**
  choose, and downloads it from there. The server sees the file's size and the access times, your
  user name and your app password, but not your entries or your master password.
- While the vault is unlocked with the master password, CTA contacts that server by itself: after changes,
  every 15 seconds while the popup or the settings page is visible, and otherwise about every 15 minutes.
- The server address, user name and app password are stored in your encrypted vault.
- Firefox asks for access to that server and for your consent to send login information. Both are
  removed when you disconnect. If setup fails or you cancel it, what you granted for that attempt is
  removed again. The file stays on the server until you delete it there.

## What the extension does not do

- No data leaves your device through the extension.
- No accounts, no cloud, no synchronization. A future synchronization feature would require your
  explicit opt-in, and this policy would be updated before it ships.
- No advertising, no profiling, no use of data for unrelated purposes, no transfer to third
  parties.

## Limited Use (Chrome Web Store)

The use of information received through Chrome APIs complies with the Chrome Web Store User Data
Policy, including the Limited Use requirements.

## Contact

Questions: the project's issue tracker, https://github.com/Shotte/compact-totp-authenticator/issues

Last updated: 1.2.0 (biometric unlock on Firefox for Android, backup reminder, link-list export).
Checked against the 1.2.0 source (`src/` identical to release candidate RC1 `4ca1fd7`) on 2026-12-19:
- no network APIs (`fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`) in the extension or its
  bundled library;
- required permissions unchanged (`storage`, `alarms`, `activeTab`); one optional host permission,
  `https://compact-totp-auth.github.io/*`, Firefox only, requested only when biometric unlock is
  turned on and used only as the passkey's identifier; the Chrome and Edge packages do not contain it;
- `data_collection_permissions: none`.
