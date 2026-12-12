# S3 biometric Android test build 1.1.0.7: candidate (unsigned)

This is an isolated device-test build for the S3 biometric code view (#61, PR #110). It contains
fixes for UX-S3-01 (the permission note, and removing the permission after a failed enrolment)
and UX-S3-02 (biometric-first unlock on Android). It is not a release candidate and is never
distributed publicly. **Signing is not authorized yet.**

| Item | Value |
|---|---|
| Source commit | `fb61033` (branch `feat/s3-biometric-ui`); predecessor 1.1.0.6 = `ef60785` |
| Build target | `node scripts/build-targets.mjs android-test`: test ID `{51e386f1-3428-4a4a-9485-4ce1605e9c78}`, name "Compact TOTP Authenticator (Android-Test)", version `1.1.0.7` |
| Reproducibility | Two clean worktrees (`_cta-android-test-fb61033`, `_cta-android-test-fb61033-b`), each with `npm ci`. Identical content fingerprint `878eb5e44b0d30139a3b83cf07b456f6d0ecd2096b79b4278d26162f24a1a578` (SHA-256 of the sorted per-file SHA-256 list, 54 files) |
| `web-ext lint` | 0 errors, 0 warnings, 0 notices |
| Unsigned ZIP SHA-256 | `d7362c63794b78fdcc18142e354be0447172d25f95c3e49e24d15a3550c4e958` (`dist/android-test/cta-android-test-unsigned.zip`) |
| Manifest | Version `1.1.0.7`, test ID, no `update_url`. Permissions `storage`, `alarms`, `activeTab`; optional `idle`; the only optional host permission is `https://compact-totp-auth.github.io/*`. No `host_permissions`, no content scripts |
| Changes since 1.1.0.6 (same 54-file set) | `_locales/*/messages.json` (2 new keys), `lib/biometric.js`, `manifest.json` (version), `options/options.html`, `options/options.js`, `popup/popup.js`, `unlock/unlock.{css,html,js}` |
| Tests | `npm test` 390/390, lint 0/0/0 (local); CI run 48974322880 on `fb61033`: 13/13 jobs green (the informational Android job was still running) |
| Signing | Pending separate owner authorization |
