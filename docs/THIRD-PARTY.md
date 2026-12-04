# Third-party code

CTA ships no runtime dependency from a network source. Third-party code in the package is
vendored under `src/vendor/`, unchanged and pinned byte for byte. `scripts/check-release.mjs`
fails if a vendored file differs from the hashes below or if an unlisted file appears there.

## ZXing for JavaScript, `@zxing/library` 0.23.0 (QR decoding, 1.1)

| Item | Value |
|---|---|
| Purpose | Offline decoding of QR codes: picked images and camera photos (in a module worker), the screen region and live camera frames. Loaded on demand |
| Files | `src/vendor/zxing/zxing.min.js` (`umd/index.min.js` of the npm package, unchanged), `src/vendor/zxing/LICENSE` (Apache-2.0), `src/vendor/zxing/LICENSE-ts-custom-error` (MIT, inlined helper) |
| License | Apache-2.0; the inlined `ts-custom-error` 3.3.1 is MIT. CTA itself stays MIT |
| Source | [github.com/zxing-js/library](https://github.com/zxing-js/library), tag `v0.23.0` (2026-04-29). npm package `@zxing/library` 0.23.0 |
| Tarball | `https://registry.npmjs.org/@zxing/library/-/library-0.23.0.tgz`, integrity `sha512-6fkkoFwP8CHxl6ugnPsj74PLJgX2iRv5zczGAyt5OBzQgxFhuhF0NCEc4t4OvSr8xAv2MRLlI0Iu9ZGDZQ2urA==` (matches the registry; fetched with `npm pack`, never installed) |
| SHA-256 `zxing.min.js` | `3ede94153fb0c5b67a12d7adff6decd827c2b22714fdc6faecf27a8f20937ea6` |
| SHA-256 `LICENSE` | `849b3ff4527ff587eecc78736b5685bbba7a44b071f3b944da914e832292f6c0` |
| SHA-256 `LICENSE-ts-custom-error` | `659b010fe62ce794cf25e1e36c2d739db17ea10a159f9a46ba2293e1f26d31c7` |
| Dependencies | `ts-custom-error` 3.3.1 (inlined in the bundle; tarball integrity `sha512-5OX1tzOj…OVW1A==` matches the registry). The optional `@zxing/text-encoding` is not used |

**Audit (2026-12-01, owner approval of the integration the same day):**
- No lifecycle scripts in the package.
- No `eval` or `new Function`.
- No network access: no `fetch`, XMLHttpRequest, WebSocket, `importScripts` or `sendBeacon`.
- Works under the extension CSP without `wasm-unsafe-eval` (pure JavaScript).
- The only URL is the SVG namespace.
- DOM use (`document`) and `console.warn`/`console.error` occur only in classes CTA does not use:
  browser video reader, MultiFormatReader, RSS reader, SVG and encoder classes.
- CTA uses `QRCodeReader` with `HybridBinarizer` on luminance it computes itself. Decode failures
  are thrown, caught and become "no code".
- The release check exempts this file from "no console" only. It stays hash-pinned, and every other
  content check applies.
- Inputs are limited before decoding: file size at most 10 MB, at most 50 megapixels, at most
  1600 px per attempt (`src/lib/qr.js`).
- Size: 362 KB minified (108 KB gzipped). It replaces jsQR (257 KB).
- Evaluation and benchmark: `docs/evidence/1.1-b3/QR-DECODER-EVALUATION.md`.

## jsQR 1.4.0 (removed 2026-12-01)

jsQR was the decoder of the 1.1-B3 prototype until 2026-12-01. It was replaced by ZXing, after it
failed on a real-device JPEG and was about 40 times slower. The audit below is kept for reference;
the files are no longer shipped.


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
