# 1.1-B2: Chromium integration, test coverage and Firefox regression protection (plan)

Status: **started 2026-11-30 on branch `dev/1.1-b2-chromium-integration` (draft PR).** PR #53
(1.1-B1) is merged (`dea50cf`). Done in the first step, without owner decisions:
- scope item 3: the Chromium package audit (`check-release --target chromium`, 31 checks) and
  a reproducible ZIP (`npm run check:chromium`; part of the required `test` job);
- part of scope item 4: a static guard that no `lib/` module imports a platform adapter.

Next, in this package: the Chromium suite port (scope items 1–2), the manual smoke procedure for
Brave, Vivaldi and Opera (item 5), and the store drafts (item 6, depending on decision 4). Android (1.1 touch layout) and the six new languages (1.1-C) stay in their own
packages. No version change, no signing, no store submission.

## Goal

Bring the Chromium build to the same functional and test level as the Firefox 1.0 build,
protect Firefox against regressions, and prepare (not publish) the extra Chromium browsers and
the store material.

## Scope

1. **Feature parity on Chromium, with tests in the real browser:**
   - Popup:
     - click-to-copy (clipboard, user activation);
     - keyboard copy;
     - active-site highlight (`activeTab`, `tabs.query`);
     - 30-second refresh;
     - the shortcut (`commands`, `chrome://extensions/shortcuts`).
   - Options page:
     - every tab;
     - import (file input, legacy `totp.json`, plain export);
     - export (encrypted, plain, legacy; `<a download>`);
     - checked restore and previous state (#25 V2);
     - password change;
     - appearance, light/dark and contrast;
     - idle lock as the optional `idle` permission in Chrome (`permissions.request`).
   - Expected changes are small, and only through the platform adapter. Any shared-code change
     needs the Firefox suite green and an explicit note in the PR.
2. **Chromium test harness:**
   - Extend `test/chromium/` (DevTools protocol, pipe transport) into a Chromium suite with the
     same check IDs as the Firefox suite where the behaviour is the same, so results line up per
     ID.
   - Target: every Firefox check that is not Firefox-specific gets a Chromium counterpart, or a
     recorded reason why not (for example AddonManager or `about:` pages).
3. **Chromium package checks** (`check-release` for Chromium, without submission):
   - permissions identical to Firefox;
   - no `update_url`;
   - no SVG icons;
   - `minimum_chrome_version`;
   - no `browser_specific_settings`;
   - LICENSE identical;
   - no test files;
   - the same static gates as Firefox: no remote code, no eval, no logging.
   - A reproducible ZIP for local review (`dist/targets/chromium.zip`, deterministic order and
     timestamps). It is not uploaded anywhere.
4. **Firefox regression protection:**
   - The owner makes the CI gates mandatory ([CI-GATES.md](CI-GATES.md)).
   - Keep the update test from `v1.0.0` in CI.
   - Static tests:
     - the Firefox package stays byte-identical to `src/`;
     - `lib/` has no `platform/` imports;
     - only the background uses the adapter.
   - A diff report in each B2 PR: every changed file under `src/`, with the Firefox suite result.
5. **More Chromium browsers (preparation):**
   - Brave, Vivaldi, Opera: install from the Chrome Web Store build; a manual smoke procedure
     (install, unlock, 90 s reopen, lock, reload, restart, shortcut).
   - Look into whether CI runners can install one of them reproducibly (`winget` or official
     installers with checksums). If not, they stay manual and best-effort.
6. **Store material (drafts only, no submission):**
   - Chrome Web Store: privacy-practices answers. CTA handles "authentication information" only
     locally; no collection, no transmission. Listing text in en/de, screenshots from the
     Chromium build.
   - Edge Add-ons: the same material.
   - A privacy policy text for a page owned by the project.
   - The keepalive explanation for reviewers, based on PLATFORMS.md.

## Dependencies

- PR #53 merged.
- Owner: required checks set; Chrome Web Store and Partner Center accounts only when a
  submission is planned (not needed for B2).

## Security risks

| Risk | Mitigation |
|---|---|
| A shared-code change for Chromium alters Firefox behaviour | Firefox suite and update test as required checks; byte-identity test for the Firefox package; changes listed per PR |
| Clipboard or file APIs behave differently and push code towards workarounds | platform adapter only; no new permission without approval (for example `clipboardWrite`, `downloads`) |
| Keepalive or key handling weakened while porting features | the session-store guards and static bans stay; new tests for every path that touches the session area |
| Store material over-promises | listing text from the existing approved AMO text; reviewer note states the keepalive and its bounds |

## Acceptance criteria

**Automated (CI):**
- Firefox suite: all jobs green, unchanged check count or a documented addition.
- Update test from `v1.0.0`: PASS.
- Chromium suite in Chrome on the Windows runner: every ported check PASS. NOT_TESTED only
  with a recorded technical reason.
- Edge: the same suite, informational at first.
- Chromium package checks PASS; the ZIP is byte-identical over two builds.

**Manual (owner):**
- Chrome on Windows, about 15 minutes: copy, import and export, restore, light/dark, shortcut.
- Optional: one of Brave, Vivaldi or Opera.

**Evidence:** `docs/evidence/1.1-b2/` with a PASS/FAIL/NOT_TESTED matrix per check ID and
browser.

## Relative complexity

Medium to high. The harness port is the largest part. Feature code changes should be small,
because the shared code already runs in Chrome (B1 checks).

## Decisions for the owner

1. Make the CI gates mandatory now (CI-GATES.md), or after B2.
2. Edge: keep it informational, or make it required after B2 has shown stable runs.
3. Brave, Vivaldi, Opera: manual best-effort only, or one of them in CI if an installer can be
   pinned.
4. Whether the store drafts belong in B2 or wait for 1.1-C (together with the localized store
   texts).
