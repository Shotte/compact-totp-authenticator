# CI gates and branch protection

`main` uses classic branch protection. **Since 2026-11-30 all ten checks below are required**
(owner approval). The change was made in two steps; each time the configuration was read first,
only the check list was changed, and the result was read back. All other settings are unchanged:
admins enforced, a pull request required (0 reviews), no force pushes, no deletions,
`strict: false`. A pending required check blocks a merge (`mergeStateStatus: BLOCKED`, verified
on PR #54).

Edge became required after three consecutive complete CI runs with the per-call deadline and the
run watchdogs (run 46435686008, attempts 1–3). Each had 12/12 session-key checks (including the
90 s, 1 min and 3 min periods) and 34 PASS in the suite, with no ERROR. Before that, 1 of 4 runs
on `5b37bdc` had hung.

## GUI test isolation and result rules (owner rules, 2026-11-30)

- **Where GUI tests run:**
  - Unattended Chromium GUI regression tests run only on isolated GitHub Actions runners.
  - The owner's Windows test VM is for additional compatibility tests in a dedicated
    `cta-test` account, once that account exists.
  - The owner's working desktop is never used for unattended regression evidence: clicks and
    focus changes can affect a GUI run there.
- **Environment label:** every result file names its environment (`environment.kind`
  `ci`/`local`, `environment.label`). Local results say that user input could have affected them.
- **Detection:** the harness reports, in the results:
  - popups the browser closed on its own (`popupReopens`, `c33Discarded`);
  - retries (`popupRetries`);
  - hangs (90 s deadline per DevTools call, run watchdog).

  An invalid attempt is never PASS.
- **Gate:** each harness has a list of security-critical checks (`CRITICAL` in
  `test/chromium/chromium-check.mjs` and `chromium-suite.mjs`; rules in `test/chromium/report.mjs`).
  - The run fails (exit 1) on any FAIL or harness ERROR, and on any critical check that is
    NOT_TESTED or missing.
  - So the required `chromium (…)` jobs cannot pass on an inconclusive security result.
  - Non-critical layout, theme and keyboard checks still fail the run on FAIL, but not on
    NOT_TESTED.
- **Cause:** every non-PASS result carries `cause`: `product: the check condition failed`, or
  `infrastructure: harness error` / `infrastructure: not measurable (…)`. Neither is hidden.
- **Diagnostics:** when the gate fails, screenshots of the open extension pages and the target
  list are written next to the results. CI uploads them with the `chromium-results-*` artifact
  (kept 14 days).
- **P9 (extension reload) is supplementary, not critical:**
  - Chrome 158 blocks a DevTools-loaded extension after any reload (probed 2026-11-30, also
    through the reload button on `chrome://extensions`).
  - The reload behaviour is covered by the owner's manual check M-6 and by the lock after a
    worker restart (P6, P8).

## Checks to make mandatory

Exact check names, as GitHub shows them (job names from `.github/workflows/ci.yml`):

| Check name | What it guards |
|---|---|
| `test` | unit, static, crypto, portability and release-script tests; lint; package build; `check-release` (required today) |
| `unit (windows-latest)` | the same tests on Windows |
| `unit (macos-latest)` | the same tests on macOS |
| `browser (ubuntu-latest, firefox release, headless)` | Firefox regression suite |
| `browser (ubuntu-latest, firefox esr140, headless)` | Firefox regression suite on the minimum version |
| `browser (ubuntu-latest, firefox esr-latest, headless)` | Firefox regression suite **and the update test from the released `v1.0.0` source to the current `src/`** |
| `browser (windows-latest, firefox release, headless)` | Firefox regression suite on Windows |
| `browser (macos-latest, firefox release, headless)` | Firefox regression suite on macOS |
| `chromium (windows-latest, chrome)` | Chromium build in Chrome: the 12 session-key checks in the real popup and the functional suite with the Firefox check IDs |
| `chromium (windows-latest, edge)` | the same in Microsoft Edge |

`chromium (windows-latest, edge)` becomes required too (owner decision, 2026-11-30). From PR #54
on it runs without `continue-on-error`.

Edge stability:
- On 2026-11-30 the last 6 completed CI runs had a successful Edge job (3 of them with the full
  12 session-key checks), and the same was true for Chrome.
- That is enough evidence for enforcement, with one condition: if the job fails for a harness
  reason (not CTA), it is fixed in the harness and never retried away silently.

## Current configuration (read 2026-11-30)

- Classic branch protection on `main`.
- Required status checks: `test` only (`strict: false`, app GitHub Actions, `app_id` 15368).
- `enforce_admins: true`.
- Pull request required, 0 approving reviews.
- No force pushes, no deletions.
- Linear history and conversation resolution not required.

## Proposed change (owner approval needed)

The change only replaces the list of required checks; every other protection setting stays as it
is. Run it after PR #54 is merged, because GitHub needs each check name to have reported on
`main` recently.

```sh
gh api -X PATCH repos/Shotte/compact-totp-authenticator/branches/main/protection/required_status_checks   --input - <<'JSON'
{
  "strict": false,
  "checks": [
    { "context": "test", "app_id": 15368 },
    { "context": "unit (windows-latest)", "app_id": 15368 },
    { "context": "unit (macos-latest)", "app_id": 15368 },
    { "context": "browser (ubuntu-latest, firefox release, headless)", "app_id": 15368 },
    { "context": "browser (ubuntu-latest, firefox esr140, headless)", "app_id": 15368 },
    { "context": "browser (ubuntu-latest, firefox esr-latest, headless)", "app_id": 15368 },
    { "context": "browser (windows-latest, firefox release, headless)", "app_id": 15368 },
    { "context": "browser (macos-latest, firefox release, headless)", "app_id": 15368 },
    { "context": "chromium (windows-latest, chrome)", "app_id": 15368 },
    { "context": "chromium (windows-latest, edge)", "app_id": 15368 }
  ]
}
JSON
```

Check the result:

```sh
gh api repos/Shotte/compact-totp-authenticator/branches/main/protection --jq '.required_status_checks.checks[].context'
```

**Web UI alternative:**
1. Open **Settings → Branches**.
2. On the rule for `main`, choose **Edit**.
3. Under **Require status checks to pass before merging**, add the ten names above.
4. Save.

A renamed job or matrix entry changes the check name. The rule then waits for a check that
never reports, so a change to job names needs the same change here.
