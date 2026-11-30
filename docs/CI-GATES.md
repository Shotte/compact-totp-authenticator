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
| `chromium (windows-latest, chrome)` | Chromium build, real toolbar popup in Chrome, all 12 checks. **This check exists only once PR #53 is merged**: GitHub offers only check names that have run recently |

Not recommended as required: `chromium (windows-latest, edge)`. It is informational
(`continue-on-error`) while Edge automation is new.

## How to set it (owner)

**Web UI:**
1. Open repository **Settings → Branches**.
2. On the rule for `main`, choose **Edit**.
3. Under **Require status checks to pass before merging**, search for each name above and add
   it.
4. Save.

**GitHub CLI** (adds checks to the existing rule and keeps all other settings):

```sh
gh api -X POST repos/Shotte/compact-totp-authenticator/branches/main/protection/required_status_checks/contexts \
  --input - <<'EOF'
["unit (windows-latest)", "unit (macos-latest)",
 "browser (ubuntu-latest, firefox release, headless)",
 "browser (ubuntu-latest, firefox esr140, headless)",
 "browser (ubuntu-latest, firefox esr-latest, headless)",
 "browser (windows-latest, firefox release, headless)",
 "browser (macos-latest, firefox release, headless)"]
EOF
```

After PR #53 is merged, add the Chromium check the same way:
`["chromium (windows-latest, chrome)"]`.

Check the result:

```sh
gh api repos/Shotte/compact-totp-authenticator/branches/main/protection --jq .required_status_checks.contexts
```

A renamed job or matrix entry changes the check name. The rule then waits for a check that
never reports, so a change to job names needs the same change here.
