# 1.1-B3 – QR recognition on the Galaxy S24 Ultra: root-cause status and decoder evaluation

**Owner's priority (2026-12-01):** QR recognition is the primary Android release blocker. On the
Galaxy S24 Ultra, images with visibly valid synthetic QR codes repeatedly gave "Im Bild wurde kein
QR-Code gefunden", in two successive signed test builds (`288e340`, then `1.0.0.2` from
`304bb74`). Emulator tests passed.

**Scope of this document:**
- It separates confirmed findings from hypotheses.
- It records the controlled ZXing evaluation: evaluation only, ZXing is not a CTA dependency.
- It gives the decoder recommendation and measurable acceptance criteria.

No production dependency, permission, CSP, signed package or production data was changed.

## 1. Confirmed findings (with evidence)

| # | Finding | Evidence |
|---|---|---|
| C1 | The earlier decoder search missed realistic phone pictures. `288e340` used one pass on the picture reduced to 1600 px. `1.0.0.2` added nine 60 % windows. Phone screenshots with the card at about 35–60 % of the screen width end up at about 3–4 px per module, and two codes in one picture confuse jsQR | Unit regression (a 1080 × 2340 screenshot with the card at half width: the previous pass finds nothing); `test/qr-envelope.mjs`: 29/40 and 28/40 for the previous pass |
| C2 | jsQR is slow, and in `1.0.0.2` it ran on the popup's main thread | Desktop Firefox: test card in 0.79 s (8 search attempts). Node, same pixels: median 2.6 s, worst case 126 s (noise image). PR #55 moved the decode into a worker |
| C3 | Firefox 162 Beta has no general decoding defect | Emulator with 162.0b4: card PNG, photo-like JPEG and phone screenshot decode through the real picker (runs 46733844571, 46745209707) |
| C4 | Cancel and the time limit stop the computation, not only the UI | `decodeInWorker` in desktop Firefox 161 on a worst-case noise image: CPU 1.36 cores while decoding, 0.17 after `cancel()` (idle before: 0.39). Without cancel, `qr-timeout` after 25.6 s, then 0.08 cores |
| C5 | The chooser "Aktion auswählen" (Kamera / Dateien) in the owner's screenshot came from the scan icon of `1.0.0.2` (entry-point routing), not from "Bild auswählen" | Owner's clarification; fixed in PR #55 (P-entry PASS on 160.0.1 and 162.0b4) |

## 2. Not confirmed: why *every* picture failed on the device

C1 explains failures for small or double codes, not for pictures that are clearly readable.
Every picture failing on the device, while the same kind of picture decodes in the emulator and on
the desktop, points to a step **before** the decoder. That step is not yet shown.

| # | Hypothesis | Why plausible | How it is tested |
|---|---|---|---|
| H1 | On the phone's real GPU, the file path delivers wrong pixels: `createImageBitmap(File)` → `OffscreenCanvas.drawImage` → `getImageData`. The pixels could be empty, one colour or garbled. The emulator renders in software (SwiftShader) | The working screen capture draws an `<img>` element, not an ImageBitmap from a file; it decodes on the device | Diagnostic page "QR Pixel Check" in Firefox Beta on the phone: path A (ImageBitmap) against path B (`<img>`) and path C (worker); pixel statistics and transparent share |
| H2 | The picker hands over a different, reduced image (thumbnail or preview) | Pickers on Samsung differ from the emulator | Bitmap dimensions on the phone (diagnostic page, regression run on the originals) |
| H3 | The owner's pictures lie outside jsQR's envelope (small or double codes, moiré) | C1 | `test/browser/qr-regression.mjs` on the original files: if they decode on the desktop with the same code, H1 or H2 holds, not H3 |

**Needed from the owner:**
1. One run of the diagnostic page on the phone, in Firefox Beta, with one or two failing pictures.
2. Optionally, the original files on the PC, outside the repository.

## 3. Controlled ZXing evaluation

**Package:** `@zxing/library` 0.23.0.
- Upstream: `github.com/zxing-js/library`, tag `v0.23.0`, published 2026-04-29.
- Repository not archived; last push 2026-10-17. Licence Apache-2.0.
- Maintainers on npm: 2.

**Supply chain:**
- The tarball was fetched with `npm pack` (no install) and its sha512 matches the registry
  (`6fkkoFwP…2urA==`).
- No lifecycle scripts.
- Runtime dependency `ts-custom-error` 3.3.1 (MIT, no dependencies, checksum checked). It is inlined
  in the UMD bundle.
- Optional dependency `@zxing/text-encoding` (Unlicense OR Apache-2.0); not needed.

**Security and CSP:**
- The UMD bundle has no `eval`, no `new Function`, and no `fetch`, XMLHttpRequest, `importScripts`,
  WebSocket or `sendBeacon`.
- It works under the existing extension CSP without `wasm-unsafe-eval`, offline.
- Its 7 `document` uses sit in browser reader classes that a worker would not call.
- It loads as a module in a worker like jsQR (UMD registers on `globalThis`).

**Size:**
- Bundle: 362 KB minified, 108 KB gzipped (all barcode formats).
- For comparison, jsQR: 257 KB, 58 KB gzipped.
- A QR-only build would need building from source.

**Isolation:**
- Separate worktree, tarball outside the repository, no change to `package.json`.
- The benchmark is `test/eval/qr-decoder-bench.mjs`; it needs `ZXING_UMD` set to the checked
  bundle.

**Benchmark** (113 synthetic scenes, identical pixels for every decoder; decoder time only, on a
desktop CPU in Node):
- 2 × 40 random device-like scenes (seeds 987 and 4242);
- single code A (SHA-1) and single code B (SHA-256), each rotated 0/17/33/90/180/270°;
- low module resolution from 1.5 to 4 px per module;
- two codes, screenshot width 30–100 %;
- 5 negatives without a QR code.

| Strategy | Correct | False hits | Median | Worst case |
|---|---|---|---|---|
| J: jsQR with the search (PR #55) | 111/113 | 0 | 2612 ms | 126107 ms |
| Z1: ZXing, whole picture only | 80/113 | 0 | 61 ms | 157 ms |
| **Z2: ZXing with the same search** | **111/113** | **0** | **63 ms** | **833 ms** |
| F1: jsQR search, then ZXing search | 113/113 | 0 | 2612 ms | 126939 ms |
| F2: ZXing whole, then jsQR search | 112/113 | 0 | 66 ms | 126223 ms |
| F3: ZXing search, then jsQR search | 113/113 | 0 | 63 ms | 126939 ms |

Further results:
- Every found code was parsed correctly: A as SHA-1/6/30, B as SHA-256/8/60. No wrong decode on
  any scene.
- Rotation: all strategies except Z1 find every code at every angle.
- Low module resolution: Z1 misses 1.5 and 2 px per module; Z2 finds all.
- Desktop Firefox (diagnostic page, test card with two codes): ZXing 17–26 ms on the whole
  picture; jsQR 0.79 s after 8 search attempts.
- Memory: not measured per decoder. The benchmark process peaked at 515 MB, mostly from scene
  generation.
- Negatives: the jsQR fallbacks spend 7–127 s on pictures without a code. That is the cost of
  every fallback to jsQR.
- **Not tested:** ZXing in the Firefox for Android extension worker. The emulator would need an
  experimental build, which the evaluation did not authorise. The desktop Firefox page and the
  bundle analysis show no CSP obstacle.

## 4. Recommendation

1. **Settle H1 and H2 first.** Use the diagnostic page on the phone and the regression run on the
   original files. If the device delivers wrong pixels, no decoder fixes it. Then the file path
   must read pixels through an `<img>` element, as the working screen capture does, or through
   another proven path.
2. **Decoder:** ZXing (`@zxing/library` 0.23.0, pinned by hash) as the **only** decoder for picked
   images, in the existing worker, with the same window search (Z2). It finds as many codes as jsQR
   (111/113, no false hit), about 40 times faster at the median, and its worst case is under 1 s
   instead of minutes. **No jsQR fallback:** it gains 2 of 113 scenes and costs up to two minutes
   on every picture without a code. The search stays because whole-picture-only ZXing finds 80/113.
   No further search stages.
3. jsQR stays for the live camera and the screen capture until they are measured the same way.
   Desktop flows are unchanged.

Integration needs the owner's approval: a new vendored dependency, `check-release` pins, a
licence notice, AMO source notes.

## 5. Measurable acceptance criteria for the next device-test build

1. Diagnostic page on the S24 Ultra: path A and the path used by the build deliver unflattened
   pixels (luminance spread > 100, transparent share 0) for the owner's pictures.
2. The owner's original failing pictures (at least two, including one with a single code) decode in
   `qr-regression.mjs` on the desktop, and on the device with the new build.
3. Synthetic benchmark: at least 111/113 correct, 0 false hits, decoder median ≤ 100 ms and worst
   case ≤ 2 s on a desktop CPU.
4. Correct parsing: code A → SHA-1/6/30, code B → SHA-256/8/60 (unit tests and device).
5. Device latency: from picking the file to the visible preview ≤ 3 s for a screenshot, ≤ 5 s for a
   12 MP camera photo.
6. Repeating, cancelling, recovery: P-repeat and R-repeat pass; after cancel the CPU returns to
   idle; the time limit is ≤ 25 s.
7. Unchanged: no new permission, no CSP change, offline, masked preview and explicit confirmation;
   Android emulator gate PASS on 160 and 162 Beta; desktop CI green.

## 6. Real-device result and integration (2026-12-01/02)

**Owner's original JPEG** (S24 Ultra photo of code A): 6,265,216 bytes, EXIF orientation 6, bitmap
3000 × 4000. QR Pixel Check on the device gave:

| Environment | Pixels after downscale to 1200 × 1600 | jsQR (whole + 35 search attempts) | ZXing (whole) |
|---|---|---|---|
| Claude Android WebView (Chromium 157) | min/mean/max 2/132/252, no transparency | not found (6.8–7.0 s) | **found** code A, SHA-1/6/30, 11–27 ms, on all three paths |
| Firefox Beta 162 | 1/132/254, no transparency | not found (10–11 s) | **not found** (22–24 ms) on all three paths |

The same device's PNG test card decodes in Firefox Beta. ZXing finds A and jsQR, with the search,
finds B. Firefox reported a transparent share of 0.121 for that PNG. The owner's copy is
111,880 bytes; the repository card (110,382 bytes) gives 0 on desktop Firefox. Open: is this an
alpha channel in the file, or an incompletely drawn bitmap?

**Confirmed on desktop Firefox 161:** `drawImage` scaling ignores `imageSmoothingQuality` and
`imageSmoothingEnabled`. "low", "high" and "nearest" give identical pixel hashes; JavaScript area
averaging differs.

**Hypothesis, not yet confirmed on the device:** the first divergence between Firefox and Chromium
is the downscale (`drawImage`). Chromium filters it; Firefox samples coarsely, which on a photo of
a screen leaves the code unreadable. Not reproduced locally with a synthetic monitor photo: desktop
Firefox decodes it with `drawImage` as well.

**Correction prepared (`63b3ac0`, experimental):**
- `decodeQrFile` draws the bitmap once at its own size; no canvas scaling.
- Each attempt is cut and area-averaged in JavaScript (`shrinkLuminance`), so every browser gets
  the same pixels.
- QR Pixel Check version 3 runs this pipeline ("neueCtaPipeline") together with file variants:
  - EXIF orientation not applied;
  - lossless PNG;
  - orientation-normalised JPEG;
  - full-resolution windows;
  - pixel hashes and sharpness.
- The owner runs it on the same JPEG in Firefox Beta and in the WebView, to find the first point of
  divergence and to show the correction.

**ZXing integration (owner approval of 2026-12-01; experimental until the JPEG discrepancy is
explained):**
- `src/vendor/zxing/zxing.min.js`, unchanged from the verified tarball and pinned. Licences in
  THIRD-PARTY.md.
- jsQR is removed.
- The search gains one attempt: the whole picture at half resolution. ZXing misses some sharp
  high-version codes (v10–v15) at full size; long labels: 290 of 300 found through the full search.
  This is a residual limitation.
- Unit tests: 298/298. web-ext lint: 0 errors, 0 warnings. Release check: 29/29.

**Firefox for Android extension context:** gate PASS with 41 PASS, 0 FAIL on 160.0.1 (run
46765116251) and 162.0b4 Beta (run 46765144837). Q-image, R-pick-png/jpeg/shot, P-entry, P-repeat,
P-image, S-capture and Q-nolog pass.

**Desktop:** CI 46765116257 success. It covers Firefox release, ESR 140 and ESR latest, Chrome and
Edge, the screen region on all three, and unit tests on three operating systems.

**Not tested:**
- the owner's JPEG in the extension (the next device build needs approval);
- P-photo in the emulator;
- decode latency on the device.
