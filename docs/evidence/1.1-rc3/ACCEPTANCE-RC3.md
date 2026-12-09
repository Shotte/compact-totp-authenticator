# Manual acceptance report: CTA 1.1.0 RC3 (`1.0.92`)

**Source of evidence:** manual checks performed by the owner and reported to Claude on 2026-12-09.
These are owner-observed results, not CI output. No screenshots, logs or timestamps were provided
or are claimed. The checklist is [RC-1.1.0-ABNAHME.md](../../acceptance/RC-1.1.0-ABNAHME.md).

> **Evidence correction (owner clarification, 2026-12-09): what "PASS" means for the language
> checks C and D.**
> - **Verified by the owner:**
>   - language selection and switching;
>   - localized strings displayed;
>   - complete and readable rendering, with no clipping or overlap;
>   - usable controls;
>   - the functional behaviour tested.
> - **NOT human-verified:**
>   - semantic accuracy of the fr, es, it, pt-BR, nl and pl translations;
>   - naturalness and idiomatic wording;
>   - comprehensibility for native speakers;
>   - adequacy of foreign-language data-loss and security warnings.
>
> The original forms combined both under one PASS. These PASS results are **not** linguistic
> approval. Linguistic quality has only AI-assisted evidence: `docs/evidence/1.1-rc3/l10n-review/`
> and `L10N-QUALITY-GATE.md`.

## Candidate

| Item | Value | Verified 2026-12-09 |
|---|---|---|
| Version | `1.0.92` (RC3), signed unlisted on the production ID, distributed to nobody | `verify-signed` 6/6 (re-run) |
| Source | `origin/main:src` = `0a7c7b21de24263b6890c78a527353636cb20a68` (merge `5eac7af`) | `git rev-parse` on `main` `ca25b66` and in `_cta-rc3` (clean, `5eac7af`) |
| Signed XPI | `compact_totp_authenticator-1.0.92.xpi`, 301,406 bytes, SHA-256 `b92566e0e508fe70a7ec741886812f94668fcef6dc506e0fe4dfca62cd02f2a1` | `sha256sum`, size |
| Source files | 49 files = `SHA256SUMS` (`2fd411d2…de63`) | `sha256sum -c`: 49/49 |
| Chromium package (B, C) | `dist/targets/chromium.zip` = `dist/candidate/1.0.92-chromium.zip`, SHA-256 `0eacf3a2…5c01f` | `sha256sum` |

B and C ran on the unsigned RC3 builds from `C:\Workspace\_cta-rc3`:
- Firefox: a temporary add-on from `src/`;
- Chrome and Edge: the unpacked `dist/targets/chromium`.

E, A2 and D ran on the signed XPI.

## Results

| Section | Platform | Cases | Result |
|---|---|---|---|
| B: desktop QR screen region | Firefox, Google Chrome, Microsoft Edge (Windows, disposable profiles) | B-1…B-8 per browser | **24/24 PASS** |
| C: desktop language | Chrome (C-1…C-4, C-6, C-7); Firefox (C-5); Edge (C-6, C-7) | 9 checks | **9/9 PASS** |
| E: signed Firefox upgrade | Firefox desktop, Windows, separate test profile | E-1…E-4 | **PASS**, one UX observation (E-UX-01) |
| A2: Android layout | Samsung Galaxy S24 Ultra, Firefox for Android test app, maximum display and font size | A2-1…A2-7 | **7/7 PASS**, plus camera check PASS |
| D: Android language | same device, maximum font size | D-1…D-4 | **4/4 PASS** |

### B: QR from a screen region (24/24 PASS)

Firefox B-1…B-8 PASS, Chrome B-1…B-8 PASS, Edge B-1…B-8 PASS. The owner confirmed:
- screen-region selection works;
- the secret is masked in the preview;
- the account is created and its TOTP code generated correctly;
- duplicates are detected and not added;
- Escape cancels without any account change;
- no blanket website permission is requested;
- site-specific highlighting works;
- the optional-website hint is complete and readable.

Observations: Escape returns to the CTA account list in all three browsers (UX-02). Repeated scans
open further settings tabs (UX-01).

### C: language selection (9/9 PASS: visual and functional only, see the correction at the top)

| Case | Browser | Check | Result |
|---|---|---|---|
| C-1 | Chrome | Portuguese (Brazil) | PASS |
| C-2 | Chrome | Portuguese popup and QR method selection | PASS |
| C-3 | Chrome | Italian and Polish | PASS (both) |
| C-4 | Chrome | back to automatic: German | PASS |
| C-5 | Firefox | French settings, popup and QR selection; back to German | PASS |
| C-6 | Chrome | fresh French profile: automatic French | PASS |
| C-7 | Chrome | manual German, back to automatic French | PASS |
| C-6 | Edge | fresh French profile: automatic French | PASS |
| C-7 | Edge | manual German, back to automatic French | PASS |

### E: real signed upgrade, signed 1.0.0 → signed 1.0.92 (PASS)

- **E-1 (baseline):**
  - five synthetic accounts in the custom order C → A → E → B → D;
  - dark theme.
- **E-2 (upgrade):**
  - Firefox showed 1.0.92;
  - one CTA extension installed;
  - the vault persisted;
  - no new permission prompt.
- **E-3 (after the upgrade):**
  - all five accounts, order preserved;
  - codes shown and updating;
  - dark theme kept.
- **E-4 (Firefox restart):**
  - still 1.0.92;
  - unlocked with the original test password;
  - accounts, order, codes and theme intact;
  - all five entries visible in settings after unlocking.

**Observation E-UX-01:** the settings page that opened right after the installation first showed
an empty 2FA account list. After closing it and unlocking from the toolbar, the list was complete.
It stayed correct after the restart. There was no data loss. The cause is not established; see
[RELEASE-DECISION-1.1.0.md](../../RELEASE-DECISION-1.1.0.md) §2.

E-5 (deleting the test profile) is housekeeping and was not reported. The profile is left to the
owner.

### A2: Android layout, S24 Ultra, signed 1.0.92 (7/7 PASS)

| Case | Result |
|---|---|
| A2-1 | Settings heading and lock control correct at maximum font size: PASS |
| A2-2 | All four tabs visible and usable: PASS |
| A2-3 | Edit, delete and ordering controls reachable: PASS |
| A2-4 | Appearance, QR scanner and general settings usable: PASS |
| A2-5 | Fully usable without zoom; pinch-to-zoom works: PASS |
| A2-6 | TOTP popup usable, codes update: PASS |
| A2-7 | Optional-website hint fully visible: PASS |

Camera check: PASS. The camera preference offered only "Default (rear camera)". The camera
opened and recognized a test QR code (A2-KAMERA-01, closed as expected behaviour).

The separate Android-Test 1.0.0.5 had already been uninstalled by the owner. It is not part of any
further cleanup.

### D: Android language, maximum font size (4/4 PASS: visual and functional only)

D-1 Portuguese (Brazil) settings and popup; D-2 Portuguese QR method selection; D-3 Italian
settings, popup and QR method selection; D-4 automatic language back to German. All PASS.

## Scope limits

- **Android:** one device and one browser build: Samsung Galaxy S24 Ultra, the owner's Firefox for
  Android test app. This does not show behaviour on other Android devices, screen sizes, vendors or
  Firefox versions. CI covers the Android emulator with Firefox 160 and 162 Beta.
- **Desktop:** Windows only, with the browser versions installed on 2026-12-09. macOS and Linux
  desktop are covered by CI only (Firefox), not by manual acceptance.
- **Languages:**
  - Manual **visual and functional** checks covered pt-BR, it and pl in Chrome, fr in Firefox,
    Chrome and Edge, and pt-BR and it on Android. es and nl were added in the RC4 retest
    (`docs/evidence/1.1-rc4/RC4.md` §9).
  - None of this is a linguistic review. Native-speaker review: not performed.
- **Edge:** only C-6 and C-7 for language, plus B.

## Not tested

- E-5 (housekeeping, not a functional check).
- C-1…C-5 in Edge (not part of the checklist).
- Android live camera versus "take a photo": the report says the camera opened. The checklist did
  not record which of the two paths was used.
