# 1.1 integration: tested merge strategy (WP-3, 2026-12-04)

Validation branch `dev/1.1-integration` (draft PR #58, **not for merge**) shows that #54
(Chromium) and #55 (Android) combine without losing changes. The real integration order stays
with the owner (`docs/PLAN-1.1-RELEASE.md` §3).

## Starting points

| Branch | Commit | Contains |
|---|---|---|
| `main` | `48c4944` | 1.0.0 line, #53 (Chromium platform layer), #57 (CI concurrency) |
| `dev/1.1-b2-chromium-integration` (#54) | `21c8abc` | B2 plus `main` merged in (WP-2; clean, only `ci.yml` and `DEVELOPMENT.md` from #57) |
| `dev/1.1-b3-android` (#55) | `f8b134c` | B3 plus WP-1 harness stabilization |
| `dev/1.1-integration` (#58) | `b178ed1` | #55 with #54 merged in, so `main` and #57 too (`git merge-base --is-ancestor 48c4944` holds) |

## The seven overlapping files

| File | Outcome | Kept from #54 | Kept from #55 |
|---|---|---|---|
| `.github/workflows/ci.yml` | auto-merged | `check:chromium` step; Chromium session-key checks **and** functional suite; Edge required; 45 min timeout | `qr-screen` job (Firefox, Chrome, Edge); browser matrix; #57 concurrency |
| `docs/ROADMAP.md` | auto-merged | per-requirement status table | R1.1 and R1.6 sub-items, R5 and R2.9/2.10 rows |
| `package.json` | auto-merged | Chromium scripts | Android and QR scripts and devDependencies |
| `scripts/build-targets.mjs` | auto-merged | reproducible Chromium ZIP, PNG icons | `android` and `android-test` targets |
| `scripts/check-release.mjs` | **conflict, union** | per-target file types (`png` for Chromium, `svg` for Firefox) | pinned ZXing vendor files, now for **both** targets |
| `test/build-targets.test.mjs` | **conflict, union** | Chromium audit mutations; reproducible ZIP | android-test target (own ID, version, no extra permission) |
| `test/static.test.mjs` | auto-merged | Chromium static rules | QR and Android static rules |

No test or check was removed. The only behaviour change in the resolution: the vendor pin now
applies to the Chromium package as well. Before, B2 had no vendor files and B3 checked Firefox only.

## Evidence

**Local, on `b178ed1`:**
- `npm test`: 323/323;
- `check-release src`: 29/29;
- Chromium package audit: 32/32;
- `build-targets all` builds `firefox`, `chromium`, `android` and `android-test`.

**CI on #58 (`b178ed1`):** 15/15 checks PASS (CI run 47230136027: Firefox desktop matrix, Chrome, Edge, QR-screen, unit; Android run 47230136057: 50 PASS, 0 FAIL/ERROR, gate PASS on 160.0.1, plus desktop KDF).

## Exact order for the real integration (owner actions)

1. **Review and merge #54 into `main`.** CI is green on `21c8abc` (run 47229866722: 10/10).
2. **Merge `main` into `dev/1.1-b3-android`.**
   - Resolve the two conflicts exactly as in `b178ed1`: `git checkout b178ed1 -- scripts/check-release.mjs test/build-targets.test.mjs`.
   - Then check that the other five files match `b178ed1`.
   - The merge commit `b178ed1` can be the template, because its parents are the same commits
     #54 and #55 point to.
3. **Full CI on #55:** desktop matrix, Chromium, QR-screen, KDF, Android gate on 160, plus a
   dispatch on 162.
4. **Owner review of #55**, then the merge.
5. **The 1.1-C work (#59: language selection, translations, docs)** then targets `main`. It is
   currently stacked on `dev/1.1-integration`; after steps 1–4 it rebases cleanly or merges
   `main`.

**Regression gates for each step:** the required checks of `docs/CI-GATES.md`, plus the Android gate
PASS on 160.0.1 and 162.
