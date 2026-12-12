# S3 biometric Android test build 1.1.0.7: provenance and verification

This is an isolated device-test build for the S3 biometric code view (#61, PR #110). It contains
fixes for UX-S3-01 (the permission note, and removing the permission after a failed enrolment),
UX-S3-02 (biometric-first unlock on Android) and D-10a (lock settings disabled outside a password
session). It is not a release candidate and is never
distributed publicly.

| Item | Value |
|---|---|
| Source commit | `1c4fb042c3d2aa152563b27b62f43978e1133e79` (branch `feat/s3-biometric-ui`), which supersedes the first candidate `fb61033` (never signed); predecessor 1.1.0.6 = `ef60785` |
| Build target | `node scripts/build-targets.mjs android-test`: test ID `{51e386f1-3428-4a4a-9485-4ce1605e9c78}`, name "Compact TOTP Authenticator (Android-Test)", version `1.1.0.7` |
| Reproducibility | Two clean worktrees (`_cta-android-test-1c4fb04`, `_cta-android-test-1c4fb04-b`), each with `npm ci`. Identical content fingerprint `a6ef213f03904eb31a88dbb45a582661637c76837390a6088f1458e9fc158cf6` (SHA-256 of the sorted per-file SHA-256 list, 54 files) |
| `web-ext lint` | 0 errors, 0 warnings, 0 notices |
| Unsigned ZIP SHA-256 | `5406a27b89ae5209887bf75d0a05653b4b6b138a8823affa264392b3f325fef0` (`dist/android-test/cta-android-test-unsigned.zip`) |
| Manifest | Version `1.1.0.7`, test ID, no `update_url`. Permissions `storage`, `alarms`, `activeTab`; optional `idle`; the only optional host permission is `https://compact-totp-auth.github.io/*`. No `host_permissions`, no content scripts |
| Changes since 1.1.0.6 (same 54-file set) | `_locales/*/messages.json` (2 new keys), `lib/biometric.js`, `manifest.json` (version), `options/options.html`, `options/options.js`, `popup/popup.js`, `unlock/unlock.{css,html,js}` |
| Tests | `npm test` 392/392, lint 0/0/0 (local); CI run 48975665048 on `1c4fb04`: 13/13 jobs green |
| Signing | AMO unlisted. The owner ran it on 2026-12-12 after explicit authorization; `web-ext` exit 0 |
| Signed XPI | `dist/android-test-signed/feae06850b60468da691-1.1.0.7.xpi` in `_cta-android-test-1c4fb04`, 324162 bytes |
| Signed XPI SHA-256 | `119545a9f62c3d2f110ff821b72d0510ae1108215e4064f03dba1e45093bf6e8` (matches the owner's value) |

## Verification of the signed XPI (2026-12-12)

Compared against the independent build in `_cta-android-test-1c4fb04-b`, not the directory that
was uploaded.

| Gate | Result |
|---|---|
| SHA-256 equals the owner-reported hash | PASS |
| All 54 reference files present and byte-identical (manifest compared as parsed JSON) | PASS |
| No extra files besides the AMO signature files in `META-INF/` | PASS |
| Signature files present (`mozilla.rsa`, `mozilla.sf`, `manifest.mf`, `cose.sig`, `cose.manifest`) | PASS |
| `META-INF/manifest.mf` lists every file with a matching SHA-256 digest | PASS |
| `mozilla.sf` digest of `manifest.mf` matches (`Xn3mI5A2…l2D4=`) | PASS |
| PKCS#7 signature over `mozilla.sf` valid (`openssl smime -verify -noverify`) | PASS |
| Signer certificate: `CN={51e386f1-3428-4a4a-9485-4ce1605e9c78}`, OU=Production, issued by `signingca1.addons.mozilla.org`, chained to `root-ca-production-amo` | PASS |
| Version `1.1.0.7`, test ID, test name | PASS |
| No `update_url` | PASS |
| Permissions `storage`, `alarms`, `activeTab`; optional `idle`; the only optional host permission is `https://compact-totp-auth.github.io/*`; no `host_permissions`, no content scripts | PASS |

**Limit:** the chain was not validated against Firefox's built-in AMO root (`-noverify`). Firefox
checks it at installation, and the device acceptance covers that step.

**Result:** the signed XPI is the validated candidate plus Mozilla's signature files. It is
approved for installation on the test device.
