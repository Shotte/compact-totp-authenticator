# CTA 1.2.0: release record (2026-12-20)

CTA 1.2.0 is released. Release candidate RC1 (`1.1.90`, source `4ca1fd7`) shipped with only the
version number changed. Every step below had its own owner approval.

## Published artifacts

| Channel | Identity |
|---|---|
| Source | merge commit `27ac8d7fb1d56da464664dde5cf16d59efa06699` (PR #142); `src/` identical to RC1 except `manifest.json` version |
| **AMO (listed)** | https://addons.mozilla.org/firefox/addon/compact-totp-authenticator/ · version 1.2.0, AMO version ID `6890993`, file `5435014` (uploaded 2026-12-19 23:01 UTC, submitted by the owner in their own terminal with `web-ext sign --channel listed --amo-metadata docs/amo-metadata-1.2.0.json`) |
| Firefox XPI (AMO-signed) | `compact_totp_authenticator-1.2.0.xpi`, 344,199 bytes, SHA-256 `c9269ea6adda2d73300da18f0052e8dced5d87731d6be8d070bae06486a80421` |
| Firefox source package | `dist/signing/1.2.0/source`, 56 files; `SHA256SUMS` SHA-256 `78041d01793ce6f42149b00db9770a2f5e626e31760de565069470964c6c6466` |
| Chrome/Edge package | `compact-totp-authenticator-1.2.0-chromium.zip` (`dist/targets/chromium.zip`), 1,085,766 bytes, SHA-256 `aee9bede5fd969fd2608239de4e37702e4b2f831f7fff6817a086f74155a79d4`; unsigned, unpacked installation package |
| **GitHub release** | https://github.com/Shotte/compact-totp-authenticator/releases/tag/v1.2.0 · annotated tag `v1.2.0` (`fee8bdb`) → commit `27ac8d7`; published 2026-12-20 00:23 UTC; assets: the XPI, the Chromium ZIP (labelled "Chrome/Edge unpacked installation package (unsigned)") and `SHA256SUMS.txt` |
| Chrome Web Store | item `nlhedlfeagijdbndopfnpgpggeogpoko`; the 1.2.0 update (#148, submitted 2026-12-20) is public: the store page shows version 1.2.0, "Updated: December 20, 2026" (checked 2026-12-21) |
| Edge Add-ons | https://microsoftedge.microsoft.com/addons/detail/ccpfliopooccdcimghfdpldnnlkibnbj · CRX ID `ccpfliopooccdcimghfdpldnnlkibnbj` (Partner Center Store ID `0RDC9CDXL95`); public with **1.2.0**, checked 2026-12-20 through the public product API (last update 2026-12-20 12:06 UTC) (#98) |

The historical release v1.1.0 was published on GitHub on 2026-12-19 (tag → `b961368`, XPI only,
SHA-256 `b74ab3a4…f778`).

## Artifact verification

| Check | Result |
|---|---|
| Pre-submission (RELEASE-VERIFY part A), clean checkout of `27ac8d7` | `npm test` 476/476; `check:release` 30/30; `compare-release` against RC1: Firefox 56 files and Chromium 60 files **EQUIVALENT** except the manifest version; `check:chromium` 33/33; the ZIP's extracted contents again EQUIVALENT |
| Before the submission | `sha256sum -c` of all 56 source files OK, no extra file; `web-ext` 10.8.0; `test/amo-metadata.test.mjs` PASS |
| Local signed XPI | `verify-signed` 6/6: every source file byte-identical, only `META-INF/mozilla.rsa` and `META-INF/cose.sig` added, ID `{f587432b-b553-483e-b08d-4feac6378113}`, version 1.2.0, no `update_url` |
| AMO file 5435014, downloaded | byte-identical to the local signed XPI (`cmp`); `verify-signed` 6/6 on the download |
| Public AMO API | status public; compatibility Firefox 140.0+ and Firefox for Android 142.0+; release notes de and en-US text-identical to `amo-metadata-1.2.0.json`; file hash `sha256:c9269ea6…0421`; license MIT |
| AMO update service (`versioncheck.addons.mozilla.org`, for version 1.1.0) | offers 1.2.0, `update_link` file 5435014, `update_hash` `sha256:c9269ea6…0421` |
| GitHub release assets, downloaded | XPI and ZIP hashes as above; `sha256sum -c SHA256SUMS.txt` OK for both |

## Installed check and the real listed update (agent, 2026-12-20)

Firefox 162.0.1 release, headless, throwaway profiles, synthetic data only. Script:
[scripts/listed-update-scratch.mjs](scripts/listed-update-scratch.mjs). Result file:
[release-1.2.0-installed-and-listed-update.json](release-1.2.0-installed-and-listed-update.json).

| Check | Result |
|---|---|
| A-1 | PASS: the local signed 1.2.0 installed permanently from the file, active, signedState ≥ 2 |
| A-2 | PASS: codes equal RFC 6238; locked refuses codes; wrong password refused; master password unlocks |
| B-1 | PASS: the listed 1.1.0 installed from its AMO download URL, permanent, signedState ≥ 2, file hash = AMO 1.1.0 |
| B-2 | PASS: the AMO update service offered 1.2.0; installed from `addons.mozilla.org` file 5435014; installed file hash `c9269ea6…0421`; signedState ≥ 2 |
| B-3 | PASS: extension ID and moz-extension UUID unchanged; permanent install |
| B-4 | PASS: vault byte-identical; auto-lock 30 min, idle lock on, 3 min; `idle` permission granted before and after |
| B-5 | PASS: wrong password refused; same master password unlocks; accounts and order unchanged; codes equal RFC 6238 |

Harness notes:
- The WebDriver BiDi remote agent points `extensions.update.url` and
  `extensions.update.background.url` at a dummy server (also on the default branch). The run
  sets Firefox 162's own values, read from `browser/omni.ja` (`defaults/preferences/firefox.js`),
  and refuses to continue unless the update URL is AMO's. The first three attempts failed for
  this reason before the update step; they are harness failures, not product results.
- B-4: the `idle` grant made through `ExtensionPermissions` was not yet visible to the already
  open 1.1.0 options page (`idlePageBefore: false`). Firefox's permission store showed it as
  granted before the update (`idleBefore: true`), and the extension saw it after the update.

**Owner evidence:** the owner updated their regular Firefox profile (current official Firefox
release) from 1.1.0 to 1.2.0 through Firefox's automatic update check, successfully. Profile
contents are not recorded.

## Final RC1 acceptance (carried into 1.2.0)

Earlier results stay in [../1.2-rc1/ACCEPTANCE.md](../1.2-rc1/ACCEPTANCE.md). Added in the last round:

| Area | Check | Result | Evidence |
|---|---|---|---|
| Firefox desktop | B-10 Space, real Windows keys (signed 1.1.90) | PASS | [visible-b10.json](../1.2-rc1/local-runs/visible-b10.json); an identical earlier run started without the agreed "Desktop frei" because of a runner mistake: [visible-b10-unplanned-2026-12-19.json](../1.2-rc1/local-runs/visible-b10-unplanned-2026-12-19.json), not counted |
| Firefox desktop | genuine Windows idle lock (#135) | PASS (owner's logged repeat) | [c135-local.json](../1.2-rc1/local-runs/c135-local.json) |
| Chrome | 2-5: 1-9, 1-11, 1-10 with a real toolbar click | PASS | [visible-chrome-2-5.json](../1.2-rc1/local-runs/visible-chrome-2-5.json) |
| Edge | 2-5: 1-9, 1-11, 1-10; 2-7, 20 rapid popup open/close cycles | PASS; 2-7 0/20 failures (owner, manual run with the synthetic [QR test card](../1.2-rc1/local-runs/edge-manual-qr-testkarte.html)) | owner report, #115. The agent's automated attempts stopped at the input gate without sending input: Edge 159 does not pin the toolbar button from the profile preferences ([visible-edge-2-5-2-7.json](../1.2-rc1/local-runs/visible-edge-2-5-2-7.json)) |
| Galaxy S24 | B-11 (largest font, import table) | PASS (owner) | #17 |
| Galaxy S24 | B-3 (popup with a due reminder) | PASS (owner) | #106 |
| Galaxy S24 | A-B11: wrong fingerprint rejected, device PIN fallback, cancel leaves the vault locked | PASS (owner); provider and Firefox version not recorded; further cases → #145 | #61 |
| Desktop | visual review: popup, Appearance spacing; dark → light with Auto theme and custom colors: preview and popup kept the custom colors | PASS (owner) | #60, #138 |
| F2 part B | link-list export into authenticator.cc 8.0.2 | **1/3 codes, not compatible** (ignores SHA-256 and period 60, cuts the label at the colon) | [f2b-authenticatorcc.json](../1.2-rc1/local-runs/f2b-authenticatorcc.json), #105 |

Scripts that produced these results, exactly as run, in
[../1.2-rc1/local-runs/scripts/](../1.2-rc1/local-runs/scripts/):
- `rc1-b10-space-scratch.mjs`;
- `rc1-real-toolbar-scratch.mjs`: Chrome 2-5 and the Edge attempts, with the input gate;
- `visible-runs-scratch.sh`: the runner;
- `f2b-probe-scratch.mjs`;
- `b11-fixture-scratch.mjs`: generates the synthetic S24 backup.

They import repository modules by relative path from `test/browser` or `test/chromium`, where
they were run. Reusable parts of this tooling are proposed separately in a test-only PR.

## Issues at release

- Closed with evidence: #17, #22, #56, #60, #61, #97, #100, #106.
- Milestones `1.2.0`, `1.1.1`, `1.0.0` and `post-1.0` are closed.
- Open, without a release milestone:
  - #46, #105: evidence maintenance (backlog);
  - #135, #138 and the CI issues: CI reliability.
- Follow-ups: #140/#141, #143, #144, #145, #146.
