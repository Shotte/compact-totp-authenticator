# Browser compatibility and regression matrix, 1.1 (status 2026-12-09, RC3 and RC4 accepted)

Evidence only: "PASS" names a run or an owner report. Anything without evidence is `not_tested`.
The release gates are in `docs/PLAN-1.1-RELEASE.md` §5 and the 1.1.0 gate matrix in `docs/RELEASE-DECISION-1.1.0.md` §3.
Owner acceptance of RC3 `1.0.92`: `docs/evidence/1.1-rc3/ACCEPTANCE-RC3.md`. RC4 `1.0.93` differs only in 14 messages
(code byte-identical), so the RC3 results below apply to it; its retest is in `docs/evidence/1.1-rc4/RC4.md` §9.

| Browser | Minimum | Automated evidence | Manual / device evidence | 1.1 status |
|---|---|---|---|---|
| Firefox desktop release (Linux, Windows, macOS) | 140 | Browser suite on every PR. Latest: integration PR #58, and #54 run 46521594900 | RC3 owner acceptance (Windows): B 8/8, C-5, E-1…E-4 signed upgrade PASS | Supported |
| Firefox ESR 140 and current ESR (Linux) | 140 | Browser suite on every PR | — | Supported |
| Firefox for Android release 160 | 142 | Android emulator gate (Android 14); runs listed in `docs/evidence/1.1-b3/ANDROID-ACCEPTANCE-SUMMARY.md` | — (device: see the Beta row) | Supported; emulator gate PASS on the RC3 source (run 48071876207) |
| Firefox for Android Beta 162 | 142 | Android emulator gate (manual dispatch) | S24 Ultra, signed RC3 1.0.92: A2 7/7, camera, D 4/4 PASS (owner's test app; one device) | Supported (device acceptance on one device) |
| Chrome (Windows) | 148 | Chromium session-key checks plus functional suite (#54 CI) | RC3 owner acceptance: B 8/8, C-1…C-4, C-6, C-7 PASS | Supported (Windows; macOS/Linux `not_tested`) |
| Edge (Windows) | 148 | Same as Chrome, required check | B2 VM runs; RC3 owner acceptance B 8/8, C-6, C-7 PASS | Supported (Windows; macOS/Linux `not_tested`) |
| Brave, Opera, Vivaldi | 148 (Chromium) | — | Standalone smoke (`docs/evidence/1.1-b2/SMOKE-BRAVE-VIVALDI-OPERA.md`, `VIVALDI-VM.md`) | Compatible where tested; not officially supported (owner decision 2026-12-04: smoke plus automated checks suffice unless an incompatibility appears) |
| Chrome for Android, Safari | — | — | — | Not supported (no extension support, or out of scope) |

## Regression areas per platform

| Area | Firefox desktop | Firefox Android | Chrome / Edge |
|---|---|---|---|
| Vault, unlock, lock, auto-lock | Browser suite | Emulator gate (smoke, KDF probe) | Session-key checks |
| Update from 1.0.0 (same ID, vault kept) | `test/browser/update-test.mjs` (required) | Covered by the same Firefox package; AMO 1.0.0 was desktop-only, so 1.1.0 is a first install on Android | — (new install) |
| Export, import, restore | Browser suite | Emulator: partial | Functional suite |
| QR import (image, paste, screen) | QR-screen job | Emulator gate (Q-*, R-*, S-*) | QR-screen job |
| Duplicate refusal | Unit plus browser | Emulator S-duplicate, device G-6i | Unit |
| Language selection (R1.9) | Unit (`test/i18n.test.mjs`), browser check L-1 | S24 Ultra: D-1…D-4 PASS (pt-BR, it, automatic) | Unit, Chromium suite check L-1 (French, real popup) |
| Locales (8) | Static completeness, `scripts/check-locale.mjs`, layout check `test/browser/locale-layout.mjs` (no finding beyond German) | Layout emulated in desktop Firefox; device: pt-BR and it at maximum font size PASS (D) | Same static checks |
