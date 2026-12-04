# R-cam emulator hang: targeted diagnostics (2026-12-03)

**Item.** WebDriver BiDi and adb stopped answering in 3 Android smoke runs, at the live-camera
probe after the route checks: 46926132060, 46935502575, 47165418791 (`QR-DEVICE-FINDINGS-3.md`
§6.2).

**Owner request (2026-12-03):** use targeted diagnostics, find out whether the hang reproduces
without CTA and whether the live-camera harness is responsible, and do not call it an
infrastructure defect without evidence.

## Method

`test/android/rcam-diag.mjs`, manual workflow mode `suite=rcam-diag`, Firefox for Android 160.0.1,
**without CTA**: only Firefox, a local test page and a minimal throwaway extension. The variants
alternate, half without and half with Android's camera permission for Firefox:

| Variant | Content |
|---|---|
| V0 | 30 bounded uiautomator dumps (as the probe polls for prompts) |
| V1 | `getUserMedia` pending in a web page (`localhost` via `adb reverse`, a secure context), plus 30 dumps |
| V2 | `getUserMedia` pending in an extension page, plus 30 dumps |
| V3 | The Android document picker opened by a real tap, 10 dumps, BACK (as the route checks) |

**Health check** after every step: BiDi `getTree` within 30 s, and the latency of `adb shell echo`.

**On the first failure** the host state is recorded: `adb devices`, the emulator process, memory,
load, and the tail of the emulator log. A continuous logcat stream runs from the start.

## Results

| Run (commit) | Steps | Result |
|---|---|---|
| 47174278056 (`4ab3f4e`) | 32 | No hang; adb ≤ 70 ms, BiDi ≤ 82 ms. *V1 did not run `getUserMedia`* (`http://10.0.2.2` is not a secure context) and *V2 could not navigate* to the extension page, so the valid evidence is V0 and V3 only |
| 47177774716 (`370a0ed`) | 32 | No hang; adb ≤ 29 ms, BiDi ≤ 5 ms. V1 valid: `getUserMedia` pending with the camera permission prompt ("Allow Firefox to take pictures and record video?", with the permission "Allow http://localhost:8766 to use your camera?"), 8 times. V2 still not navigable |
| 47183243648 (`7257d6e`) | 4 | **Hang reproduced without CTA.** Round 1: V0 and V1 (pending `getUserMedia`, prompt shown) passed; V2 not navigable; V3 ran normally (its 10 dumps succeeded, so adb still answered). The health check right after V3 failed (BiDi and adb no answer). Host state at that moment, below |

**Host state at the failure in run 47183243648, 19:23:48 UTC:**
- `adb devices`: `emulator-5554 offline`.
- `pgrep -fa qemu-system`: **no emulator process** (only the pgrep command itself).
- Host memory: 15,983 MB total, 9,334 MB free, 14,801 MB available, swap unused. Load average
  1.52 / 1.78 / 0.94.
- `emulator.log`: no error; the last line is the normal "Increasing screen off timeout, logcat
  buffer size to 2M." from the boot.
- The logcat stream ends at 19:23:14 with ordinary Firefox and DNS activity, and no crash or ANR
  entry.

## Findings

1. **The hang reproduces without CTA.** The CTA extension, its live-camera probe and its pages were
   not present in run 47183243648.
2. **What fails is the Android emulator process itself**, not WebDriver, not adb alone, and not a
   page. The process disappeared, and adb then reports the device as `offline`. This matches the
   signature of all three CTA runs: adb, logcat and screenshots silent at once, BiDi without
   answer.
3. **Not yet established:** why the emulator process ends (crash or external kill). Host memory
   and load were unremarkable, so the OOM killer is unlikely, but not excluded without the kernel
   log.
4. **Not isolated:** a trigger. The reproduction followed a pending camera request (V1) and a page
   navigation with a tap (V3). Without the exit code, a single occurrence does not prove a causal
   link to the camera.

**Classification.** A failure of the emulator test environment, shown by reproduction without CTA
and the vanished emulator process. It is not a CTA product defect. Its root cause is still open.

## Added instrumentation (`b05efa6`)

These apply to **every** Android run, smoke and diagnostics:
- The emulator runs in a wrapper that writes its **exit code** and time to `emulator-exit.txt`.
  For example, 139 means SIGSEGV (crash) and 137 means SIGKILL (for example the OOM killer).
- The diagnostics step collects the host kernel log (`host-dmesg.txt`) and the final process state
  (`host-state.txt`).

## Run 47184912954 (`b05efa6`): a second, different failure mode

- **Steps:** 8. The health check after V3 in round 2 failed **only for BiDi**: `getTree` gave no
  answer within 30 s, while adb answered in 9 ms.
- **Host state at that moment** (19:35:27 UTC): the emulator process was still running
  (`qemu-system-x86_64-headless`), `adb devices` showed `device`, the adb forwards were in place,
  and the load was 0.44. No `emulator-exit.txt` was written (the emulator did not exit), and the
  kernel log has no OOM or segfault entry.
- **Logcat at 19:34:37:** `ActivityManager: freezing 4317 org.mozilla.firefox`, plus its tab, GPU
  and crash-helper processes. Android's cached-apps freezer froze Firefox, and a frozen Firefox
  cannot answer Marionette or BiDi.
- **Why Firefox was in the background:** V1 ends with a BACK keypress to close the permission
  prompt. When the prompt is already gone, BACK leaves Firefox for the home screen, and Android
  freezes cached apps about 10 s later.
- **This mode is caused by the diagnostic script's blind BACK.** The CTA harness has the same risk:
  the live-camera probe starts with `KEYCODE_BACK` ("close a popup overlay if one is open").
- **The CTA failures do not show this mode.** Their logcat was empty and no screenshot came after
  the hang, so adb was dead (mode A).
- **The pull-request smoke run on the same commit** (47184926918) passed (gate PASS, 50 PASS) with
  the new instrumentation.
- **V2 cannot be measured this way:** evaluating in an extension page needs Firefox started with
  `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1` (error in this run). The CTA harness reaches its pages over the
  remote-debugging protocol instead.

## Conclusions (status 2026-12-03)

| Mode | Signature | Reproduced without CTA | Cause |
|---|---|---|---|
| **A: emulator process vanishes** | adb `offline`, no qemu process, logcat and screenshots silent, BiDi silent | **Yes** (run 47183243648) | Open. The exit code and the kernel log are now recorded in every run. Matches all three CTA failures |
| **B: Firefox frozen in the background** | BiDi silent, adb normal, emulator running, logcat `freezing … org.mozilla.firefox` | Yes (run 47184912954), triggered by the diagnostic's blind BACK | Android cached-apps freezer after Firefox left the foreground |

**Answers to the owner's questions:**
- **Reproducible without CTA:** yes, both modes.
- **Is the live-camera harness responsible?**
  - **Not for mode A** as a whole: it happened without the probe and without CTA, after a pending
    camera request (V1) and a picker step (V3). A link to the emulated camera is not shown.
  - **For mode B, a blind BACK is responsible.** The probe contains one too, so it is a latent
    harness risk.
- **Classification:** a test-environment failure (emulator or Android scheduling), not a CTA product
  defect. The root cause of mode A is still open, so the item stays open.

## Proposed next steps (not implemented; owner decision)

1. **Mode B, harness only:**
   - press BACK only when a dialog or overlay is detected;
   - bring Firefox to the foreground before BiDi phases (`am start` of the Fenix activity);
   - on the test emulator, turn off the cached-apps freezer (`device_config put activity_manager_native_boot use_freezer false`, then a reboot).
2. **Mode A:** wait for the exit code and kernel log of the next occurrence.
   - Exit code 137 or an OOM entry: give the emulator more memory or reduce parallel load.
   - 139: an emulator crash. Report it upstream and test with `-camera-back none` to check the
     camera hypothesis.
3. **Until then:** a Android gate failure with R-cam ERROR is evaluated using the new artifacts
   (`emulator-exit.txt`, `host-dmesg.txt`, `host-state.txt`) before the run is judged.

## WP-1 harness stabilization (`f8b134c`, 2026-12-04)

Test code only; no product change.

**Changes:**
- **Q-confirm:** the expected code is computed for the time step the product reported
  (`validUntil`). That step must be current at request or answer time
  (`test/android/code-check.mjs`; unit test `test/android-code-check.test.mjs`, including the
  boundary case and wrong, stale or future codes).
- **Blind BACK removed:**
  - smoke: BACK only while a settings screen is visible;
  - live-camera probe: only when a CTA overlay is visible;
  - scan routes: only when a foreign dialog activity is in front;
  - rcam-diag: only for a visible prompt or an open picker.
- **`ensureForeground()`** brings Firefox to the front (launcher intent) before R-nocam, L-gum-A,
  R-cam and L-gum-B, and after each dialog cancel. Every use is recorded in `results.foreground`
  and logged.
- **Emulator exit-code and kernel-log collection:** unchanged.

**Results:**

| Run | Firefox for Android | Result |
|---|---|---|
| 47229685580 (PR) | 160.0.1 | 50 PASS, 0 FAIL/ERROR, 2 NOT_TESTED; gate PASS. Q-confirm `codeMatches:true`, `currentStep:true`, `boundaryCrossed:false` |
| 47229675956 (dispatch) | 162.0b4 | 50 PASS, 0 FAIL/ERROR, 2 NOT_TESTED; gate PASS. Same Q-confirm details |

**Observations:**
- `ensureForeground()` did not have to act in either run: Firefox was in front at every checkpoint.
- **Remaining uncertainty:**
  - Mode A (the emulator process vanishes) has no new occurrence. Its cause stays open, and the
    exit code and kernel log are still recorded.
  - Two green runs do not prove stability. The next failures are judged with the artifacts.
