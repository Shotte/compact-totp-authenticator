# Privacy policy – Compact TOTP Authenticator

Status: **draft for review** (1.1-C, 2026-12-04). It applies to the Firefox (desktop and Android), Chrome and Edge versions. It
becomes the published policy only after the owner approves it (1.1-C).

## Summary

Compact TOTP Authenticator does not collect, transmit, sell or share any data. It has no network
access, no analytics and no telemetry.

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
  - All of these are decoded on your device and then discarded.
  - Only the account you confirm is stored, encrypted like any other account.
  - Recapturing a page keeps, for the browser session only, the tab number and a one-way
    fingerprint (SHA-256) of the page address, never the address itself or the page content.
- **Your language choice**, as a setting on your device.

## Exports

Exports are files that you save yourself. An encrypted export is protected with its own password.
An unencrypted export is created only after an explicit warning and confirmation.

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

Last updated: draft, 2026-12-04 (QR import, screen capture, Android, language setting).
