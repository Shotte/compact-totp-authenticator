# CTA 1.3.0: release record (2026-12-28)

CTA 1.3.0 is public on AMO for Firefox on the desktop and Firefox for Android, in the Chrome Web Store, on Edge
Add-ons and as a GitHub release. Candidate `1.2.2.92`
(source `7afce6f`, acceptance in [../../RELEASE-CHECKLIST-1.3.0.md](../../RELEASE-CHECKLIST-1.3.0.md))
shipped with only the version number changed.

## Artifacts

| Channel | Identity |
|---|---|
| Source | merge commit `2d76c58f1d5cb236b621045626bea32b0ba5458e` (PR #186); main CI run [52307893691](https://github.com/Shotte/compact-totp-authenticator/actions/runs/52307893691), 13/13 jobs |
| **AMO (listed)** | https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/ · version 1.3.0, AMO version ID [`6941404`](https://addons.mozilla.org/api/v5/addons/addon/%7Bf587432b-b553-483e-b08d-4feac6378113%7D/versions/6941404/), file [`5485405`](https://addons.mozilla.org/firefox/downloads/file/5485405/compact_totp_authenticator-1.3.0.xpi) (created 2026-12-28 14:09 UTC; submitted by the owner in their own terminal) |
| Firefox XPI (AMO-signed) | `C:\Workspace\_cta-release-1.3.0\dist\signing\1.3.0\signed\compact_totp_authenticator-1.3.0.xpi`, 410,659 bytes, SHA-256 `bf1ddd056b528de05702cd107c1d57d2392e8a6f288b765af6b07f1add4298e0` |
| Firefox source package | `dist\signing\1.3.0\source`, 64 files; `SHA256SUMS` SHA-256 `32ea926a526dc6a14e71f676eb3f3cf2bbd60d62b8a1934a5abc696051ccfc9c` |
| Chrome/Edge package | `C:\Workspace\_cta-release-1.3.0\dist\targets\chromium.zip`, 68 files, 1,330,994 bytes, SHA-256 `3b8ff069587dcdd19549999f27b06d0d1d6701ed53e01641f99b58b905d75c27`; unsigned |
| **GitHub release** | https://github.com/Shotte/compact-totp-authenticator/releases/tag/v1.3.0 · annotated tag `v1.3.0` (`1226dd1`) → commit `2d76c58f1d5cb236b621045626bea32b0ba5458e`; published 2026-12-28 15:44 UTC; assets below |
| **Chrome Web Store** | https://chromewebstore.google.com/detail/nlhedlfeagijdbndopfnpgpggeogpoko · public with **1.3.0** (checked 2026-12-29 11:40 UTC; still 1.2.2 at 2026-12-28 19:50 UTC); submitted once on 2026-12-28 (15:20 UTC) |
| **Edge Add-ons** | https://microsoftedge.microsoft.com/addons/detail/ccpfliopooccdcimghfdpldnnlkibnbj · public with **1.3.0** (seen 2026-12-28 17:50 UTC; the same check still returned 1.2.2 at 17:10 UTC); submitted once on 2026-12-28 (15:21 UTC) |

Both stores published by themselves after their review.

GitHub release assets:

| Asset | SHA-256 |
|---|---|
| `compact_totp_authenticator-1.3.0.xpi` (Mozilla-signed, AMO file 5485405) | `bf1ddd056b528de05702cd107c1d57d2392e8a6f288b765af6b07f1add4298e0` |
| `compact-totp-authenticator-1.3.0-chromium.zip` (Chrome/Edge package, unsigned) | `3b8ff069587dcdd19549999f27b06d0d1d6701ed53e01641f99b58b905d75c27` |
| `SHA256SUMS.txt` | `45f186ba5ac81004cb1c2396a62667dde8213553688018237308d40e29fee356` |

## Artifact verification

| Check | Result |
|---|---|
| Pre-submission (RELEASE-VERIFY part A), clean checkout of `2d76c58` | `npm test` 580/580; Firefox lint 0/0/0 and `check-release` 30/30; Chromium `check-release` 33/33; `compare-release` against the candidate: Firefox 64 files and Chromium 68 files **EQUIVALENT** except the manifest version |
| `check-release` on the same source folder after the submission | 28/30: `web-ext sign` leaves its marker `.amo-upload-uuid` in the folder, which two file checks refuse. The signed XPI does not contain it |
| Local signed XPI | `verify-signed` 6/6: every source file unchanged, only AMO signature files added, ID `{f587432b-b553-483e-b08d-4feac6378113}`, version 1.3.0, no `update_url`. Firefox accepts the signature (A-1: `signedState` 2) |
| AMO file 5485405, downloaded | same SHA-256 as the local signed XPI; AMO's "latest" download too |
| Public AMO API | listed, status public; Firefox 140.0+ and Firefox for Android 142.0+; file hash `sha256:bf1ddd05…98e0`; license MIT; release notes in eight languages |
| AMO listing | summary, description, nine images in order and their captions equal the approved texts in eight languages; reviewer notes equal `amo-metadata-1.3.0.json`; privacy policy public in English and German (the other six languages have none) |
| AMO update service (`versioncheck.addons.mozilla.org`, asked for 1.2.2) | offers 1.3.0 to desktop Firefox and to Firefox for Android, file 5485405, `update_hash` `sha256:bf1ddd05…98e0` |
| GitHub release, all three assets downloaded | `sha256sum -c SHA256SUMS.txt` OK; the tag points to `2d76c58` |
| Chrome and Edge drafts, reloaded before the submission | version 1.3.0; eight descriptions equal [STORE-DESCRIPTIONS-1.3.md](../../store/STORE-DESCRIPTIONS-1.3.md) (Chrome) and [EDGE-DESCRIPTIONS-1.3.md](../../store/EDGE-DESCRIPTIONS-1.3.md) (Edge); five screenshots in Chrome, six per language in Edge; notes for the reviewers: [Chrome](../../store/REVIEWER-NOTE-1.3-chrome.txt), [Edge](../../store/REVIEWER-NOTE-1.3.txt) |
| Public Edge listing, 2026-12-28 17:51 UTC | version 1.3.0; descriptions equal the submitted texts in eight languages; all 48 screenshots (six per language, German images for German, English ones for the others) byte-identical to the submitted files and in order |
| Public Edge package (CRX 1.3.0, 397,519 bytes, SHA-256 `3dac30a4af3d751d8e537f91190da057d1dee1c65d3d9ebda252dd4117516628`), downloaded | all 68 files of the release ZIP present; 67 byte-identical, `manifest.json` differs only in the `update_url` added by the store; one extra file, the store signature `_metadata/verified_contents.json` |
| Public Chrome listing, 2026-12-29 11:40 UTC | version 1.3.0; descriptions equal the submitted texts in eight languages; five screenshots per language, pixel-identical to the submitted files and in order (German images for German, English ones for the others) |
| Public Chrome package (CRX 1.3.0, 395,973 bytes, SHA-256 `e823809a13f6ec86ae7b5bcbae4b45c647ad734de78ca02a93f14f2629caab50`, equal to the hash given by the update service), downloaded | all 68 files of the release ZIP present; 67 byte-identical, `manifest.json` differs only in the `update_url` added by the store; one extra file, the store signature `_metadata/verified_contents.json` |

## Installed check and the real listed update (agent, 2026-12-28 15:17 UTC)

Firefox 162.0.2 release on Windows, headless, throwaway profiles, synthetic data only. Script:
[scripts/listed-update.mjs](scripts/listed-update.mjs) (the 1.2.2 script plus B-6). Result file:
[release-1.3.0-installed-and-listed-update.json](release-1.3.0-installed-and-listed-update.json). **10/10 PASS.**

| Check | Result |
|---|---|
| A-1 | PASS: local signed 1.3.0 installed permanently from the file, active, `signedState` 2 |
| A-2 | PASS: synthetic vault; codes equal RFC 6238; locked refuses codes; wrong password refused; right password unlocks |
| B-1 | PASS: listed 1.2.2 installed from its AMO download URL (file 5457091), permanent, `signedState` ≥ 2, hash equals AMO 1.2.2 |
| B-2 | PASS: the AMO update service offers 1.3.0; installed from addons.mozilla.org; `signedState` ≥ 2; installed file hash equals the published 1.3.0 hash |
| B-3 | PASS: extension ID and moz-extension UUID unchanged; still a permanent install |
| B-4 | PASS: vault unchanged; all settings kept, including non-default lock and appearance; idle permission still granted |
| B-5 | PASS: wrong password refused, same password unlocks; accounts and order unchanged; codes equal RFC 6238 |
| B-6 | PASS: the update asks for no permission; permissions, hosts and data types are the same as before |
| C-1 | PASS: after a browser restart, 1.3.0 is still installed and active with the same file and UUID; it starts locked |
| C-2 | PASS: after the restart, vault and all settings unchanged; wrong password refused, right password unlocks; codes equal RFC 6238 |

Earlier runs on the same day, before this one: the first attempts found no update, because the update service did
not offer 1.3.0 to them yet. The next run found it and reported B-6 as FAIL: the check counted Firefox's prompt handler,
which is called for every install. It now uses Firefox's own comparison of old and new permissions, with a control
that must report a difference. The script triggers the update through Firefox's add-on manager, not by clicks in `about:addons`.

## Installed Chrome store update (2026-12-29 11:40 UTC)

Chrome 159.0.8154.113 on Windows, throwaway profile, synthetic data. The owner added 1.2.2 from the Chrome Web Store in a
visible window on 2026-12-28, while the store still served it; vault, update and checks ran headless. Script:
[scripts/store-update.mjs](scripts/store-update.mjs). Result file:
[chrome-1.3.0-installed-store-update.json](chrome-1.3.0-installed-store-update.json). **8/8 PASS.**

| Check | Result |
|---|---|
| U-1 | PASS: 1.2.2 installed from the store, enabled |
| U-2 | PASS: synthetic vault with three accounts, non-default settings; codes equal RFC 6238 |
| U-3 | PASS: Chrome fetched 1.3.0 from the store; extension ID `nlhedlfeagijdbndopfnpgpggeogpoko` unchanged; enabled without a question |
| U-4 | PASS: no change in the permissions Chrome shows. The profile lists `activeTab`, `alarms`, `storage` as granted and no hosts; the permission fields of both manifests are equal |
| U-5 | PASS: 53 of 68 installed files byte-identical to the release package. Chrome rewrites the other 15 on installation: the eight language files have equal content, the six icons look the same (less than one colour step), `manifest.json` differs only in `key` and `update_url` |
| U-6 | PASS: starts locked; vault and settings unchanged; wrong password refused, right password unlocks; accounts and order unchanged; codes equal RFC 6238 |
| U-7 | PASS: after a browser restart, 1.3.0 is still installed and enabled |
| U-8 | PASS: after the restart, the same results as U-6 |

The update was triggered by the "Update" function of `chrome://extensions`, called by the script, not by waiting for Chrome's own schedule.

## Not covered

- **Installed Edge update 1.2.2 to 1.3.0: `not_tested`.** Tried on 2026-12-28: the store no longer serves 1.2.2, and headless Edge
  159 did not install the saved store-signed 1.2.2 package.
- AMO update on the S24: `not_tested`. The device checks used the signed test builds listed in the checklist.
- Shared vault: long background sync on the S24, WebDAV servers other than Nextcloud, and very large vaults: `not_tested`.
- Languages other than German and English: no native review (#158).
