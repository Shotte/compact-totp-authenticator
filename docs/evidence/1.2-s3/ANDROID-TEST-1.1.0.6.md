# S3 biometric Android test build 1.1.0.6: provenance and verification

Isolated device-test build for the S3 biometric code view (#61, PR #110). Not a release
candidate; never distributed publicly.

| Item | Value |
|---|---|
| Source commit | `ef607858cfd8737aefa015c2558f3c80164cf50e` (branch `feat/s3-biometric-ui`) |
| CI on that commit | run 48650818996: 13/13 jobs green, plus desktop-kdf green |
| Build target | `node scripts/build-targets.mjs android-test` (test ID, name "Compact TOTP Authenticator (Android-Test)", version `1.1.0.6`) |
| Reproducibility | two clean worktrees (`_cta-android-test-ef60785`, `_cta-android-test-ef60785-b`), `npm ci`; identical content fingerprint `537acff61609e889793d0b41a622d6d7084bdcb514a999cfa4458625c994a178` (54 files) |
| `web-ext lint` | 0 errors, 0 warnings, 0 notices |
| Unsigned ZIP SHA-256 | `26a5b2c62dabc4d919580c2903fd1f229f87f86d162b7fdf426b3009aa287997` |
| Signing | AMO unlisted, run by the owner on 2026-12-10 after explicit authorization; `web-ext` exit 0 |
| Signed XPI | `feae06850b60468da691-1.1.0.6.xpi`, 320871 bytes |
| Signed XPI SHA-256 | `47f8caab61357df1fe1becc47a2a811f7d3dd3169d81c0d10f6ec745f8da2038` (matches the owner's value) |

## Verification of the signed XPI (2026-12-11)

Compared against the independent build in `_cta-android-test-ef60785-b` (not the directory that
was uploaded).

| Gate | Result |
|---|---|
| SHA-256 equals the owner-reported hash | PASS |
| All 54 reference files present and byte-identical (manifest compared as parsed JSON) | PASS |
| No extra files besides the AMO signature files in `META-INF/` | PASS |
| Signature files present (`mozilla.rsa`, `mozilla.sf`, `manifest.mf`, `cose.sig`, `cose.manifest`) | PASS |
| `META-INF/manifest.mf` lists every file with a matching SHA-256 digest | PASS |
| `mozilla.sf` digest of `manifest.mf` matches | PASS |
| PKCS#7 signature over `mozilla.sf` valid (`openssl smime -verify -noverify`) | PASS |
| Signer certificate: `CN={51e386f1-3428-4a4a-9485-4ce1605e9c78}`, OU=Production, issued by `signingca1.addons.mozilla.org`, chained to `root-ca-production-amo` | PASS |
| Version `1.1.0.6`, test ID `{51e386f1-3428-4a4a-9485-4ce1605e9c78}`, test name | PASS |
| No `update_url` | PASS |
| Permissions `storage`, `alarms`, `activeTab`; optional `idle`; only optional host permission `https://compact-totp-auth.github.io/*`; no `host_permissions`, no content scripts | PASS |

Limit: the chain was not validated against Firefox's built-in AMO root (`-noverify`); Firefox
checks it at installation, which the device acceptance covers.

## Device acceptance

`docs/acceptance/S3-BIOMETRIE-ABNAHME.md` (German), sections A to H. Result: pending.
