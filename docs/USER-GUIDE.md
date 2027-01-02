# User guide

Applies to Compact TOTP Authenticator (CTA) 1.x, including 1.1.0 (Firefox for Android, Chrome,
Edge, QR import, eight languages; marked "1.1" below).

The UI is available in German, English, French, Spanish, Italian, Brazilian Portuguese, Dutch
and Polish (1.1). It follows the browser's language unless you choose one in Settings → General
→ Language.

## 1. Installation

Requirements:
- Firefox 140 or newer (desktop; current release or ESR);
- 1.1: Firefox for Android 142 or newer (declared minimum; tested on 160 and 162 Beta);
- 1.1: Chrome or Edge 148 or newer (declared minimum; tested on 158).

Firefox (desktop and Android) installs CTA from addons.mozilla.org. Chrome and Edge install it
from their store page once it is published. The steps below are for Firefox desktop; the other
browsers ask for the same permissions.

1. Open the add-on page on addons.mozilla.org: <https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/>.
2. Click "Add to Firefox" and confirm the permissions:
   - store data;
   - set alarms for the auto-lock;
   - access the current tab only when you click the toolbar button, used to highlight the
     matching account.
3. The CTA button appears in the toolbar. If it is not visible, open the puzzle-piece menu
   and pin it. Keyboard shortcut: Ctrl+Shift+2 (Command+Shift+2 on macOS; until 0.9.3 it was
   Alt+Shift+A, which opens the View menu in German Firefox). You can change it under
   about:addons → gear → "Manage Extension Shortcuts". Firefox refuses its own shortcuts there,
   but it does not check menu access keys: avoid Alt+letter on Windows and Linux.
4. On first use, open the settings page from the popup and create a local CTA password: at
   least 12 characters, entered twice. **Remember it:** without it, your accounts cannot
   be recovered (see §5).

The settings page has six tabs:
- **2FA entries**: the list, add, edit, delete, reorder, and QR import;
- **Vault** (1.3; up to 1.2.2 these controls were in General): import, export and backup, restore
  and previous vault state;
- **General**: language and popup sorting;
- **Security** (1.2): automatic lock, idle lock, biometric unlock and changing the local CTA password.
  The lock settings can only be changed while CTA is unlocked with the local CTA password;
- **Appearance**: preview, theme, colors, font size, row height;
- **QR Scanner** (1.1): preferred scan method, camera, capabilities.

While the vault is locked, the setup or unlock form appears above the tabs.

## 2. Daily use

- **Unlock:** enter the local CTA password in the popup. CTA locks again after 15 minutes
  without activity (adjustable), when you click the lock button, and when Firefox
  restarts. Optionally it also locks when the computer is idle: settings → Security → "Also lock when
  the computer is idle". This asks for the browser's optional "idle" permission.
  From 1.2 these lock settings are stored inside the encrypted vault, so they can only be changed
  while CTA is unlocked with the local CTA password.
- **Biometric unlock (1.2, optional):** settings → Security → "Open with fingerprint or device
  lock (view codes only)". Confirm with the local CTA password; the browser then asks for a
  permission and your device creates a passkey. Afterwards the locked popup shows "Unlock with
  biometrics". This opens the codes only, marked "Codes only · as of <time>". Adding, editing,
  importing, exporting and changing settings still need the local CTA password; entering it turns
  the session into a full one. Turn the box off (with the local CTA password) to remove it. If the
  passkey syncs to your other devices through your passkey provider, the code view can be opened
  there too. Offered only where it has been tested on real devices, currently Firefox for
  Android.
- **Copy a code:** click a row, or select it with Tab and press Enter or Space. A green
  check mark confirms the copy. 1.2: in the popup list, the Up and Down arrow keys move between
  rows, Home and End jump to the first and last row.
- **Search (1.2):** click the magnifier in the popup footer, or start typing while a row has the
  focus. The list shows only entries whose name contains the text; upper and lower case and accents
  are ignored. Escape clears the search. The search text is never stored.
- **Popup width (1.2):** on the desktop the popup becomes wider by itself when an account name
  does not fit, up to 360 px; it never changes while you search. Longer names end in "…" and are
  shown in full as the tooltip. There is no setting for it. Android is unchanged.
- **Manage accounts:** add, edit, delete and reorder accounts in the settings tab "2FA entries". The
  secret key is never shown again after saving. Short keys (under 16 characters) are
  accepted with a warning.
- **Favorites (1.2):** click the star ☆ next to an account in "2FA entries" to show it at the top.
  Favorites come first in the popup, without any mark there; the chosen sorting applies within the
  favorites and within the other accounts. ↑/↓ move an account within its group. Changing
  favorites or the order needs a password unlock. The encrypted backup keeps favorites; CTA 1.1
  cannot read a backup that contains favorites.

- **Add an account from a QR code (1.1):** popup → "Scan QR code", or Settings → 2FA entries →
  "Import QR code". On the desktop, the popup button starts the method chosen in Settings → QR
  Scanner (default "Automatic": screen region first) and shows the choice only for "Always ask";
  on Android the choice always comes first. The methods:
  - **Capture a screen region:** the current tab is frozen. Select the QR code with a little
    margin (one finger on Android; two fingers move and zoom).
  - **Choose an image** or **Take a photo:** on Android, Firefox first asks Camera or Files.
  - **Paste a link:** an `otpauth://` link.
  - **Live camera:** where the browser allows it.

  Decoding happens on your device. CTA shows a preview with the secret masked and adds the
  account only when you click "Add account".
- **Duplicates (1.1):** an account with the same secret, algorithm, digits and period as a stored
  one is refused. CTA names the stored entry in an "Already stored" notice. Different names do
  not make it a new account.
- **Language (1.1):** Settings → General → Language. "Automatic" follows the browser. The page
  reloads in the chosen language, and the popup uses it the next time it opens. The extension's
  name in browser menus always follows the browser's language.
- **Firefox for Android (1.1):** open CTA from the browser menu → Extensions. Rows are larger for
  touch; tap a row to copy, and long-press it to see a long name.

## 3. Backup (export)

Make a backup after setting up and after every change. CTA cannot recover anything
without one.

- **Encrypted export (recommended):** Settings → Vault → "Export and backup" → "Encrypted CTA backup
  (recommended)". Choose an export
  password (at least 12 characters, different from the local CTA password unless you tick
  the option) and confirm it with your local CTA password. The file `cta-export-<date>.json`
  is handed to the browser for saving. Check the browser's downloads that it was saved.
  Store the file and the export password in different places.
- **Backup reminder:** the same section shows a short note when an encrypted backup is due:
  you have entries but never made an encrypted export, or your last one is older than 30 days
  and the vault has changed since. After an encrypted export the section asks "Did you save
  the backup file in a safe place?": click "Yes, saved" only once the file is really saved. Only that confirmation
  counts as a backup and clears the note; if you ignore it, the note stays.
  Unencrypted exports do not count. Untick "Remind me when an encrypted backup is due" in the
  same section to turn it off. The popup never shows it.
- **Unencrypted export** (complete CTA format) and **`totp.json`** (for the original
  extension, only when no information would be lost) are available after a warning and
  confirmation. These files contain your secret keys in plain text. Store them offline
  and delete them when no longer needed.
- **otpauth link list (1.2):** an unencrypted text file with one `otpauth://` link per account,
  for moving to another authenticator app. It is not a CTA backup: website, favorites and order
  are not included. Same warning, confirmation and local CTA password as above.

## 4. Migration and restore

- **From the original extension:** export `totp.json` there, then in CTA open Settings →
  Vault → Import and restore and choose the file. The preview shows each entry:
  - new, or name exists (both imported);
  - duplicate (skipped);
  - invalid (skipped, with a reason);
  - no name: an editable generated name such as "Unnamed 1".

  Untick entries you do not want, enter your local CTA password and click "Add selected".
  Existing accounts are never changed.
  Afterwards, delete `totp.json`: it contains your keys in plain text. Details:
  [MIGRATION.md](MIGRATION.md).
- **CTA unencrypted export:** same import, with every parameter kept.
- **Restore or add from an encrypted export** (new computer, new profile, or a few entries
  back): set up CTA with a local CTA password, then Settings → Vault → "Import and restore" and
  choose the file. For an encrypted backup CTA asks for its export password and your master
  password once; "Check backup" changes nothing yet. The preview lists every entry with a
  checkbox: "Add selected" appends the ticked entries and never changes existing ones.
  Entries that are already present, or have the same key with other settings, cannot be
  ticked. For an empty vault, adding everything is the restore. The check stays valid for at
  most 3 minutes and ends with any lock.
- **Replace the whole vault** instead: below the preview, "Replace the whole vault with this
  backup instead …" shows what would be lost and asks once for confirmation. The previous
  vault state is kept as an encrypted copy that you can restore or discard in the same tab:
  enter your local CTA password once and click "Restore previous vault" (swaps the two states,
  nothing is lost) or "Delete previous vault state" (irreversible). One dialog asks for
  confirmation; Cancel is preselected.

## 5. Shared vault (1.3)

Settings → Vault → "Shared vault" keeps the same entries on several devices through one encrypted file on your
own Nextcloud or WebDAV server. It is available in Firefox (desktop and Android) from 1.3.0, and in Chrome and Edge from the version
that introduces it there ("the new version" below, in every browser). Devices with different browsers can share one vault. There are two independent passwords:

- The **local CTA password** unlocks CTA on one device. Up to 1.2 it was called "master password".
- The **shared vault password** is needed to connect a device and to change that password itself. Store it safely, for
  example in a password manager. CTA cannot show it, and nobody can reset it.

### Set up

1. In Nextcloud, create an app password for CTA (Settings → Security). Do not use your normal Nextcloud password.
2. **First device:** Settings → Vault → "Create a shared vault". Enter the server address, user name, app password and a new
   shared vault password, and confirm with the local CTA password.
3. From the new version, CTA first shows a notice that names the server and what is sent to it. Nothing is sent before you
   choose "Agree and continue". Then the browser can ask for access to this server: allow it. If you cancel the notice or
   refuse the prompt, nothing is sent and CTA stays as it was.
4. **Every other device:** "Connect to an existing shared vault" with the same address and the same shared vault password.
   The preview shows what would be merged. Nothing is merged before you choose "Connect".
   If you cancel the preview, nothing is merged, but CTA has already contacted the server to test the connection.

### Daily use

- CTA syncs by itself while it is unlocked with the local CTA password: after changes, when you open it, and about every 15
  minutes in the background. While CTA is locked, nothing is synced. "Sync now" is only needed if you do not want to wait.
- Without a connection, codes and changes keep working. CTA catches up later.
- If two devices changed the same entry differently, both versions are kept and the popup says that a decision is open.
- "Disconnect" ends the sync on this device. Your entries stay, and so does the file on the server.

### Sync is paused: server access withdrawn (from the new version)

If you take the access away in the browser's extension settings, CTA sends nothing to the server any more, also after a restart
of the browser. Codes keep working, and changes wait on this device. To go on, choose "Allow server access again" in
Settings → Vault and agree. The browser may ask once more, or may not. Access that you give back in the browser's settings counts
only if it includes this server.

### Shared vault password forgotten

Connected devices go on working and synchronizing. But no further device can join, and the password cannot be
changed. You can move to a replacement shared vault without losing entries. **Do not delete, move or rename the old
file, and do not disconnect any device before step 4.** Connected devices are the only ones that can still open that file.

1. **Look at every device.** Unlock CTA with its local CTA password and open Settings → Vault. Choose "Sync now". Decide all
   open conflicts: waiting versions are lost when you disconnect and are not part of a backup. If the device asks for a new shared
   vault password or cannot reach the server, its latest changes exist only there. Do not reset it.
   If a device asks for a new password, somebody has changed it: find out the new one first, then you need no replacement.
2. **Make an encrypted backup** on every device whose entries or changes are not on another one, at least on the most complete one
   (section 3). Save it outside this device, with its own export password.
3. **Verify each backup.** On the same device, choose the file under "Import and restore", enter the export password and the local
   CTA password, and click "Check backup". It must say "Backup verified successfully", and all entries must appear as already present.
   Then click "Cancel". Checking changes nothing.
4. **Create a new, empty folder** on the server, for example `CTA-new`. CTA does not create folders.
5. **On the most complete device:** "Disconnect", then "Create a shared vault". As the server address enter the full WebDAV
   address of the new folder; for Nextcloud `https://cloud.example.org/remote.php/dav/files/<user>/CTA-new`. Only the server name
   would lead to the old place. Set a new shared vault password and store it.
6. **On every other device,** one after the other: "Disconnect", then "Connect to an existing shared vault" with the same
   address and the new password. Check the preview before you confirm. An entry that was deleted elsewhere but still exists on this
   device comes back; delete it again.
7. **Compare.** "Sync now" on all devices, decide conflicts, and check that all show the same entries and codes. Keep the old
   file and the backups until then. What happens to them afterwards is your decision.

No device's local CTA password changes in this process.

## 6. Updates and recovery

- **Updates:** the public version from [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/) updates automatically through
  Firefox like other add-ons (RELEASE.md §4). Your encrypted data, settings and account
  order are kept. After an update, unlock with your usual local CTA password. Make a fresh
  encrypted export before major updates anyway.
- **Forgotten local CTA password:** the accounts cannot be decrypted, and nobody (including
  the developers) can recover them. Remove CTA's data (uninstall the add-on), install it
  again and restore your last encrypted export (§4).
- **Damaged data:** if CTA reports damaged data at unlock, it offers to restore the
  previous saved state after your confirmation and the correct password. It never
  overwrites anything without asking. If CTA says the stored data is damaged and cannot be
  restored safely, entering the password again does not help. Remove CTA (uninstall the
  add-on), install it again and restore your last encrypted export (§4).
- **Lost computer or profile:** install CTA elsewhere and restore your encrypted export.

## 7. Security notes and limitations

- Secrets are stored encrypted (AES-256-GCM). The key is derived from your master
  password (PBKDF2-SHA-256, 600,000 iterations) and held by CTA only while it is unlocked (the browser may cache the derived key
  until it quits; SECURITY.md §11.5). CTA
  needs no internet connection. It sends data only if you set up a shared vault, and only to the server you chose
  ([privacy policy](PRIVACY.md)).
- While CTA is unlocked, anyone using your browser profile can see and copy codes. Lock it
  (button, shortcut, auto-lock) when you leave the computer. Locking the screen alone is
  not detected by Firefox; use the idle option if you want that.
- Codes copied to the clipboard stay there until something else is copied.
- CTA protects your keys on disk and against websites. It cannot protect against malware
  on your computer or against someone who knows your local CTA password.
- Download success is shown only in the browser's downloads; CTA does not see it.
- Technical details and known limitations: [SECURITY.md](SECURITY.md).
