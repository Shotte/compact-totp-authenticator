# 1.1-B2 – First test stage on the Windows test VM (dedicated account)

Supplementary compatibility evidence, 2026-11-30. **Not a required CI gate.** Regression
evidence comes from the isolated CI runners (docs/CI-GATES.md). Host details (address, VM ID) are
deliberately not recorded here.

| Item | Value |
|---|---|
| Account | dedicated non-administrative test user (no Administrators SID, medium integrity), SSH public key only |
| Access | SSH, non-interactive (`BatchMode`); no elevation; only the CTA workspace, browser and results folders |
| Session | **session 0, not interactive** (`UserInteractive = false`): no user desktop |
| Commit | `e0b4abb26fcac79e0ba8122b92a29419acb73aad` (head of PR #54 at the time), clean checkout |
| Browser | Microsoft Edge 158.0.4370.45 (already installed; nothing installed or updated) |
| Tools | Node.js 24.19.0, Git 2.55.0 |
| Build | `node scripts/build-targets.mjs chromium`: 34 files, in the workspace clone only |
| Profiles | disposable, under the workspace `tmp` folder; synthetic data only |

## Results ([vm-e0b4abb/](vm-e0b4abb/))

Only the `environment.label` field of the copied result files was edited, to remove the host ID.
The check results are unchanged.

| Run | Result |
|---|---|
| Session-key checks, `--quick` | **8 PASS, 0 FAIL**; gate PASS. NOT_TESTED: P2, P4, P5 (skipped by `--quick`) and P9 (reload: harness limit, supplementary) |
| Functional suite | **42 PASS, 1 FAIL**, 1 NOT_TESTED (B3-real-2), 2 platform differences; gate FAIL because of the FAIL |

**The one FAIL was C6-2. Cause: the test infrastructure, not CTA.**
- Edge on this German system reports the shortcut as `STRG+UMSCHALTTASTE+2`, in upper case.
- The harness normalization handled only `Strg+Umschalttaste+2`.
- The shortcut itself is registered correctly.
- Fixed in the suite: case-insensitive mapping of the localized modifier names. The result file
  is kept as it was, with the FAIL.

## Can SSH alone run the GUI tests?

**Here: yes, in this run.**
- Edge started in session 0 without a user desktop.
- The DevTools protocol opened and read the real toolbar popup.
- All popup checks passed: unlock, reopen, copy with clipboard read-back, keyboard,
  worker-stop, kill and restart checks.

Limitations, recorded honestly:
- A single run, `--quick` for the session-key checks. The long auto-lock periods (P2, P4, P5) were
  not run here.
- Session 0 has no visible desktop. Visual checks have no human-visible equivalent; screenshots
  still work through DevTools.
- Microsoft does not document whether this behaviour (popups in session 0) is supported. It can
  change with an Edge update; repeated runs are needed before relying on it.
- The environment label of this run says "local". From now on the harness marks such runs as
  `test-vm`, isolated (`CTA_TEST_ISOLATED=1`).

## Stage 2: repeated full runs (2026-11-30)

Commit `43bca670c1972a0ebc5dad55ceea614294511acc` (head of PR #54, includes the C6-2 fix); same
account, same session 0, Edge 158.0.4370.45; environment marked `test-vm`, isolated.

| Run | Session-key checks (full, incl. 90 s, 1 min, 3 min) | Functional suite |
|---|---|---|
| 1 ([vm-43bca67-run1/](vm-43bca67-run1/)) | **11 PASS, 0 FAIL**, gate PASS; NOT_TESTED: P9 only (supplementary) | **43 PASS, 0 FAIL**, gate PASS; NOT_TESTED: B3-real-2 (not critical); 2 platform differences |
| 2 ([vm-43bca67-run2/](vm-43bca67-run2/)) | **11 PASS, 0 FAIL**, gate PASS; NOT_TESTED: P9 only | **43 PASS, 0 FAIL**, gate PASS; same |

- **C6-2 passes** with the case-insensitive normalization.
- **No popup retries, no reopens and no discarded C3-3 attempts** in either run.
- **Assessment:**
  - Session 0 GUI automation was reliable in 3 runs of 3 so far: stage 1 and these two.
  - That is enough for supplementary compatibility evidence.
  - It is still not a required gate: Microsoft does not document popups in session 0.

## Next

2. Vivaldi standalone install (approved) in the browsers folder, then the same runs.
3. If session 0 proves unstable: GUI runs in an interactive session of the test account, which
   needs the owner's decision on Remote Desktop membership.
