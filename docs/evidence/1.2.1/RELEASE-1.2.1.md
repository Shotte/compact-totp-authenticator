# CTA 1.2.1: release record (2026-12-21)

CTA 1.2.1 is released. Candidate `1.2.0.90` (source `da14bd2`, verification in
[../1.2.1-rc/CANDIDATE.md](../1.2.1-rc/CANDIDATE.md)) shipped with only the version number
changed. Every step below had its own owner approval.

## Published artifacts

| Channel | Identity |
|---|---|
| Source | merge commit `0be4bac75264f3de0a7ee2ee897d92158c87264e` (PR #159); `src/` identical to the candidate except `manifest.json` version |
| **AMO (listed)** | https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/ · version 1.2.1, AMO version ID `6901756`, file `5445771` (created 2026-12-21 20:08 UTC; submitted by the owner in their own terminal with `web-ext sign --channel listed --amo-metadata docs/amo-metadata-1.2.1.json`) |
| Firefox XPI (AMO-signed) | `compact_totp_authenticator-1.2.1.xpi`, 348,584 bytes, SHA-256 `60b203fd0a16673b1247fe6dfcd350a2ebcdd5c32c63a9a9dc0d3f27d1414590` |
| Firefox source package | `dist/signing/1.2.1/source`, 56 files; `SHA256SUMS` SHA-256 `03053ea3d2095e30d567002239faf05bddb6f4059a87a653fb4345dc9665ffa0` |
| Chrome/Edge package | `compact-totp-authenticator-1.2.1-chromium.zip` (`dist/targets/chromium.zip`, built with `node scripts/build-targets.mjs chromium --zip`), 1,101,748 bytes, SHA-256 `d25553fff32326ab16bab0e903496f5ef3e6a5e4eba8370b373dcc85a3e3dfd3`; unsigned, unpacked installation package. Manifest differs from the 1.2.0 ZIP only in `version` |
| **GitHub release** | https://github.com/Shotte/compact-totp-authenticator/releases/tag/v1.2.1 · annotated tag `v1.2.1` (`c989e70`) → commit `0be4bac`; published 2026-12-21 20:21 UTC; assets: the XPI (labelled "Firefox XPI (Mozilla-signed, AMO file 5445771)"), the Chromium ZIP (labelled "Chrome/Edge unpacked installation package (unsigned)") and `SHA256SUMS.txt` |
| **Chrome Web Store** | https://chromewebstore.google.com/detail/nlhedlfeagijdbndopfnpgpggeogpoko · public with **1.2.1**, store page "Updated: December 22, 2026" (checked 2026-12-22, #162). Package: the Chromium ZIP above (SHA-256 `d25553ff…dfd3`) |
| **Edge Add-ons** | https://microsoftedge.microsoft.com/addons/detail/ccpfliopooccdcimghfdpldnnlkibnbj · CRX ID `ccpfliopooccdcimghfdpldnnlkibnbj`; public with **1.2.1**, public product API last update 2026-12-21 20:31 UTC (submitted 2026-12-21, checked 2026-12-22, #161). Package: the same ZIP |

## Artifact verification

| Check | Result |
|---|---|
| Pre-submission (RELEASE-VERIFY part A), clean checkout of `0be4bac` | `npm test` 478/478; `check:release` 30/30; `release:source --channel listed` 56 files, lint 0/0/0, 30/30; `compare-release` against the candidate: Firefox 56 files and Chromium 60 files **EQUIVALENT** except the manifest version; `check-release --target chromium` 33/33; the ZIP reproduces the dry-run SHA-256 |
| Before the submission | `sha256sum -c` of all 56 source files OK; no earlier `signed` folder |
| Local signed XPI | `verify-signed` 6/6: every source file byte-identical, only AMO signature files added, ID `{f587432b-b553-483e-b08d-4feac6378113}`, version 1.2.1, no `update_url` |
| AMO file 5445771, downloaded | byte-identical to the local signed XPI (`cmp`); `verify-signed` 6/6 on the download |
| Public AMO API | listed; compatibility Firefox 140.0+ and Firefox for Android 142.0+; file hash `sha256:60b203fd…4590`; license MIT. Release notes de and en-US: AMO renders the list as HTML; the text of all 6 items per language equals `amo-metadata-1.2.1.json` |
| AMO update service (`versioncheck.addons.mozilla.org`, for version 1.2.0) | offers 1.2.1, `update_link` file 5445771, `update_hash` `sha256:60b203fd…4590` |
| GitHub release assets, downloaded | XPI and ZIP hashes as above; `sha256sum -c SHA256SUMS.txt` OK for both |

## Installed check and the real listed update (agent, 2026-12-21)

Firefox 162.0.2 release, headless, throwaway profiles, synthetic data only. Script:
[scripts/listed-update.mjs](scripts/listed-update.mjs) (copy of `test/browser/listed-update.mjs`
from PR #150 at `f03b05e`, not yet merged). Result file:
[release-1.2.1-installed-and-listed-update.json](release-1.2.1-installed-and-listed-update.json).

| Check | Result |
|---|---|
| A-1 | PASS: local signed 1.2.1 installed permanently from the file, active, `signedState` 2 |
| A-2 | PASS: synthetic vault; codes equal RFC 6238; locked refuses codes; wrong password refused; master password unlocks |
| B-1 | PASS: listed 1.2.0 installed from its AMO download URL (file 5435014), permanent, `signedState` ≥ 2, hash equals AMO 1.2.0 |
| B-2 | PASS: the AMO update service offers 1.2.1; installed from addons.mozilla.org; `signedState` ≥ 2; installed file hash equals the published 1.2.1 hash |
| B-3 | PASS: extension ID and moz-extension UUID unchanged; still a permanent install |
| B-4 | PASS: vault unchanged; lock settings kept (auto-lock 30 min, idle lock on, 3 min); idle permission still granted |
| B-5 | PASS: wrong password refused, same master password unlocks; accounts and order unchanged; codes equal RFC 6238 |

The owner's own update in their everyday profile is not recorded for 1.2.1.

## Not covered

- NVDA with the new show/hide buttons (#152): not tested.
- The historical #86 symptom after an update: not reproduced; cause unknown.
- Languages other than de and en: machine-assisted, no native review (#158).
