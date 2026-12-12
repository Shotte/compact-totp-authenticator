# Development and Git conventions

## Repositories

| Role | Location | Visibility |
|---|---|---|
| **Primary (authoritative)** – development, pull requests, issues, CI, releases | [github.com/Shotte/compact-totp-authenticator](https://github.com/Shotte/compact-totp-authenticator) | public |
| Backup – read-only pull mirror of GitHub | private Forgejo backup (address not published) | private |

Local remotes: `origin` → GitHub, `forgejo` → private Forgejo backup. Changes are only ever
pushed to GitHub. The backup never accepts direct changes; there is no bidirectional sync.

## Pull-request workflow

- `main` holds reviewed state only. Every change arrives through a pull request from a
  `feature/<topic>` or `fix/<topic>` branch.
- Branch protection on GitHub `main`: pull request required (0 approvals while there is a
  single operator), status check `test` required, applies to administrators, no force
  pushes, no deletion.
- History on pushed branches is never rewritten (no `--force`, no rebase of pushed commits).
- Agents must not merge pull requests without explicit authorization from the project owner. A
  specifically authorized merge may be performed after all required checks and safeguards have
  passed (for example `gh pr merge <n> --merge --match-head-commit <sha>`). The authorization
  covers only the named PR and does not carry over to other PRs.
- Every PR that adds or changes user-facing behaviour answers the UX acceptance gate in its
  description (§UX principles and UX acceptance gate). A green CI run is not UX acceptance.

## Project management on GitHub (mandatory, standing owner policy since 2026-12-09)

GitHub issues, pull requests and milestones are the **authoritative project management system**
for CTA. These rules apply to every development task, bug fix, release preparation, roadmap
update and handover, by people and by agents alike. Nobody needs to repeat them in a task.

1. **Check first.** Before substantial work, look at the relevant open and closed issues and
   PRs.
2. **No duplicates.** Reuse an existing issue or PR instead of creating a new one. Do not invent
   labels or milestones when existing ones fit.
3. **Keep GitHub aligned with reality.** An issue's status, scope, labels, milestone,
   dependencies and acceptance criteria match the actual development. Milestones mirror
   [ROADMAP.md](ROADMAP.md), and a change to either is documented in the other.
4. **Link the evidence.** Issues and PRs reference the implementing commits and PRs, CI runs and
   evidence files (`Refs #n`).
5. **Update while working**, not only at the end: PR descriptions, checklists and issue comments
   follow the progress.
6. **Close an issue only when its acceptance criteria are met**, with a traceable resolution (PR,
   evidence). A partially done issue stays open with a remaining-work checklist. `Fixes #n` is
   used only when the merge completes the whole issue.
7. **Record deferred work** against its intended release (milestone and a comment saying why).
8. **Reconcile before every handover:** GitHub must match the repository and the actual
   development state.
9. **Completion reports** name the relevant issues and PRs, their state and the open
   dependencies.
10. **A green CI run alone never proves that an issue is resolved.** The issue's own criteria
    decide, including manual or device acceptance where it requires them.

These rules do not change any authorization boundary. Merging, signing, store submission,
tagging and publication still need the owner's explicit approval for each step (§Releases,
SIGNING.md).

## CI

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every pull request and
on pushes to `main`:

| Job | Runner | Content |
|---|---|---|
| `test` (required check) | Ubuntu | `npm ci`, `npm test` (unit, regression, static, crypto, portability), `npm run lint` (`scripts/lint.mjs`: web-ext lint, every warning fails except the desktop-only Android note), `npm run build` |
| `unit` | Windows, macOS | `npm test`, lint |
| `browser` (headless) | Ubuntu: Firefox release, current ESR, final ESR 140 (140.17.0esr = `strict_min_version`); Windows and macOS: Firefox release | WebDriver BiDi integration suite; results uploaded as artifacts (`browser-results-*`) |

Headless runs cannot exercise the real toolbar popup; those checks appear as `NOT_TESTED`
in the results, together with checks that need privileged chrome scope (unavailable in
Firefox ESR 140). Firefox versions follow the hosted runner images for "release" (they can
lag one version behind); ESR builds come directly from Mozilla.

### Platform coverage

| Area | Windows | Linux | macOS |
|---|---|---|---|
| Unit, crypto, static, portability tests | CI | CI | CI |
| Vault format portability (committed fixture) | CI | CI | CI |
| Popup document layout, appearance, hover, focus (headless BiDi) | CI | CI (+ ESR 153, ESR 140) | CI |
| Locking, auto-lock alarm, event page restart (headless BiDi) | CI | CI | CI |
| Real toolbar popup: size, scrolling, highlight, hover, click-to-copy | operator desktop (`test:browser:os`) | manual_review | manual_review |
| Native file dialogs, keyboard shortcut, visual review | manual_review | manual_review | manual_review |
| Browser restart, persistent encrypted storage (real kill/restart) | C2 browser tests (operator) | C6 | C6 |
| PBKDF2 unlock latency on representative hardware | C2 (operator machine) | C6 | C6 |

Supported platform: **Firefox for desktop only** (Windows, macOS, Linux; Firefox 140 or newer).

- Android: not tested and not supported. The manifest has no `gecko_android` key, so AMO
  does not list CTA for Firefox for Android. `check:release` and `test/static.test.mjs`
  fail if the key comes back. Android support would need its own tests and decision.
- iOS/iPadOS: out of scope.

- Trigger is `pull_request`, never `pull_request_target`: workflows from forks run with a
  read-only token and without secrets. Default workflow token permission is read-only.
- Actions are pinned to commit SHAs; only GitHub-owned actions are allowed.
- Concurrency: each workflow has its own group per pull request
  (`<workflow name>-<PR number>`). A newer commit to a pull request cancels only the
  obsolete run of the same workflow; workflows never cancel each other. Pushes to `main`
  and manual runs are never cancelled.
- Fork pull requests from outside contributors need approval before workflows run.
- `npm run test:browser:os` (real Windows mouse input in the toolbar popup) needs a
  Windows desktop; it runs on the operator machine
  before review and their evidence is committed under `docs/evidence/`.
- No signing credentials exist in the repository or in CI. Mozilla signing is not
  automated yet (see [RELEASE.md](RELEASE.md)).

## UX principles and UX acceptance gate (mandatory, owner decision 2026-12-10)

Permanent standard from the owner decision "CTA 1.2.0 — Mandatory UX and Simplicity Principles". It
applies to every new feature and every PR, on Firefox desktop, Firefox for Android, Chrome and
Edge, by people and agents alike.

### Principles

1. **Keep CTA's defining experience.** A very compact account list: name on the left, TOTP code on
   the right, click or tap copies.
2. **Keep the everyday popup uncluttered.** New functionality does not add clutter there.
3. **Progressive disclosure.** Advanced or rarely used functions appear only when they are needed.
4. **Organize, do not accumulate.** Related functions are grouped logically instead of adding many
   independent settings, buttons or tabs.
5. **Automatic over configurable.** Prefer sensible automatic behaviour to a new option.
6. **Consistent across platforms.** The same concepts on all four browsers, following each
   platform's interaction patterns (mouse and keyboard on desktop, touch on Android).
7. **Few, solid formats.** Import and export support only widely used, technically reliable,
   security-reviewed formats, not every conceivable one.
8. **No surprises after an update.** Existing defaults stay; an update causes no unexpected UI
   change.

### UX acceptance gate

Every PR that adds or changes user-facing behaviour answers these questions in its description:

- [ ] Are purpose and operation self-explanatory?
- [ ] Does it avoid unnecessary controls, clicks and dialogs?
- [ ] Does the everyday popup stay compact (nothing added, or the minimum, with the reason)?
- [ ] Is it intuitive on desktop and on Android?
- [ ] Could it be part of an existing workflow instead of a new UI section, and if not, why?
- [ ] Are existing defaults and the post-update UI unchanged (principle 8)?

Rules:
- **Technical CI success alone never implies UX acceptance.**
- **Owner visual acceptance** is a gate for every feature that materially changes the UX: a new
  visible control in the popup, a new settings section or tab, a new dialog or flow, or a changed
  default.
- For such features, a **focused UI proposal** (ASCII mockups are enough) is prepared and agreed
  with the owner **before** implementation.

## Localization (mandatory, from 1.1 on)

Permanent development rule (owner decision 2026-12-01). It applies to Firefox desktop, Firefox
for Android and the Chromium builds:

- **No hardcoded user-facing strings.** Every label, message, error, tooltip, dialog text,
  placeholder with words and accessibility announcement comes from `_locales` through
  `data-i18n`, `data-i18n-attr`, `t()` or `__MSG_…__`.
  - Technical tokens (algorithm names, digits, `example.com`, `otpauth://…`) are exempt.
  - Synthetic sample data shown in the UI (e.g. the appearance preview) is localized as well.
- **Every new feature ships English and German together.** German strings, help texts and
  translations are never removed.
- **All locales have identical keys.** The six planned languages (R1.7: French, Spanish, Italian,
  Brazilian Portuguese, Dutch, Polish) remain part of 1.1. Once their directories exist, the same
  checks cover them without a test change.
- **Automated checks** in `test/static.test.mjs` fail on:
  - missing keys and keys that differ between locales;
  - empty messages and mismatched placeholders;
  - referenced keys without a message;
  - unused keys;
  - hardcoded text in the HTML pages (text nodes, `title`, `aria-label`, `placeholder`, `alt`)
    and in page scripts (`textContent`, `title`, `placeholder`, `setAttribute` for labels).
- **Error reasons** are shown through `errorText()` as `reason_<code>`. A new `InputError` code
  needs its `reason_…` message in every locale.

### Translation quality and release policy (owner decision 2026-12-09, from 1.1.0 on)

- **Evidence for a release:** the technical localization checks, the manual visual and functional
  check, and an AI-assisted linguistic review. Native-speaker review is desirable but **not
  required**.
- **Release blockers:**
  - materially incorrect security claims;
  - misleading warnings about irreversible data loss;
  - wording that creates a demonstrable risk of unsafe operation, in any locale.
- **Not blockers:** minor grammar, style, idiom or terminology issues. They are tracked as GitHub
  issues or PRs, normally for the next maintenance release, and never start a new release
  candidate on their own.
- **Attribute evidence honestly.**
  - AI-assisted review is labelled as such and never presented as native-speaker certification.
  - A manual check of a language the tester does not speak verifies rendering and usability only,
    not linguistic correctness.
  - Nobody is asked to judge a language they do not speak.
- **Contributions:** users and contributors propose translation improvements through GitHub issues
  and pull requests (the project is public and open source).

## Releases

The operator owns releases: version bump, signed build via AMO (unlisted), GitHub Release
with the signed XPI, and the self-hosted `update_url` before stable distribution. Details
and checklist: [RELEASE.md](RELEASE.md).

## Commits

- Atomic: one logical change per commit; tests and docs travel with the code they cover.
- Subject in English, imperative, ≤ 72 characters; body explains why.
- AI-assisted commits carry a `Co-Authored-By:` trailer.
- Author identity: `Shotte <6080354+Shotte@users.noreply.github.com>` (repository-local
  `git config`), so no private e-mail address enters the public history.
- Line endings are normalized to LF (`.gitattributes`).

## Never commit

Credentials, API tokens (GitHub, AMO JWT), `.env` files, private keys, real TOTP secrets,
real passwords or recovery codes, real `totp.json` / `*.cta.json` exports, private
infrastructure addresses, personal e-mail addresses. Test data is synthetic only (RFC test
keys, generated `CTA-SYNTHETIC-*` fixtures, the public demo key `JBSWY3DPEHPK3PXP`).

Pre-push check (Git Bash), run before every push:

```sh
git grep -nIiE "(api[_-]?key|secret[_-]?key|token|passw(or)?d)\s*[:=]\s*['\"][^'\"]{6,}" -- . ':!*.md' ':!package-lock.json'
git grep -nIoE "\b[A-Z2-7]{16,}\b" -- . ':!package-lock.json' | grep -vE "JBSWY3DPEHPK3PXP|ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
git grep -nIE "BEGIN (RSA|OPENSSH|EC|PGP) PRIVATE"
git log --format='%ae %ce' origin/main..HEAD | sort -u   # must show only the noreply address
```

Every hit must be reviewed and proven synthetic before pushing.

## History rewrite before publication (2026-11-18)

Before the first public push, the history was rewritten once, with operator approval, in a
separate clone: author and committer e-mail → noreply address, and the private Forgejo
host/port in this file → neutral text. Names, dates, messages and all other content are
unchanged (verified commit by commit). Branch heads, old → new:

| Branch | Before (private) | Published |
|---|---|---|
| `main` | `158cf06` | `8cb3576` |
| `feature/b0-security-spike` | `d82b8fd` | `6e9be00` |
| `feature/phase-b` | `02ddd55` | `a773736` |

The original history is archived privately by the operator (verified Git bundle); it is
not published. Old SHAs mentioned in earlier reports refer to that archive.

## Backup: GitHub → private Forgejo pull mirror

The Forgejo backup is a **private pull mirror** of the public GitHub repository, created
2026-11-18 under the same repository name: Forgejo fetches all branches and tags from
`https://github.com/Shotte/compact-totp-authenticator.git` every hour. GitHub needs no
credentials for this (public repository). The mirror is read-only: it accepts no pushes,
and Forgejo never pushes anywhere, so synchronization is strictly one-way.

The pre-publication history (original e-mail, private address) is not part of the mirror;
it is kept by the operator as verified Git bundles outside both repositories.

Verification (Git Bash, both remotes configured):

```sh
git fetch origin && git fetch forgejo
diff <(git ls-remote --heads --tags origin | sort -k2) <(git ls-remote --heads --tags forgejo | sort -k2) && echo "in sync"
```

A difference shortly after a push is expected until the next mirror interval; Forgejo's
"Synchronize now" triggers an immediate update.
