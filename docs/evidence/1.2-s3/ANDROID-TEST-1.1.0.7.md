# S3 biometric Android test build 1.1.0.7: candidate (unsigned)

This is an isolated device-test build for the S3 biometric code view (#61, PR #110). It contains
fixes for UX-S3-01 (the permission note, and removing the permission after a failed enrolment),
UX-S3-02 (biometric-first unlock on Android) and D-10a (lock settings disabled outside a password
session). It is not a release candidate and is never
distributed publicly. **Signing is not authorized yet.**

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
| Signing | Pending separate owner authorization |
