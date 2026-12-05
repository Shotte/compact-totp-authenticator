# #31: intermittent "Receiving end does not exist" in the Windows Firefox suite (2026-12-04)

## Observations

| Run | Branch / commit | Where | Message |
|---|---|---|---|
| 46733850577 | `dev/1.1-b3-android` `27deecc` | C4-6 seeding, `addAccount` | delivery error |
| 47389006649 attempt 1 | `main` `9cd59fb` | `resetVault(0)` → `setup`, 3 s after T-5 (a phase without background messages) | delivery error. `setup` has no recovery path |
| 47389006649 attempt 2 | `main` `9cd59fb` | C4-6 seeding, `addAccount` at revision 915 | delivery error. The recovery read also failed, reported as `stored: null` |
| 47389006649 attempt 3 | `main` `9cd59fb` | – | PASS |

The same source tree passed the same job three times: runs 47384257281, the #59 run on `b95e0ee`, and the #62 run. Only `browser (windows-latest, firefox release)` was affected.

## Cause (confirmed mechanism)

From the Firefox 161 source (`ext-backgroundPage.js`, `ExtensionParent.sys.mjs`):

1. The event page's idle timer is reset only by events and by API calls *from* the background.
   It is not reset by `runtime.sendMessage` from an extension page (TODO bug 1852317). The test
   profile sets `extensions.background.idle.timeout` to 3 s. The page therefore starts
   suspending about 3 s after the background's last own API call, even while the harness keeps
   sending messages.
2. `recvRuntimeMessage` calls `wakeupBackground()`. During `SUSPENDING`, that returns the
   *old*, already resolved startup promise. The message goes to the context that is being
   unloaded, which then disappears in `setBgStateStopped`. The sender gets "Could not establish
   connection. Receiving end does not exist."
3. A handler that is running when the context unloads may or may not have committed its write.

**Reproduced deterministically with `test/browser/delivery-probe.mjs`:**
- Setup: 150 writes on local Windows 11 with Firefox 161.0.1, while suspensions are forced through `terminateBackground`, the call the idle timer makes.
- **Unguarded:** 127 delivery errors.
  - 57 reads;
  - 51 writes not stored;
  - **19 writes stored despite the error.**
- **Guarded:** 0 delivery errors, 150 of 150 stored, 202 suspensions cancelled while a message was in flight.
- Data: [delivery-probe-win32-local.json](delivery-probe-win32-local.json).

**Classification:**

| Possible cause | Verdict |
|---|---|
| Extension startup | no; messages to a stopped page wake it correctly |
| Extension reload or restart | no |
| Transient connection loss | no |
| Background crash | no |
| **Event page suspension racing an in-flight message** | **yes** |
| Harness synchronization defect | the harness did not account for 3 |

**Still uncertain:** why Windows CI hits the window more often. Slower I/O and timers widen it, but this is not measured per run. CI runs now record every delivery error with the background state and timing (`browser-results.json` → `delivery`).

## Fix (test harness only, no product change)

`test/browser/delivery.mjs`:
- **Guard.** While a harness message is in flight, the harness cancels a suspension attempt. It
  uses Firefox's own path, `background-script-reset-idle` with a reason other than
  `parentapicall`. It needs the privileged chrome scope; without it (ESR 140), delivery is
  unguarded as before.
- **No delays and no extra retries.**
  - Writes are still sent exactly once.
  - Reads are repeated at most twice, as before and as in the product.
  - A crashed background is not masked.
- **Unchanged lifecycle checks.** Pauses between messages are untouched. B6-4, C2-9 scenario 6,
  R-3 and C5-5 still suspend the page and prove the restart through `startedAt`. A failed guard
  release fails the run instead of silently blocking later suspensions.
- **Diagnostics.**
  - Each delivery error records the command, attempt, time, gap since the previous message, duration, and background state before and after.
  - Every cancelled suspension is recorded.
  - A failed recovery read is reported with its answer.

**Regression tests:**
- `test/browser-delivery.test.mjs`, 6 unit tests:
  - startup;
  - temporary unavailability;
  - no repeated writes;
  - diagnostics;
  - error propagation;
  - an unbalanced guard.
- Browser check **H-1**: suspension cancelled while a message is in flight; normal suspension and wake-up otherwise.
- CI step **Delivery probe (#31)** on the Firefox release jobs (Linux, Windows, macOS).

## Product relevance (no change in this package)

The same Firefox race exists for users, with the default 30 s idle timeout. The product already
treats an undelivered write as "unknown whether the change was saved" and reloads the state
(SECURITY.md §7.7). Point 3 above confirms that this caution is necessary. Whether CTA should
also keep its event page alive while one of its pages waits for an answer is a separate product
decision.
