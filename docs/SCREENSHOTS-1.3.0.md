# Screenshots for 1.3.0

Status: **desktop images taken and reviewed on 2026-12-28** (RC-11): 114 images, Windows 11, Firefox 162.0.2, Chrome
159.0.8154.113, Edge 159.0.4402.78, German and English, extension code of the accepted candidate (`7afce6f`), visible run with the
real toolbar popup. They are in `<out>` (below), not in the repository. Retake the affected images after every UI change before the
release; `manifest.json` names the commit.
**S24 images** (RC-12) were taken by the owner: the popup on 2026-12-27 with the test build 1.2.2.17 (`6bcf5af`), the Vault tab in
German and English on 2026-12-28 with 1.2.2.20 (`7afce6f`), which shows the two passwords.
Only the folders
`firefox`, `chrome`, `edge` and `s24/store` are for submission, never images of trial runs.

The files in `s24/store` are cut from the originals in `s24` and scaled onto 1280 × 800; nothing is drawn over. Cut off:
status and navigation bar, the lower rows, and the metadata of the phone. The originals themselves are not for submission.
`s24/manifest.json` holds the checksums. `vault_synced_de.jpg` and `vault_synced_en.jpg` are the older Vault photos and are not selected.

## Rules
- Synthetic accounts and secrets, disposable profiles. No password, app password, setup QR code or private server
  address. On the desktop the server is `cloud.example.org`, a reserved name that the script serves itself.
- Each set has a `manifest.json` with commit, clean checkout or not, version, browser, platform, locale and SHA-256.
- `--native` copies from the screen. It stops when another program's window is in the picture, other tabs are hidden and
  Edge does not sign in with the Windows account. Still look at every image before using it.

## Store requirements (checked on the official pages, 2026-12-26)
| Store | Screenshots | Languages |
|---|---|---|
| [Chrome Web Store](https://developer.chrome.com/docs/webstore/images) | 1 to 5; 1280 × 800 or 640 × 400; square corners, no padding | per language possible |
| [Edge Add-ons](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension) | optional, at most 6; 1280 × 800 or 640 × 480 | per language |
| [AMO](https://extensionworkshop.com/documentation/develop/create-an-appealing-listing/) | no practical limit; 1280 × 800 recommended, else ratio 1.6:1 | captions per language, images shared by all |

All images are PNG, 1280 × 800. S24 images only fit AMO.

## Commands
Run from a clean checkout of the candidate (`npm ci`, `node scripts/build-targets.mjs chromium`). `<out>` is
`C:\Workspace\_scratch\compact-totp-authenticator\1.3.0-screenshots`. Visible runs need the owner's go-ahead.

```sh
node test/browser/acceptance-shots.mjs --lang=de --out=<out>/firefox --native    # and --lang=en
node test/chromium/store-screenshots.mjs --lang=de --out=<out>/chrome --native   # and --lang=en
node test/chromium/store-screenshots.mjs <path to msedge.exe> --lang=de --out=<out>/edge --native
```

The installed Firefox is a German build: its own texts (file button) stay German. For `--lang=en` set `FIREFOX_BIN` to
an unpacked official en-US build of the same version.

Without a visible window (trial): `MOZ_HEADLESS=1` without `--native`, and `CHROMIUM_HEADLESS=1`.

## Selection and captions

### AMO (Firefox)
| # | File in `firefox/<lang>/store/` | Caption (en) | Caption (de) |
|---|---|---|---|
| 1 | `popup-light` | One compact row per account; click a code to copy it. | Eine kompakte Zeile pro Konto; ein Klick kopiert den Code. |
| 2 | `popup-two-columns` | Two columns on the desktop, if you like. | Auf Wunsch zwei Spalten am Computer. |
| 3 | `vault-connected` | Shared vault through a Nextcloud or WebDAV server you choose (Firefox on desktop and Android). | Gemeinsamer Tresor über einen Nextcloud- oder WebDAV-Server deiner Wahl (Firefox am Computer und unter Android). |
| 4 | `popup-conflicts` | The popup tells you when an entry needs your decision. | Das Popup zeigt, wenn ein Eintrag deine Entscheidung braucht. |
| 5 | `vault-conflicts` | Changed in two places? Compare both versions and choose. | An zwei Stellen geändert? Beide Versionen vergleichen und auswählen. |
| 6 | `settings-entries` | Manage, edit and reorder your entries. | Einträge verwalten, bearbeiten und sortieren. |
| 7 | `popup-dark` | Dark theme. | Dunkles Design. |
| 8 | `s24/store/popup` | Firefox for Android: large rows, tap to copy. | Firefox für Android: große Zeilen, Tippen kopiert. |
| 9 | `s24/store/en-vault` (German: `de-vault`) | The same shared vault on your phone; the device keeps its local CTA password. | Derselbe gemeinsame Tresor auf dem Smartphone; das Gerät behält sein lokales CTA-Passwort. |

AMO gets the popup on a neutral background (owner's decision, 2026-12-28), not the `-native` images.
Captions in the other six languages:
[AMO-LISTING-1.3.0-TRANSLATIONS.md](AMO-LISTING-1.3.0-TRANSLATIONS.md).

### Chrome Web Store (1 to 5) and Edge Add-ons (1 to 6)
No picture of the shared vault: these versions do not have it. The dashboards have no caption field that we know of;
the captions are for the description or alternative texts.

| # | File in `chrome/` or `edge/` | Caption (en) | Caption (de) |
|---|---|---|---|
| 1 | `<lang>-1-popup` | One compact row per account; click a code to copy it. | Eine kompakte Zeile pro Konto; ein Klick kopiert den Code. |
| 2 | `<lang>-5-popup-two-columns` | Two columns on the desktop, if you like. | Auf Wunsch zwei Spalten am Computer. |
| 3 | `<lang>-3-qr-preview` | Scan a QR code and check it before saving; the key stays masked. | QR-Code scannen und vor dem Speichern prüfen; der Schlüssel bleibt verdeckt. |
| 4 | `<lang>-2-accounts` | Manage, edit and reorder your entries. | Einträge verwalten, bearbeiten und sortieren. |
| 5 | `<lang>-4-appearance` | Theme, colours, font size and row height. | Design, Farben, Schriftgröße und Zeilenhöhe. |
| 6 (Edge only) | `<lang>-6-vault` | Import, export and encrypted backup in one place. | Import, Export und verschlüsselte Sicherung an einer Stelle. |

The other six languages use the English images, as before.
