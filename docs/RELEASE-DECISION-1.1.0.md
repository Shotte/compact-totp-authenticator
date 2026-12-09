# CTA 1.1.0: release-gate audit and decision memo (2026-12-09)

**Status (release PR, 2026-12-09): BLOCKED on owner decisions only.**
- The translation policy (G-L10N, §4) is open.
- The release PR merge is open.
- The release PR carries:
  - version 1.1.0;
  - the final privacy policy, AMO texts and screenshots;
  - `compare-release` EQUIVALENT against RC3.
- Every technical gate and every owner functional acceptance on RC3 `1.0.92` passes.
- No data-integrity or security blocker was found.

With the translation decision taken, the status is **READY FOR OWNER RELEASE DECISION —
PUBLICATION NOT AUTHORIZED**.

Nothing in this document publishes, submits, tags or signs anything. The owner makes the release
decision. Related documents:
- the manual acceptance report: [evidence/1.1-rc3/ACCEPTANCE-RC3.md](evidence/1.1-rc3/ACCEPTANCE-RC3.md);
- the procedure: [PLAN-WP8-RC-1.1.0.md](PLAN-WP8-RC-1.1.0.md);
- the candidate evidence: [evidence/1.1-rc3/RC3.md](evidence/1.1-rc3/RC3.md).

## 1. Candidate identity (verified fresh, 2026-12-09)

| Item | Value | How verified |
|---|---|---|
| `main` | `ca25b66` (merge of #83). CI run 48074359111: 13/13 jobs success | `gh run view` |
| Source tree | `origin/main:src` = `0a7c7b21de24263b6890c78a527353636cb20a68` = RC3 tree | `git rev-parse` |
| Candidate worktree | `C:\Workspace\_cta-rc3` at `5eac7af`, clean | `git status` |
| Signed XPI | `compact_totp_authenticator-1.0.92.xpi`, 301,406 bytes, SHA-256 `b92566e0…f2a1` | `sha256sum`; `verify-signed` 6/6 re-run |
| Source files | 49/49 = `SHA256SUMS` `2fd411d2…de63` | `sha256sum -c` |
| Chromium | `chromium.zip` = `1.0.92-chromium.zip` = `0eacf3a2…5c01f` | `sha256sum` |

## 2. UX findings register

| ID | Finding | Root cause | Impact | Severity | Disposition | Blocker | Issue |
|---|---|---|---|---|---|---|---|
| E-UX-01 | The settings page right after the signed upgrade first showed an empty account list | **Not established.** Not reproduced (see below) | No data loss (E-3, E-4 PASS; U-4 storage byte-identical). No overwrite path found | Low–medium (UX, confusing) | Defer to 1.1.1: page-start error handling. New regression check U-9 added now | **No** (see justification) | #86 |
| UX-01 | Each popup QR scan opens another settings tab | Shown in code: `background.js` `scanCapture`/`scanHold` and `popup.js` always call `tabs.create` | Tab clutter only | Low | Defer to 1.1.1: reuse a tab only when it reports no unsaved state | No | #84 |
| UX-02 | Escape in the screen selection returns to the account list | Designed: `scan-screen.js` Escape → `finish(null)` → `qr-import.js` shows "capture cancelled". The tab was opened only for this scan | None. B-6 PASS, no account changed | Low | Defer to 1.1.1 or 1.2.0: decide the expected behaviour first (offer "select again", or return to the source tab) | No | #85 |
| A2-KAMERA-01 | Only "Default (rear camera)" offered on the S24 Ultra | Consistent with code: `scan-live.js` lists `enumerateDevices()` video inputs; `qr-import.js` adds no named entries and disables the selection when fewer than 2 are reported. What Firefox for Android reports was not measured on the device | None: camera opened, QR recognized | Info | Close as expected. Do not add permissions to expose camera names | No | – |

### E-UX-01 investigation (most important)

**Reproduction attempts** (Firefox 162, Windows, throwaway profiles, signed 1.0.0 and signed 1.0.92
installed from file through AddonManager, synthetic data):

1. **During the update,** Firefox closes the extension's open settings tab and opens no new tab.
   This was polled for 10 s after the install. CTA has no `runtime.onInstalled` handler, so CTA
   itself opens nothing.
2. **A settings page opened 0.1 s after the install resolves** shows the locked view in every
   sample from 100 ms to 3 s:
   - the unlock form;
   - the hint "The vault is locked or not set up yet …";
   - the account table hidden.
3. **The same page opened 10 s later** briefly shows its blank start state (module loading), then
   the same locked view after 500 ms.
4. **U-9**, a new check in `test/browser/update-test.mjs`, samples the page every 50 ms while it
   starts after the update:
   - while locked, the page must settle on the unlock form and must never show the account table
     or the setup form;
   - after unlocking and a reload, all accounts must appear in the stored order.

   Results:
   - **Signed RC3:** PASS in both runs on 2026-12-09
     ([eux01/](evidence/1.1-rc3/eux01/), 18 accounts, order matches).
   - **Mutation:** the predicate **fails** on a copy of `src/` that shows the table while locked,
     and passes on the real `src/` (temporary add-on).
   - **CI:** the check also runs in the ESR job (`update-test.mjs --old-ref v1.0.0`).

**What was not reproduced:** a state that shows an empty account table. The owner's path differs in
two ways:
- the about:addons "Install Add-on From File" UI, with its file picker and doorhangers, which is
  not automated;
- an unknown opener of the settings page.

Whether the owner's page showed the unlock form above the tabs is not recorded.

**One code finding** (shown in code, not shown to be the cause):
- `src/options/options.js` `init()` awaits `refresh()` without a catch.
- If the background stays unreachable longer than `call()`'s two retries (200 + 400 ms), the first
  `listAccounts` fails with a non-"locked" error.
- The page then stays in its neutral start state, with no unlock form, no table and no message,
  until it becomes visible again (`visibilitychange` → `refresh`).
- This matches "empty, recovered later". A simulation with a delayed background did not take
  effect in the harness, so it remains unproven. Fix proposal in #86.

**Data-integrity verification:**
- **No empty-vault save path:**
  - `setup` writes only when no vault, backup or staged copy exists (`vault.js` "exists");
  - every account write needs an unlocked session and the current vault revision (`vault.js`
    "conflict"). A page holding `revision: 0` and an empty list cannot overwrite a vault.
- **The update writes nothing to storage:** U-4 shows the vault, backup and settings byte-identical
  before and after.
- **The owner's data was intact:** E-3 and E-4 PASS.

**Blocker decision:** not a release blocker. It is a display state with no demonstrated or plausible
write path. Fixing it changes behaviour, so it would need a new candidate and repeated acceptance
(below). It is deferred to 1.1.1.

**If any finding were fixed for 1.1.0:**
- A change in `src/options/` or `src/background.js` invalidates RC3 as the accepted candidate. It
  needs RC4 (`1.0.93`): build, signing approval, `verify-signed`, and a signed update test.
- It would repeat:
  - B-1…B-8 in the three browsers for UX-01 and UX-02;
  - E-1…E-4 for E-UX-01;
  - A2-3, A2-6 and the camera check on Android for any change in `qr-import.js` or `options.js`.
- C and D need repeating only when strings change.

## 3. Release-gate matrix

M = mandatory (release-blocking), A = advisory. CI references are `main` run 48074359111
(`ca25b66`, src = RC3 tree) unless stated otherwise.

| Gate | M/A | Expected evidence | Actual evidence | Status |
|---|---|---|---|---|
| Manifest validity, permissions | M | lint 0/0; `check-release`; permissions `storage`, `alarms`, `activeTab`, optional `idle`; no host permissions | `test` job; local `lint` 0/0/0 (2026-12-09); manifest read. Chromium build keeps the same permissions (`build-targets.mjs`) | PASS |
| Firefox packaging | M | source build reproducible; signed XPI = source | RC3.md §3 (two builds, equal hashes); `verify-signed` 6/6 (re-run 2026-12-09) | PASS |
| Chromium packaging | M | `check-release --target chromium`; reproducible ZIP | RC3.md §3; `chromium (chrome/edge)` jobs | PASS |
| Lint, static analysis | M | `scripts/lint.mjs` (web-ext lint, every warning fails); `static.test.mjs` | `test` job; local 0/0/0 | PASS |
| Formatting | A | – | no formatter is configured in the project | not applicable |
| Unit and integration tests | M | `npm test` on Linux, Windows, macOS | `test`, `unit (windows)`, `unit (macos)` success; local 355/355 (2026-12-09, this branch) | PASS |
| TOTP correctness and timing | M | RFC 6238 vectors; codes equal external RFC computation after the update | `totp.test.mjs` in `npm test`; U-6 PASS (signed RC3) | PASS |
| Encryption, password, storage boundaries | M | crypto, vault, KDF and auth-invariant tests; session-key checks in Chrome and Edge; C4-3 lock race | `npm test`; `chromium (*)` 12 session-key checks and the deterministic C4-3 (#81) | PASS |
| Backup, export, import, recovery | M | export/import/replace tests; U-8 on the signed upgrade | `npm test`; U-8 PASS (signed RC3, RC3.md §8 and eux01 run 2) | PASS |
| Vault migration, signed upgrade | M | U-1…U-8 and U-signed with signature checks on; manual E | RC3.md §8 (2026-12-08); eux01 run 2 (2026-12-09) 12/13 PASS, U-S3 NOT_TESTED (same shortcut); owner E PASS. CI `esr-latest` covers `v1.0.0` → current code | PASS |
| Settings page after the upgrade (E-UX-01) | A | U-9 | eux01 runs 1 and 2: PASS | PASS |
| Popup shortcut after the upgrade (U-S2) | A | real key events, DE and US layouts | run 1 2026-12-09: **FAIL** (DE layout did not open the popup; local desktop, input could have interfered); run 2: PASS; RC3.md §8: PASS. Kept as recorded, not retried away | PASS (one local intermittent FAIL recorded) |
| QR scanning, duplicates | M | `qr-screen` jobs ×3; owner B | `qr-screen (firefox, chrome, edge)` success; owner B 24/24 | PASS |
| Translation completeness (technical) | M | keys, placeholders, JSON, no empty message; selectable = bundled | `check-locale.mjs` 8 locales × 334 keys, 0 errors (2026-12-09); `i18n`/`static` tests | PASS |
| Translation quality | M (plan A-4, D-3) | owner sign-off on the six drafts (owner or native review) | none | **BLOCKED (owner)** |
| Accessibility, responsive layout | M (layout) / A (a11y) | reflow and large text in 8 languages; Android device at maximum size | TRANSLATION-REVIEW.md (options-scale, locale-layout); owner A2 7/7, D 4/4. Screen-reader and WCAG audit: none | PASS (layout); NOT_TESTED (screen reader, advisory) |
| Browser compatibility | M | Firefox release, ESR 140, ESR latest; Chrome and Edge | CI Firefox on Linux, Windows, macOS; Chrome and Edge on Windows; owner B and C on Windows. Chrome and Edge on macOS and Linux: not tested | PASS (scope as listed) |
| Android functional acceptance | M | emulator gate; owner device acceptance | Android workflow run 48071876207 (`67180dd`, src = RC3) success; owner A2 7/7 + camera, D 4/4 on the S24 Ultra only | PASS (one device) |
| Signed XPI identity and SHA-256 | M | `verify-signed` 6/6; recorded hash | re-run 2026-12-09 6/6; `b92566e0…f2a1` | PASS |
| Reproducible build, provenance | M | two equal builds; `release-source.json` commit and tree | RC3.md §3; `verify-signed` names source commit `bf23629`, tree `0a7c7b2` | PASS |
| Final package = accepted candidate | M | `compare-release` EQUIVALENT for 1.1.0 vs RC3 | release PR build 2026-12-09: source EQUIVALENT (49 files, 1.0.92 → 1.1.0), Chromium EQUIVALENT (53 files). Repeated from the merged commit in step 8 | PASS (release PR); final run pending |
| Release notes, version consistency | M | source version 1.1.0; dated release notes | release PR: `src/manifest.json` 1.1.0 (the only `src/` change); CHANGELOG, release notes and AMO notes for 1.1.0; the date is set at publication | PASS (release PR) |
| AMO listing readiness | M (AMO) | listing texts match 1.1 platforms | release PR: `AMO-LISTING.md` for 1.1.0 (desktop and Android), screenshots regenerated from the RC3 source (de, en). QR preview and Android images are optional human captures | PASS (release PR) |
| Privacy statements match the code | M | each claim checked against the source | verified (§5); release PR makes `PRIVACY.md` final for 1.1.0 | PASS (final on merge) |
| Chrome Web Store readiness | A for AMO / M for Chrome | account checks; dashboard; screenshots | `CHROMIUM-LISTING.md` A-2…A-5 not confirmed; B-6 screenshots missing | BLOCKED (owner console); not needed for AMO |
| UX findings classified | M | each finding dispositioned | §2 | PASS |

FAIL: none open. The one recorded FAIL, U-S2 run 1 (advisory), passed on the immediate re-run and in
RC3.md §8.

## 4. Translation readiness

| Locale | Technical validation | Manual UI acceptance (owner) | Linguistic review |
|---|---|---|---|
| en | PASS | (source) | source text |
| de | PASS | B, C-4, C-5, E, D-4 (German UI) | approved (reference) |
| fr | PASS | C-5 Firefox; C-6/C-7 Chrome and Edge | **pending** |
| pt-BR | PASS | C-1, C-2 Chrome; D-1, D-2 Android | **pending** |
| it | PASS | C-3 Chrome; D-3 Android | **pending** |
| pl | PASS | C-3 Chrome | **pending** |
| es | PASS | none | **pending** |
| nl | PASS | none | **pending** |

Technical audit (2026-12-09):
- **`check-locale.mjs`:** 334 keys, 0 errors in each locale. Length warnings: es 1, fr 1, pt-BR 1
  (German itself has 7).
- **Text identical to English:** extName, plus genuine cognates such as nl "Camera"/"Website",
  fr "Actions", es "General". pl "Typ"/"Konto"/"Kamera" equals German and is correct Polish.
- **Mixed language:** no German words in the other locales.
- **Network, markup, URLs:** none in messages (TRANSLATION-REVIEW.md).

No technical defect needed a fix.

- **Review package:** [evidence/1.1-rc3/l10n-review/](evidence/1.1-rc3/l10n-review/), one TSV per
  locale with source meaning, German reference, usage location and a security-relevance flag.
- **Owner decision needed (policy, not made here):**
  - ship the six machine-drafted locales in 1.1.0 after native or owner review; or
  - ship them now, marked as drafts in the release notes (as the draft already says), with review
    in 1.1.x; or
  - hold 1.1.0 until reviewed.

  Plan A-4/D-3 requires an owner sign-off either way.
- **Machine-assisted secondary review and policy comparison:**
  [evidence/1.1-rc3/l10n-review/SUMMARY.md](evidence/1.1-rc3/l10n-review/SUMMARY.md). It is not
  approval. Recommendation: option B, with a native check of about 15 data-loss and lock strings
  first.

## 5. Store and privacy readiness

**Privacy claims checked against the source (2026-12-09):**
- **Network activity:** no `fetch`, `XMLHttpRequest`, `WebSocket` or `sendBeacon` in `src/` or
  `platforms/`, including `src/vendor/zxing`. No host permissions.
- **Analytics and third parties:** none in the code. `data_collection_permissions: none` in the
  Firefox manifest.
- **Storage:**
  - the vault is encrypted with AES-256-GCM (PBKDF2-SHA-256, 600,000 iterations);
  - the session key lives in `storage.session` (Firefox) or the service-worker session store
    (Chromium);
  - `storage.session` is cleared at browser start.
- **Site highlighting:** the page address is read via `activeTab` only when the popup opens; it is
  not stored.
- **QR:**
  - a capture lives in memory, expires after 60 s and is handed over once (`background.js`);
  - for a recapture, a SHA-256 fingerprint of the address is kept for the session
    (`scan-source.js`).
- **Export:** a file the user saves. The plain export needs explicit confirmation.

`PRIVACY.md` statements match. "No data leaves your device through the extension" holds for the
code paths. An export the user saves is the user's own file action.

| Item | State |
|---|---|
| AMO listing text, category, icon, screenshots | final for 1.1.0 in the release PR (`AMO-LISTING.md`, `docs/amo/screenshots/` regenerated from the RC3 source). Optional human captures: QR preview, Android |
| AMO platforms | 1.1 = Firefox desktop 140+ and Android 142+ (D-2); set in the Developer Hub at listed submission (owner) |
| AMO reviewer notes, source provenance | `release-source.json`, `SHA256SUMS`, `compare-release` (WP-8 step 8) |
| Chrome Web Store | `CHROMIUM-LISTING.md`: A-2 email, A-3 2-Step Verification, A-4 trader status, A-5 publisher name not confirmed (developer console); B-6 screenshots missing; B-7 promo tile missing; privacy-tab selections are manual_review |
| Edge Add-ons | planned second store (D-4); Partner Center account not checked. Not approved |
| Privacy policy URL | GitHub `docs/PRIVACY.md` (works); final text in the release PR |

States:
- Prepared locally and verified against source: the privacy claims and permission justifications.
- Requires owner input: translation policy (§4), release PR merge, optional QR/Android screenshots, CWS screenshots before a Chrome submission.
- Requires developer-console access: AMO listed submission, CWS account items, Edge.
- Submitted: none. Approved: none.

## 6. Repository and PR status (2026-12-09)

- **`main` `ca25b66`:** CI success (run 48074359111).
- **This work:** branch `docs/1.1.0-release-readiness`, PR #87. Docs, the review package, the U-9
  harness check and evidence; no `src/` change.
- **PR #87 CI (head `b8ce100`):**
  - All 10 required checks pass, and so do `qr-screen` ×3 and `desktop-kdf`. U-9 PASS in the ESR
    job (run 48300583335).
  - The non-required Android emulator job failed (run 48300583055): 41 PASS, 2 FAIL/ERROR, with
    `R-cam browsingContext.getTree: no answer within 90 s`.
  - That is the known R-cam emulator hang (PLAN-1.1-RELEASE.md C-1/C-2), reproduced without CTA
    and informational there. The PR changes no `src/`, and the same `src/` passed the Android job
    on `67180dd` (run 48071876207).
  - Recorded here, not re-run.
- **Issues opened:** #84 (UX-01), #85 (UX-02), #86 (E-UX-01).
- **PR #87:** merged as `ee2cf6c` (2026-12-09, all 10 required checks green on `c6d4317`).
- **Release PR:** #88, branch `release/1.1.0`; awaiting the owner's merge decision.
- **PR #50** (AMO 1.0 listing URL): its content (the README AMO link, the user guide, the CHANGELOG
  link and the AMO-LISTING slug row) is carried into the release PR; only its RC-1.0.0.md evidence
  note is not. Disposition: superseded by the release PR. Close it when the release PR merges.
- **No tag, release, submission or signing took place.**

## 7. Exact release steps (each needs owner approval; none authorized yet)

1. **G-L10N:** owner decision from §4. If reviewed, wording changes in a PR; changed strings mean a
   new candidate (RC4) with C and D repeated for the changed locales.
2. **Release PR (WP-8 step 7), prepared on `release/1.1.0`:**
   - version `1.1.0` in `src/manifest.json`, and nothing else in `src/`;
   - date the release notes;
   - README platform list;
   - AMO listing texts for 1.1;
   - finalize `PRIVACY.md`;
   - `COMPATIBILITY-1.1.md` and roadmap status;
   - `RELEASE.md` checklist.

   Then full CI and the owner's merge approval.
3. **Final packages (step 8):** `compare-release` against RC3 must print `EQUIVALENT` for the
   source and Chromium packages.
4. **Publication (step 9), one approval per line:**
   - AMO listed (`amo-versions.mjs 1.1.0`, `web-ext sign --channel listed`), then
     `verify:signed` on the AMO XPI;
   - Edge;
   - Chrome Web Store (after CWS account checks);
   - GitHub tag `v1.1.0` and release.
