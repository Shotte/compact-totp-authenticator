# GitHub release v1.1.0: prepared draft (published 2026-12-19)

**Status:** published with the owner's approval: <https://github.com/Shotte/compact-totp-authenticator/releases/tag/v1.1.0>.
- Annotated tag `v1.1.0` → `b961368904bf3c5ab253078fd1f9ca551b4ed0f4`.
- Assets: the AMO-signed XPI (SHA-256 `b74ab3a4…f778`, checked again after download with `sha256sum -c`) and `SHA256SUMS.txt`.
- **The Chromium ZIP was not attached:** standalone GitHub distribution had not been approved.
- The release text below was used without the ZIP line, plus the note that 1.1.0 was published on AMO on 9 December 2026.

## Target and assets

| Item | Value |
|---|---|
| Tag | `v1.1.0` (annotated), on commit `b961368904bf3c5ab253078fd1f9ca551b4ed0f4`, the release source; `src/` tree `a818067` |
| Title | Compact TOTP Authenticator 1.1.0 |
| Asset 1 | `compact_totp_authenticator-1.1.0.xpi`: the AMO-signed listed XPI, 301,415 bytes, SHA-256 `b74ab3a470de73b31cd941e1ed30b4ad595b207f7a8d0c7278d2e3b868c6f778` (`verify-signed` 6/6; equal to the AMO file hash) |
| Asset 2 | `compact-totp-authenticator-1.1.0-chromium.zip` (renamed `dist/targets/chromium.zip`): 951,502 bytes, SHA-256 `087a8fa891eec129d7462fd872639edea40b30819a81e4cc1ebdec02aa288992`. Unsigned; for manual loading and as the future store package. Leave it out if the owner wants Chromium distributed only through the stores |
| Asset 3 | `SHA256SUMS.txt`: the two lines below |

```text
b74ab3a470de73b31cd941e1ed30b4ad595b207f7a8d0c7278d2e3b868c6f778  compact_totp_authenticator-1.1.0.xpi
087a8fa891eec129d7462fd872639edea40b30819a81e4cc1ebdec02aa288992  compact-totp-authenticator-1.1.0-chromium.zip
```

## Release text

Based on `docs/RELEASE-NOTES-1.1.0.md`, English section. Release date: 2026-12-09 (AMO approval).

```markdown
**Install:** Firefox (desktop and Android) from addons.mozilla.org:
https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/ (updates automatically).
The attached XPI is the same Mozilla-signed file (SHA-256 below).

**New in 1.1.0**
- Firefox for Android (142 or newer) with a touch layout.
- Google Chrome and Microsoft Edge (148 or newer) from the same code base; store listings follow
  separately.
- QR import: capture a region of the current tab, choose an image, take a photo or paste an
  otpauth:// link. Decoded offline; masked preview before saving; already stored accounts are
  not added twice.
- Highlighting of matching accounts using the current tab's address (not stored).
- Eight languages (English, German, French, Spanish, Italian, Brazilian Portuguese, Dutch,
  Polish) with a language setting. The six new translations are machine-assisted and were
  reviewed with AI-assisted QA, not by native speakers; corrections are welcome as issues or
  pull requests.
- Settings in tabs.

**Unchanged:** vault format, encryption (AES-256-GCM, PBKDF2-SHA-256 600,000 iterations) and
extension ID; data from 1.0.0 is kept on update. No new permissions, no network access, no data
collection.

**Known limitations:** on Firefox for Android the live camera is not available in extension
pages (Firefox bug 1878830); "Take a photo" uses the camera app. The extension name in browser
menus follows the browser language.

**Checksums (SHA-256)**
- compact_totp_authenticator-1.1.0.xpi: b74ab3a470de73b31cd941e1ed30b4ad595b207f7a8d0c7278d2e3b868c6f778
- compact-totp-authenticator-1.1.0-chromium.zip: 087a8fa891eec129d7462fd872639edea40b30819a81e4cc1ebdec02aa288992
```

## Commands (only after the owner approves the tag and the release)

```powershell
Set-Location C:\Workspace\_cta-release-1.1.0
$xpi = "dist\signing\1.1.0\signed\compact_totp_authenticator-1.1.0.xpi"
if ((Get-FileHash $xpi -Algorithm SHA256).Hash -ne "B74AB3A470DE73B31CD941E1ED30B4AD595B207F7A8D0C7278D2E3B868C6F778") { throw "XPI hash differs" }
Copy-Item dist\targets\chromium.zip "$env:TEMP\compact-totp-authenticator-1.1.0-chromium.zip"
git tag -a v1.1.0 b961368904bf3c5ab253078fd1f9ca551b4ed0f4 -m "Compact TOTP Authenticator 1.1.0"
git push origin v1.1.0
gh release create v1.1.0 $xpi "$env:TEMP\compact-totp-authenticator-1.1.0-chromium.zip" SHA256SUMS.txt --title "Compact TOTP Authenticator 1.1.0" --notes-file release-notes-1.1.0.md
```

Before running them:
- write the release text above to `release-notes-1.1.0.md`;
- write the two checksum lines to `SHA256SUMS.txt`;
- the tag push publishes the tag immediately, and the push goes to GitHub only (never Forgejo).
