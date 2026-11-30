# CI gates and branch protection

`main` uses classic branch protection. On 2026-11-30 the only required status check is
`test`. The Firefox regression suite, the 1.0.0 → current update test and the Chromium checks
run on every pull request, but **they do not block a merge yet**. Changing that is a GitHub
setting that only the owner can make.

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
