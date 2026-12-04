# 1.1-B3 – Adaptive QR image enhancement: evaluation (research only)

Status: evaluated, **not integrated**. Owner request of 2026-12-02: research and experimental
evaluation only; integration into the release candidate only after measured benefit and the
owner's decision. The production pipeline on PR #55 is unchanged by this document.

Synthetic data only. The two owner photos were read only as local luminance dumps (outside the
repository); no images, links or secrets are logged or committed. Scripts:
`C:\Workspace\_cta-zxing-eval\bench-b3\` (outside the repository; `bench3.mjs`, `union.mjs`,
outputs `bench3-out.txt`).

## 1. What ZXing already does

The production reader is `QRCodeReader` with `HybridBinarizer` and `TRY_HARDER`, on the luminance
from `shrinkLuminance` (area average, `src/lib/qr.js`).

**How `HybridBinarizer` works:**
- It thresholds locally in blocks of 8 × 8 pixels.
- Each block's threshold is the average of a 5 × 5 neighbourhood of blocks, so it is already an
  adaptive local threshold. It handles gradual uneven illumination and normal contrast
  differences.

**Its gap:** a block whose brightness range is **at most 24 levels** (`MIN_DYNAMIC_RANGE`) counts
as uniform, and it gets no real threshold. A whole code with less than about 24 levels between dark
and light modules is therefore lost. This happens in very dark or very flat (low-contrast) photos.
Contrast stretching, gamma or a different local threshold can help there.

**Already covered without enhancement in this set** (section 3):
- blur (12/12);
- small modules (12/12);
- the owner's two photos (2/2, photo B at attempt 3 thanks to the 400 px attempt).

## 2. Method

**First:** the production search, `qrAttempts` with the 400 px attempt (PR #55), 37 attempts, the
first hit wins.

**Then, only if that search misses:** each candidate pass alone, on the whole picture at 1600 px.
A pass is one decode.

| Pass | What it does |
|---|---|
| E1 stretch | Percentile stretch: 1st–99th luminance percentile to 0–255 |
| E2 adaptive | Local mean threshold: window 1/24 of the long edge (≥ 15 px), dark if 2 below the local mean, output black/white |
| E3 gamma | Gamma 0.5 (brightens dark images) |
| E4 sharpen | Mild unsharp mask: 3 × 3, amount 1.0 |
| E5 stretch + gamma | E1 followed by E3 |

**Scenes:**
- 3000 × 4000 photos built on the scene model of `QR-DECODER-EVALUATION.md`, the device test card
  codes A and B, with random size, position, rotation and shear.
- 12 scenes in each of 6 categories: dark, low contrast, hard shadow, blur, glare, small modules.
- The 12 harsh screen-moiré scenes that the search still misses (`QR-DEVICE-FINDINGS-3.md` §3).
- 3 extra negatives without a code: text card in shadow, text card in glare, dark noise.
- The owner's photos A and B.

**Measurements:** success, wrong results and false hits, time, and the whole-process maximum
memory (299 MB for the full run). Times are desktop Node.js; on a phone expect roughly 3–5 times.

## 3. Results

| Category | Search alone | E1 | E2 | E3 | E4 | E5 |
|---|---|---|---|---|---|---|
| Owner photos A, B | 2/2 (181 ms for B) | – | – | – | – | – |
| Dark (underexposed) | 10/12 | +2 | +2 | +2 | +1 | +1 |
| Low contrast | **0/12** | +6 | **+12** | 0 | 0 | +5 |
| Hard shadow | 8/12 | **+3** | +1 | +1 | +1 | +2 |
| Blur | 12/12 | – | – | – | – | – |
| Glare (reflection) | 9/12 | 0 | +1 | 0 | 0 | 0 |
| Small modules | 12/12 | – | – | – | – | – |
| Screen moiré (harsh, unread before) | 0/12 | 0 | +1 | 0 | 0 | 0 |
| Negatives (false hits) | 0 of 3 | 0 | 0 | 0 | 0 | 0 |
| Median time per pass on a miss | – | 43–73 ms | 31–37 ms | 27–34 ms | 51–65 ms | 49–124 ms |

**Pass sequences** (union per missed scene, stopping at the first hit):

| Sequence | Recovered (of 33 missed) | False hits | Extra time on a miss: median / max |
|---|---|---|---|
| E2 | 17 | 0 | 34 / 91 ms |
| **E2 → E1** | **19** | **0** | **71 / 264 ms** |
| E2 → E1 → E3 | 19 | 0 | 72 / 417 ms |
| All five | 19 | 0 | 177 / 835 ms |

Observations:
- **Gamma and sharpening:** they add nothing once E2 and E1 have run. Blur was not a failure cause
  in this set, so sharpening is not justified.
- **Regressions:** none possible on already readable images. The passes run only after the whole
  search has missed, so readable codes keep their time and result, and the fast path is unchanged.

## 4. Recommendation

1. **Keep the production search** (area averaging, ZXing, 37 attempts) unchanged as the primary
   path.
2. **If the owner wants the improvement:** add at most two fallback passes after a complete miss,
   in this order:
   - E2, local mean threshold;
   - E1, percentile stretch.

   Each pass is one decode of the whole picture at 1600 px. The search stops at the first hit.
   They would live inside the existing worker, with the same time limit, cancellation and cleanup:
   the buffers are overwritten after use like every attempt.
3. **Do not add** gamma, sharpening or more passes; they showed no measurable benefit.

**Cost of the recommendation:**
- **Time:** nothing for readable codes. Images with no code wait longer before "no QR code found":
  about 70 ms median and 260 ms worst case on the desktop, roughly 0.2–1 s on a phone.
- **Memory:** one extra 1600 × 1200 luminance buffer (1.9 MB). The integral image of E2 should use
  a `Uint32Array` (7.7 MB) instead of the `Float64Array` of the prototype, or running row sums.
- **No changes to:** permissions, CSP, network use or dependencies.

**Before integration** (still open, therefore `not_tested`):
- **Real photos:** the owner's successful retake of code B was not available here. Real dark,
  shadowed and glare photos from the S24 Ultra would show whether the synthetic gains hold.
- **Negative set:** the false-hit evidence is thin (3 new negatives plus the 5 of the earlier
  benchmark). A larger negative set (text, textures, photos without a code) should show 0 false
  hits.
- **Low-contrast scenes:** this set has 10–24 levels between dark and light. It is the
  `MIN_DYNAMIC_RANGE` case by design; how often real photos are that flat is unknown.
- **Phone timing:** the extra time on a miss, measured on the device.
