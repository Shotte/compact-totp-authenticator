# Browser compatibility and regression matrix, 1.1 (status 2026-12-04)

Evidence only: "PASS" names a run or an owner report. Anything without evidence is `not_tested`.
The release gates are in `docs/PLAN-1.1-RELEASE.md` §5.

| Browser | Minimum | Automated evidence | Manual / device evidence | 1.1 status |
|---|---|---|---|---|
| Firefox desktop release (Linux, Windows, macOS) | 140 | Browser suite on every PR. Latest: integration PR #58, and #54 run 46521594900 | 1.0.0 owner acceptance; 1.1 RC acceptance `not_tested` | Supported (1.0); 1.1 RC pending |
| Firefox ESR 140 and current ESR (Linux) | 140 | Browser suite on every PR | — | Supported |
| Firefox for Android release 160 | 142 | Android emulator gate (Android 14); runs listed in `docs/evidence/1.1-b3/ANDROID-ACCEPTANCE-SUMMARY.md` | — | Candidate; emulator only |
| Firefox for Android Beta 162 | 142 | Android emulator gate (manual dispatch) | S24 Ultra, signed test build 1.0.0.5: all reported steps PASS; G-21 and G-13 `not_tested` | Candidate; RC device acceptance pending |
| Chrome (Windows) | 148 | Chromium session-key checks plus functional suite (#54 CI) | B1 owner acceptance 8/8; screen-region manual check `not_tested` | Candidate |
| Edge (Windows) | 148 | Same as Chrome, required check | B2 VM runs (11/11 + 43 PASS, twice) | Candidate |
| Brave, Opera, Vivaldi | 148 (Chromium) | — | Standalone smoke (`docs/evidence/1.1-b2/SMOKE-BRAVE-VIVALDI-OPERA.md`, `VIVALDI-VM.md`) | Compatible where tested; not officially supported (owner decision 2026-12-04: smoke plus automated checks suffice unless an incompatibility appears) |
| Chrome for Android, Safari | — | — | — | Not supported (no extension support, or out of scope) |

## Regression areas per platform

| Area | Firefox desktop | Firefox Android | Chrome / Edge |
|---|---|---|---|
| Vault, unlock, lock, auto-lock | Browser suite | Emulator gate (smoke, KDF probe) | Session-key checks |
| Update from 1.0.0 (same ID, vault kept) | `test/browser/update-test.mjs` (required) | Covered by the same Firefox package; RC check pending | — (new install) |
| Export, import, restore | Browser suite | Emulator: partial | Functional suite |
| QR import (image, paste, screen) | QR-screen job | Emulator gate (Q-*, R-*, S-*) | QR-screen job |
| Duplicate refusal | Unit plus browser | Emulator S-duplicate, device G-6i | Unit |
| Language selection (R1.9) | Unit (`test/i18n.test.mjs`), browser check L-1 | `not_tested` on a device | Unit, Chromium suite check L-1 (French, real popup) |
| Locales (8) | Static completeness, `scripts/check-locale.mjs`, layout check `test/browser/locale-layout.mjs` (no finding beyond German) | Layout emulated in desktop Firefox; device check `not_tested` | Same static checks |
