# 1.1-B1 evidence: Chromium platform foundation and session key (A+ with fallback A)

Development evidence, 2026-11-29, Windows 11. No release, no signing, no store submission.
Design: [PLATFORMS.md](../../PLATFORMS.md). Synthetic data only, throwaway profiles.

| # | Check | Result | Evidence |
|---|---|---|---|
| **Firefox (1.0 behaviour)** | | | |
| F1 | Unit, static, crypto, portability and release-script tests (`npm test`) | PASS, 268/268 locally | includes new tests: build targets, Chromium store, service on the Chromium store, locale completeness |
| F2 | Lint (`web-ext lint`), `check-release` on `src/` | PASS: 0 errors (1 accepted desktop-only note); 28/28 | – |
| F3 | Firefox package = `src/` byte for byte; shared files identical in both packages | PASS | `test/build-targets.test.mjs` |
| F4 | Firefox browser suite (release, ESR 140, ESR latest; Windows, macOS, Linux) | CI on the draft PR | PR checks |
| F6 | **Update 1.0.0 → 1.1 from the released source:** the old package is built from tag `v1.0.0`, the new one from the current `src/`; real AddonManager update path (unsigned) | **PASS, 10/12**: U-S3 and U-signed are NOT_TESTED by design. Firefox ESR 153.8.0, Windows, local. CI runs the same in the `esr-latest` job | [update-results-from-release.json](update-results-from-release.json) |
| F5 | Extension ID, vault v1, cta-export v1 unchanged | PASS: no change to `lib/`, manifest or formats | diff |
| **Chrome 158.0.8127.38, real toolbar popup** ([chromium-check-chrome-158.0.8127.38.json](chromium-check-chrome-158.0.8127.38.json)) | | | |
| K0 | Unlock in the popup; `storage.session` holds JSON metadata with a key marker only | PASS | |
| P1 | Reopen after 20 s (auto-lock 5 min): unlocked | PASS | |
| P2 | Reopen after 90 s idle: unlocked (keepalive; the worker idle limit is 30 s) | PASS | 5 keepalive ticks |
| P3 | Manual lock in the popup: locked on reopen, keepalive stopped | PASS | `running:false`, no key in memory |
| P4 | Short auto-lock (1 min): locked after 70 s, keepalive stopped at the deadline | PASS | |
| P5 | Longer auto-lock (3 min): unlocked at 150 s, locked 190 s after unlock | PASS | 14 ticks at 150 s |
| P6 | Forced worker termination: locked; stale metadata existed before the restart | PASS | |
| P7 | Stale or forged session metadata after a restart never unlocks (popup and `getCodes`) | PASS | |
| P8 | Unexpected worker shutdown (worker target closed): locked | PASS | |
| P9 | Extension reload: locked, vault kept | PASS in the full run (`runtime.reload`). In some quick runs Chrome blocked the DevTools-loaded extension after the reload (a harness limit, reported as NOT_TESTED then). The reload through `chrome://extensions` is covered by the owner's M-6 (C-1) | |
| P10 | Browser restart (same profile): locked, vault kept | PASS | |
| P11 | After the restart: unlock in the popup works | PASS | |
| K1 | Cost of one keepalive call (`runtime.getPlatformInfo`) | INFO: 0.117 ms (mean of 200). At most 180 calls per hour while unlocked; worker heap about 0.9–1.5 MB | |
| **Owner-reported manual acceptance, Chrome 158.0.8127.38, commit `ba55c62`** ([ABNAHME-CHROME.md](ABNAHME-CHROME.md)) | | | |
| M-1–M-8 | Unlock and lock in the popup, reopen after 20 s and 90 s, auto-lock 1 min, manual lock, reload through `chrome://extensions` (C-1), browser restart, Ctrl+Shift+2 | **PASS, 8/8 (owner report, 2026-11-29)** | not an automated run; no screenshots in the repository |
| **Export exchange** ([export-exchange.json](export-exchange.json)) | | | |
| X0 | Chrome and Firefox write the same format | PASS: `cta-export` v1 | |
| X1 | Chrome export → Firefox: check, preview, replace, codes | PASS | Firefox 161.0 |
| X2 | Firefox export → Chrome: check, preview, replace, codes | PASS | Chrome 158 |
| **Edge 158.0.4370.33, CI `windows-latest`, real toolbar popup, full run** ([chromium-check-edg-158.0.4370.33.json](chromium-check-edg-158.0.4370.33.json)) | | | |
| E-K0–E-P11 | The same 12 checks as Chrome: K0, P1–P11 (reopen after 20 s and 90 s, auto-lock 1 min and 3 min, manual lock, forced and unexpected termination, stale metadata, reload, restart) | **PASS, 12/12** | DevTools pipe transport, CI run 46310561726; keepalive call 0.206 ms |
| E-local | Edge 158.0.4370.45 on the operator's machine | NOT_TESTED by automation | Edge did not answer the DevTools protocol (pipe or port) on this machine; no Edge policy blocks it, and no other Edge process ran. The cause is not determined, and the same transport works on the CI runner. Manual steps for this machine (optional): [ABNAHME-EDGE.md](ABNAHME-EDGE.md) |
| **Not tested** | | | |
| N1 | Brave, Vivaldi, Opera (best effort) | NOT_TESTED | – |
| N2 | macOS and Linux Chrome | NOT_TESTED (local and CI runs are Windows) | – |
| N3 | Chrome Web Store review of the keepalive | NOT_TESTED: policy uncertainty, PLATFORMS.md | – |
| S1 | The Chromium adapter refuses exportable keys and binary values (nothing written, nothing kept); no export/wrap, IndexedDB, Web Storage, `storage.local/sync`, network, offscreen, eval or console in the adapter | PASS (unit and static tests) | `test/chromium-session-store.test.mjs` |
| N4 | Firefox for Android, touch layout, new languages | out of scope for 1.1-B1 | – |

Method notes:
- The Chrome checks drive the real toolbar popup through `action.openPopup()` and read its DOM
  over the DevTools protocol.
- The worker is attached only for a moment to read the keepalive counters and the heap,
  because attaching keeps a worker alive. The lifetime checks never attach.
