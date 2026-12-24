# CTA 1.2.2: release record (2026-12-23)

CTA 1.2.2 is public on AMO for Firefox on the desktop and Firefox for Android, in the Chrome Web Store,
on Edge Add-ons and as a GitHub release. Candidate `1.2.1.90`
(source `c35e4a1`, acceptance in [../../RELEASE-CHECKLIST-1.2.2.md](../../RELEASE-CHECKLIST-1.2.2.md))
shipped with only the version number changed.

## Artifacts

| Channel | Identity |
|---|---|
| Source | merge commit `e2f21dab2084523a33b72477cb3c1ae469441d06` (PR #168); main CI run [51355496017](https://github.com/Shotte/compact-totp-authenticator/actions/runs/51355496017), 13/13 jobs |
| **AMO (listed)** | https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/ · version 1.2.2, AMO version ID `6913080`, file `5457091` (created 2026-12-23 14:47 UTC; submitted by the owner in their own terminal) |
| Firefox XPI (AMO-signed) | `C:\Workspace\_cta-release-1.2.2\dist\signing\1.2.2\signed\compact_totp_authenticator-1.2.2.xpi`, 357,308 bytes, SHA-256 `2c762e687bf62dee21e95dabe4b99c1855fdd5679a9ebc6a16fd836cef38b5ca` |
| Firefox source package | `dist\signing\1.2.2\source`, 57 files; `SHA256SUMS` SHA-256 `00b14135c500b29294c885386c74e1d55ea32f971a5d230459d7231411c7720c` |
| Chrome/Edge package | `C:\Workspace\_cta-release-1.2.2\dist\targets\chromium.zip`, 1,126,573 bytes, SHA-256 `3f5012327076c8163425f9d838790b6e62f544ee4e7cd2d5af977e768d1b8f01`; unsigned |
| **GitHub release** | https://github.com/Shotte/compact-totp-authenticator/releases/tag/v1.2.2 · annotated tag `v1.2.2` (`8105dc1`) → commit `e2f21dab2084523a33b72477cb3c1ae469441d06`; published 2026-12-23 19:03 UTC; notes include the known issue #166; assets below |
| **Chrome Web Store** | https://chromewebstore.google.com/detail/nlhedlfeagijdbndopfnpgpggeogpoko · public with **1.2.2**: Google's update service offers 1.2.2 (checked 2026-12-24 10:03 UTC; it still returned 1.2.1 at 2026-12-23 23:54 UTC), store page "Version 1.2.2", "Updated December 24, 2026". Pending review was reported by the owner from the dashboard on 2026-12-23. Exact submission date unverified |
| **Edge Add-ons** | https://microsoftedge.microsoft.com/addons/detail/ccpfliopooccdcimghfdpldnnlkibnbj · CRX ID `ccpfliopooccdcimghfdpldnnlkibnbj`; public with **1.2.2**, public product API last update 2026-12-23 16:43 UTC (checked 2026-12-23 19:56 UTC; the same API still returned 1.2.1 at 17:28 UTC). Submission date not recorded |

A submission date or review status is added only with dashboard evidence or the owner's confirmation.

GitHub release assets:

| Asset | SHA-256 |
|---|---|
| `compact_totp_authenticator-1.2.2.xpi` ("Firefox XPI (Mozilla-signed, AMO file 5457091)") | `2c762e687bf62dee21e95dabe4b99c1855fdd5679a9ebc6a16fd836cef38b5ca` |
| `compact-totp-authenticator-1.2.2-chromium.zip` ("Chrome/Edge unpacked installation package (unsigned)") | `3f5012327076c8163425f9d838790b6e62f544ee4e7cd2d5af977e768d1b8f01` |
| `SHA256SUMS.txt` | `5c80bf51b669829e5fa901e2f4680d6abff37f4a3a0b644ca835f2bcaca37966` |

## Artifact verification

| Check | Result |
|---|---|
| Pre-submission (RELEASE-VERIFY part A), clean checkout of `e2f21da` | `npm test` 494/494; Firefox lint 0/0/0 and `check-release` 30/30; Chromium `check-release` 33/33; `compare-release` against the candidate: Firefox 57 files and Chromium 61 files **EQUIVALENT** except the manifest version; the ZIP reproduces the dry-run SHA-256 |
| Local signed XPI | `verify-signed` 6/6: every source file byte-identical, only AMO signature files added, ID `{f587432b-b553-483e-b08d-4feac6378113}`, version 1.2.2, no `update_url`. Firefox accepts the signature (A-1: `signedState` 2) |
| AMO file 5457091, downloaded | byte-identical to the local signed XPI (`cmp`); AMO's "latest" download has the same SHA-256 |
| Public AMO API | listed, status public; compatibility Firefox 140.0+ and Firefox for Android 142.0+; file hash `sha256:2c762e68…b5ca`; license MIT. Release notes de and en-US: AMO renders the list as HTML; the text of all 4 items per language equals `amo-metadata-1.2.2.json` |
| AMO update service (`versioncheck.addons.mozilla.org`, asked for 1.2.1) | offers 1.2.2 to desktop Firefox and to Firefox for Android, file 5457091, `update_hash` `sha256:2c762e68…b5ca` |
| GitHub release, all three assets downloaded | byte-identical to the local files; `sha256sum -c SHA256SUMS.txt` OK; the tag points to `e2f21da`; the published notes equal the approved draft |
| Public Edge package (CRX 1.2.2, SHA-256 `7da181b7…609f`), downloaded | all 61 files of the release ZIP present; 60 byte-identical, `manifest.json` differs only in the `update_url` added by the store; one extra file, the store signature `_metadata/verified_contents.json` |
| Public Chrome package (CRX 1.2.2, 345,251 bytes, SHA-256 `a3f0ade950e24d8f2e6254147709e0ee7e572626ef2c036e240cd772a2851418`, equal to the hash given by the update service), downloaded 2026-12-24 | compared with the uploaded ZIP `3f501232…8f01`: all 61 files present; 60 byte-identical, `manifest.json` differs only in the `update_url` added by the store; one extra file, the store signature `_metadata/verified_contents.json`. No product difference |
| `main` after the release record (PR #170, merge commit `3cee5e97f1b4697ff2230e3909d5f1222b3e7a6a`) | CI run [51414031968](https://github.com/Shotte/compact-totp-authenticator/actions/runs/51414031968), 13/13 jobs |

## Installed check and the real listed update (agent, 2026-12-23)

Firefox 162.0.2 release on Windows, headless, throwaway profiles, synthetic data only. Script:
[scripts/listed-update.mjs](scripts/listed-update.mjs) (the 1.2.1 script plus a browser restart and
non-default appearance settings). Result file:
[release-1.2.2-installed-and-listed-update.json](release-1.2.2-installed-and-listed-update.json).

| Check | Result |
|---|---|
| A-1 | PASS: local signed 1.2.2 installed permanently from the file, active, `signedState` 2 |
| A-2 | PASS: synthetic vault; codes equal RFC 6238; locked refuses codes; wrong password refused; master password unlocks |
| B-1 | PASS: listed 1.2.1 installed from its AMO download URL (file 5445771), permanent, `signedState` ≥ 2, hash equals AMO 1.2.1 |
| B-2 | PASS: the AMO update service offers 1.2.2; installed from addons.mozilla.org; `signedState` ≥ 2; installed file hash equals the published 1.2.2 hash |
| B-3 | PASS: extension ID and moz-extension UUID unchanged; still a permanent install |
| B-4 | PASS: vault unchanged; all settings kept, including non-default lock, theme, colors, font size, row height, language, scan method and backup reminder; idle permission still granted |
| B-5 | PASS: wrong password refused, same master password unlocks; accounts and order unchanged; codes equal RFC 6238 |
| C-1 | PASS: after closing and restarting Firefox with the same profile, 1.2.2 is still installed and active with the same file and UUID; it starts locked and refuses codes |
| C-2 | PASS: after the restart, vault and all settings unchanged; wrong password refused, master password unlocks; accounts and order unchanged; codes equal RFC 6238 |

The script triggers the update through Firefox's add-on manager, not by clicks in `about:addons`.

## Not covered

- The AMO web page as displayed: `not_tested`. It answers automated requests with a bot challenge; the
  listing facts above come from the public AMO API.
- The reviewer notes and the privacy policy in the Developer Hub: `manual_review` (owner only).
- Chrome upload: file **owner-confirmed** (2026-12-23) as
  `C:\Workspace\_cta-release-1.2.2\dist\github-release-1.2.2\compact-totp-authenticator-1.2.2-chromium.zip`. That
  file's SHA-256 was checked again on 2026-12-23 and equals the published `3f501232…8f01`.
- Updates through the Chrome and Edge stores in an installed browser: `not_tested`; only the public packages
  were compared.
- Listed update on an Android device: `not_tested`. The S24 checks used the signed test build 1.2.1.9.
- Android emulator job (informational) on PR #169: stopped at the 15-minute limit after a live-camera probe
  got no answer; 32 PASS, 1 ERROR, 1 `not_tested`, later checks did not run
  ([run 51381295216](https://github.com/Shotte/compact-totp-authenticator/actions/runs/51381295216)). Known
  pattern, cause open (#128). The job passed on PR #168 with the same `src/` and tests.
- Real toolbar popup in Chrome and Edge: saved height in a low window (RC-3) `not_tested`; low and narrow
  windows and two columns at 20 px covered by automated checks only.
- Languages other than de and en: machine-assisted, no native review (#158).
- Known issue in 1.2.2: a backup with more than 1,000 accounts is refused on restore (#166).
