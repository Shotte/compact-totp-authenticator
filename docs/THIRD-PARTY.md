# Third-party code

CTA ships no runtime dependency from a network source. Third-party code in the package is
vendored under `src/vendor/`, unchanged and pinned byte for byte. `scripts/check-release.mjs`
fails if a vendored file differs from the hashes below or if an unlisted file appears there.

## jsQR 1.4.0 (QR decoding, Android QR import, 1.1-B3 prototype)

| Item | Value |
|---|---|
| Purpose | Offline decoding of a QR code from an image the user picked. Used only on Firefox for Android. The options page loads it on demand when an image is chosen; desktop never loads it |
| Files | `src/vendor/jsqr/jsQR.js` (`dist/jsQR.js` of the npm package, unminified webpack UMD build), `src/vendor/jsqr/LICENSE` |
| License | Apache-2.0 (license text shipped next to the file). CTA itself stays MIT |
| Source | [github.com/cozmo/jsQR](https://github.com/cozmo/jsQR), tag 1.4.0. npm package `jsqr` 1.4.0, published 2021-04-24 |
| Tarball | `https://registry.npmjs.org/jsqr/-/jsqr-1.4.0.tgz`, integrity `sha512-dxLob7q65Xg2DvstYkRpkYtmKm2sPJ9oFhrhmudT1dZvNFFTlroai3AWSpLey/w5vMcLBXRgOJsbXpdN9HzU/A==` (matches the registry) |
| SHA-256 `jsQR.js` | `bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859` |
| SHA-256 `LICENSE` | `c6596eb7be8581c18be736c846fb9173b69eccf6ef94c5135893ec56bd92ba08` |
| Dependencies | none |

**Audit (2026-11-30):**
- No network access (`fetch`, `XMLHttpRequest`, `WebSocket`, `importScripts`), no `eval` or
  `new Function`, no DOM, `window`, `navigator` or `console` use. The only URL is a Wikipedia
  link in a comment.
- It takes RGBA pixels and returns the decoded text.
- The package has been unmaintained since 2021. The input is limited before it reaches the
  decoder (file size at most 10 MB, at most 50 megapixels, downscaled to 1600 px on the long
  edge; `src/lib/qr.js`).
- Malformed, noisy and truncated input is covered by the unit tests
  (`test/otpauth-qr.test.mjs`).

**Updating:**
1. Download the new tarball from the npm registry and compare its integrity with the registry
   metadata.
2. Repeat the audit above.
3. Replace the files and update the hashes here, in `scripts/check-release.mjs` and in
   `test/otpauth-qr.test.mjs`.

## Development only (not shipped)

| Package | Version | Use |
|---|---|---|
| `web-ext` | 10.8.0 | lint, build, Android RDP reference |
| `qrcode-generator` | 2.0.4 (MIT) | synthetic QR codes for the unit and emulator tests |
