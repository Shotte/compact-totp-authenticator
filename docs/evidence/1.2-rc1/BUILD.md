# CTA 1.2.0 RC1 (1.1.90): reproducible unsigned build

Owner approvals (2026-12-15): option A for `scanCloseCapture` (PR #129), version `1.1.90` for
RC1, two independent clean unsigned builds. **Nothing here is signed, tagged or published.**

## Source

| Item | Value |
|---|---|
| Source commit | `main` `4ca1fd73eafc05eb2c3f7c3145839751f8977420` (merge of PR #129) |
| `src/` tree | `ae6e65b833f41cdad54f575c518f54b2e047e25a` |
| Main CI | run 49636780217, 13/13 required jobs green |
| `src/manifest.json` version | `1.1.0` (unchanged; the release PR sets `1.2.0`, as for 1.1) |

## Procedure (run twice, independently)

Two separate detached worktrees at the same commit, `C:\Workspace\_cta-1.2-rc1-a` and
`C:\Workspace\_cta-1.2-rc1-b`, each with a fresh `npm ci --ignore-scripts`:

```
node scripts/release-source.mjs --version 1.1.90 --no-update-url --channel unlisted
node scripts/build-targets.mjs all --zip
```

`firefox-1.1.90.zip` is the `zipDir()` archive of `dist/signing/1.1.90/source` (reference only;
AMO signs the source directory). `git status --porcelain` was empty in both trees after the build.

## Result: both builds identical

`diff -r` of the two `dist/` trees: identical, except the timestamp `preparedAt` in
`release-source.json`.

| Package (path relative to the worktree) | Use | Files | Version | SHA-256 |
|---|---|---|---|---|
| `dist/signing/1.1.90/source/` | Firefox desktop + Android, AMO **unlisted** signing source (after approval) | 56 | 1.1.90 | file list [`firefox-1.1.90-source.SHA256SUMS`](firefox-1.1.90-source.SHA256SUMS), the list itself `88ab990f4f7d1a85cba68afc6bc8889d0be5576235b8c26193c7baa610e713d8` |
| `dist/signing/1.1.90/firefox-1.1.90.zip` (1,074,855 bytes) | reference archive of that source | 56 | 1.1.90 | `868e450ccd16d21d7d966091828284f2b259a41744430e0f50f81e22797f5680` |
| `dist/targets/chromium.zip` (1,085,766 bytes) | Chrome / Edge, load unpacked for the RC test | 60 | 1.1.0 | `0f6d9affc82ed439e3d329b6a1b973339eaf98126e6aedda48be138c7e3bdd26`, list [`chromium.SHA256SUMS`](chromium.SHA256SUMS) |
| `dist/targets/android-test.zip` (1,074,908 bytes) | isolated Android test ID | 56 | 1.1.0.7 | `7277a7c358d14b20ec4692f246ed2ef1eea657048b8931e161a94722a63bfeba`, list [`android-test.SHA256SUMS`](android-test.SHA256SUMS) |

Reference only, not for distribution: `dist/targets/firefox.zip` (version 1.1.0)
`ee9249f9d24cd65e67eebb3526a355bbc1c84bc73d9eb530d8ebb9a2a46d2c1d`, `dist/targets/android.zip`
`d14e2d9e44d2592532177873629b4a8a291a3baa777010f823cccd421479a4d4`.

## Checks

| Check | Result |
|---|---|
| `web-ext lint --self-hosted` (signing source) | 0 errors, 0 warnings, 0 notices |
| `check-release` signing source | 30/30 |
| `check-release --target chromium` | 33/33 |
| `sha256sum -c` against the source SHA256SUMS | 56/56 |
| `compare-release` `dist/targets/firefox` → signing source | EQUIVALENT: 56 files identical, manifest only 1.1.0 → 1.1.90 |
| android-test vs. signing source | same 56 file names; every file except `manifest.json` byte-identical |
| Provenance (`release-source.json`) | commit `4ca1fd7`, tree `ae6e65b`, channel unlisted, `srcHasUncommittedChanges: false` |

Manifests:

| Package | ID | Permissions | Optional | Optional host | `update_url` |
|---|---|---|---|---|---|
| Firefox source 1.1.90 | `{f587432b-b553-483e-b08d-4feac6378113}` (production) | storage, alarms, activeTab | idle | `https://compact-totp-auth.github.io/*` | none |
| Chromium 1.1.0 | (store ID) | storage, alarms, activeTab | idle | none (biometrics off on Chromium) | none |
| Android test 1.1.0.7 | `{51e386f1-3428-4a4a-9485-4ce1605e9c78}` (test) | storage, alarms, activeTab | idle | `https://compact-totp-auth.github.io/*` | none |

No new permission compared with the approved 1.2 biometric design. `check-release` on the
android-test package reports the three intended deviations (four-part version, test ID, test
name) and nothing else.

## Open points before signing

1. **Android test version collision:** `ANDROID_TEST_BUILD` is still 7, so the package above says
   `1.1.0.7`. AMO already holds a signed `1.1.0.7` for the test ID (source `1c4fb04`) and accepts a
   version only once. **Superseded by `1.1.0.8` below (PR #132); do not sign the `1.1.0.7` package.**
2. **Chromium version:** as for the 1.1 RCs, the Chromium package carries the `src/` version
   (`1.1.0`, the same number as the published store version). It is for unpacked local testing only.
3. Signing, tagging, publication and store submission each need separate owner approval.

## Android test package 1.1.0.8 (PR #132)

Owner approval 2026-12-15: `ANDROID_TEST_BUILD` 7 → 8, two unsigned builds from the PR head.

| Item | Value |
|---|---|
| Source | PR #132 head `c200909d4e557fe0e789b80819c9c92a04434e00` (= `4ca1fd7` + the build number; `src/` tree unchanged `ae6e65b`) |
| Build | `node scripts/build-targets.mjs android-test --zip`, twice, in `C:\Workspace\_cta-1.2-rc1-atb8-a` and `-b` (fresh `npm ci --ignore-scripts` each, clean trees after the build) |
| Package | `C:\Workspace\_cta-1.2-rc1-atb8-a\dist\targets\android-test.zip`, 1,074,908 bytes |
| ZIP SHA-256 (both builds) | `14b5817a7c23b1ee37f5ce2ec1be4991d98a8a31ad052cfc848be199066f4a2e` |
| File list | [`android-test-1.1.0.8.SHA256SUMS`](android-test-1.1.0.8.SHA256SUMS), 56 files; the list itself `39eb9a405b510ee28b4fb529e8ac1c8d10bedba0e0a11a6b9121734a02910287` in both builds |
| Build a vs. b | `diff -r` of `dist/`: identical |
| vs. RC1 package 1.1.0.7 | same 56 file names; 55 files byte-identical; `manifest.json` differs only in `"version": "1.1.0.7"` → `"1.1.0.8"` |
| Manifest | name "Compact TOTP Authenticator (Android-Test)", ID `{51e386f1-3428-4a4a-9485-4ce1605e9c78}`, permissions storage, alarms, activeTab; optional idle; optional host `https://compact-totp-auth.github.io/*`; no host permissions; `gecko_android` 142.0; no `update_url` |
| `check-release` | 27/30: only the three intended test-build deviations (four-part version, test ID, test name) |

**Merged** (owner approval 2026-12-15): PR #132 → `main` `f838216ea9eb3f6435204137b5bd5d0afd7f04b6`
(parents `4ca1fd7`, `c200909`). The merge tree equals the reviewed head `c200909` (same root
tree; `src/` `ae6e65b`, `scripts/build-targets.mjs` blob `ae48267`), so the package above is the
build of `main` `f838216`. Main CI run 49651273880: 13/13 green.

**Signing source** (after separate approval): `C:\Workspace\_cta-1.2-rc1-atb8-a\dist\targets\android-test`
(56 files, list hash `39eb9a405b510ee28b4fb529e8ac1c8d10bedba0e0a11a6b9121734a02910287`); unsigned
ZIP SHA-256 `14b5817a7c23b1ee37f5ce2ec1be4991d98a8a31ad052cfc848be199066f4a2e`.
