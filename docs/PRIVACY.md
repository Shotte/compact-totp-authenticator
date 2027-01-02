# Privacy policy – Compact TOTP Authenticator

**Deutsch:** [Datenschutzerklärung auf Deutsch](PRIVACY.de.md)

This policy applies to Compact TOTP Authenticator (CTA) 1.3.0 and later, for Firefox (desktop and
Android), Chrome and Edge.

For version 1.2.2 and earlier, the
[previous policy](https://github.com/Shotte/compact-totp-authenticator/blob/v1.2.2/docs/PRIVACY.md) applies.

## Summary

- The developer receives no data from CTA. There is no analytics, no telemetry and no advertising, and nothing is
  sold.
- CTA makes no network requests unless you set up a **shared vault**. It is optional and off by default. When it is set up,
  CTA exchanges one encrypted file with the Nextcloud or WebDAV server that **you** choose, and contacts no other server.
- The shared vault is available in Firefox (desktop and Android) from 1.3.0, and in Chrome and Edge from the version that
  introduces it there. Below, "the new version" means that version, in every browser.
  **CTA 1.3.0 for Chrome and Edge does not have it and makes no network requests.**

## What the extension handles on your device

Without a shared vault, all of this stays on your device.

- **Your TOTP accounts:** name, optional website, secret and code settings.
  - They are stored in your browser profile, encrypted with AES-256-GCM under a key derived from
    your local CTA password (PBKDF2-SHA-256, 600,000 iterations).
- **Your local CTA password** (called "master password" before 1.3):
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

## Shared vault (optional)

A shared vault lets you use the same entries on several devices. It is available in Firefox from 1.3.0, and in Chrome and
Edge from the new version.

**When CTA asks for your consent.** From the new version, CTA first shows its own notice when you set up a shared vault. It
names the server and says what is sent to it. Nothing is sent to the server before you choose "Agree and continue". Your
browser can then ask as well: for access to that one server and, in Firefox, for consent to send login information (Firefox
calls this data type "authentication information"). If you cancel CTA's notice or refuse your browser's prompt, nothing is sent and you go on using CTA on this
device only. Firefox versions before the new version have no notice of their own; there only Firefox itself asks, after you submit the form.

**If you connect to an existing shared vault and cancel the preview.** The preview comes after your consent. By then CTA has
already contacted the server to test the connection: it has sent your user name and app password, read the shared file, and
written and deleted the small test file described below. If you cancel the preview, no entries are merged and the shared file is not changed.

**If you withdraw the access in your browser.** CTA then sends nothing to the server. Your codes keep working, and changes stay
on your device. From the new version, sync stays paused, also after a browser restart, until you choose "Allow server access
again" and agree, or give access that includes this server back in the browser's settings. Access to a different server does not end the pause.
Your browser may not show a prompt of its own then. In earlier Firefox versions, "Sync now" asks for the access again.

**What is sent to your server.**
- Your user name and app password for that server, with every request, over HTTPS. CTA does not use unencrypted
  connections.
- One file, `cta-shared-vault.json`. It holds your entries (names, websites, secrets, code settings, favorite
  marks and their order), the time of each change, information about deleted entries, and versions that wait for your decision. All of this is encrypted with AES-256-GCM on your
  device, under a key derived from the shared vault password (PBKDF2-SHA-256, 600,000 iterations). Only the technical
  details needed to decrypt it, such as the salt and the number of iterations, are readable.
- During setup, a small test file without personal data. CTA uses it to check that the server protects the file against
  being overwritten by accident, and then deletes it.

Neither your local CTA password nor the shared vault password is sent, nor are your settings.

**What the server can see.** Your user name and app password, the size of the file and when it is read or changed, and, as
with any connection, your IP address and what your browser tells every server about itself. It cannot read your entries.
Whoever has the file, the server's operator included, can try to guess the shared vault password, so choose a strong one. The
server may keep older versions and backups of the file. Changing the shared vault password does not change those: they stay
readable with the password they were written with. Your server's operator is responsible for that data under its
own privacy policy.

**When CTA contacts the server.** During setup, when you choose "Sync now", when you change the shared vault password or enter a changed one, and by itself while the vault is unlocked with
the local CTA password: after unlocking and after changes, when you open or return to the popup or the settings page, when
your device is online again while one of them is visible, about every 15 seconds while one of them is visible, and otherwise about every 15 minutes. If a
sync does not finish, CTA tries again after about a minute. While the device sleeps or the browser is closed, CTA does not contact the server. On Android, the system can pause Firefox in the background;
CTA then contacts the server when you return to it and it is unlocked. After a refused login, withdrawn access or
a changed shared vault password, CTA does not contact the server by itself until you have acted. While the vault is locked, or only the biometric code view is
open, CTA does not contact the server.

**What is stored on your device.** The server address, user name and app password, and the key derived from the shared
vault password (while a change of that password is not confirmed, also the new key), only inside your encrypted vault. The shared vault password itself is not stored. None of this is part of an export. The time and result of the last sync are stored without account data.
From the new version, CTA also notes, outside the encrypted vault, that you withdrew the access, and, only until a setup is finished or cancelled,
the server's name for which access was granted. For the browser session only, it keeps in memory for which servers access was given. None of these notes contains your user name or a password.

**How to stop.** "Disconnect" in Settings → Vault ends the sync, deletes the server's login information and the shared vault's key from your vault and
gives back the access to the server and, in Firefox, the consent to send login information. Your entries stay on the device. If you restored or
replaced your vault before, its kept encrypted copy can still contain them. **The file stays on the server until you delete it there.** You can
also revoke the app password on the server. If a setup fails or you cancel it, CTA withdraws the permissions you granted for
that attempt; permissions that were there before stay. If the browser is closed during a setup, the new version and later ones withdraw
them the next time you unlock CTA with the local CTA password. In earlier Firefox versions they can remain until you remove them in
Firefox's add-on settings. CTA does not contact the server without a shared vault.

## What the extension does not do

- No data goes to the developer. There is no CTA account and no CTA server.
- No data leaves your device through the extension, except to the server you choose when you use a shared vault.
- No advertising, no profiling, no use of data for unrelated purposes, no transfer to third
  parties other than the server you choose.

## Limited Use (Chrome Web Store)

The use of information received through Chrome APIs complies with the Chrome Web Store User Data
Policy, including the Limited Use requirements.

## Contact

Questions: the project's issue tracker, https://github.com/Shotte/compact-totp-authenticator/issues

Last updated: shared vault also in Chrome and Edge (from the version that introduces it there).
