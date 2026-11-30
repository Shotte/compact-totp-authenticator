# 1.1-B2 evidence: Chromium functional suite (in progress)

Status: **development, 2026-11-30.** No release, no signing, no store submission. Suite:
`test/chromium/chromium-suite.mjs`. It drives the real toolbar popup and options page of the
Chromium build over the DevTools protocol, with trusted input through `Input.dispatch*`.
Throwaway profile, synthetic data only. The session-key lifetime checks stay in
`test/chromium/chromium-check.mjs` (evidence/1.1-b1).

## Results

Regression evidence comes from the isolated CI runners. Local runs on the owner's workstation
are labelled and only supplementary (rules: docs/CI-GATES.md).

| Run | Result |
|---|---|
| Chrome 158.0.8127.89 and Edge 158.0.4370.33, **CI `windows-latest` (isolated)**, run 46448043604 on `2c97d51` | Chrome: session-key checks 12/12, suite 43 PASS. Edge: 12/12, 43 PASS; one C3-3 attempt discarded because the browser closed the popup, the repeat passed. NOT_TESTED in both: B3-real-2 only (not critical). Files: [chromium-suite-chrome-158.0.8127.89.json](chromium-suite-chrome-158.0.8127.89.json), [chromium-suite-edg-158.0.4370.33.json](chromium-suite-edg-158.0.4370.33.json) |
| Chrome 158.0.8127.38, **local workstation (owner's interactive desktop; supplementary, not regression evidence)** ([chromium-suite-chrome-158.0.8127.38.json](chromium-suite-chrome-158.0.8127.38.json)) | **43 PASS, 0 FAIL**; 1 NOT_TESTED (B3-real-2), 2 platform differences (C6-1, B3-real-4a) |

Areas covered so far:
- **Popup:** B3-1, B3-50, B3-100, B3-real-1, B3-real-3, B3-copy, B3-real-4 (clipboard read back),
  B3-real-4a.
- **Keyboard:** B8-2, B8-4.
- **Themes:** B7-light/dark, B7-auto.
- **Setup and unlock:** B6-1, C2-1, C2-2; password change C2-4.
- **Locking:** B6-3; auto-lock in the session-key checks.
- **Export and restore:**
  - C4-1, C4-2, C4-3 (lock during export), C4-5, C4-6 (empty and 1,000 accounts), C4-7, C4-9
    (partial);
  - R-1 (encrypted restore through the UI);
  - R-3 (worker stop during a pending restore).
- **Import:** C5-1, C5-2, C5-3, C5-4; C5-5 (worker stop during a pending import).
- **Session timing:** C3-2, C3-3.
- **Shortcut:** C6-2 (API level).
- **Failure recovery:**
  - C2-6 (hard kill);
  - C2-5 (damaged vault);
  - C2-5b (destroyed header);
  - C2-7-400 and C2-7-1200 (kill during a write burst);
  - C2-8-350 (kill during a password change).
- **Secrets:** B6-2, C6-3.
- **Options tabs:** T-1.
- **Accounts:** B4-1 (partial).

Harness robustness, all recorded in the result files and never hidden:
- opening the popup is retried at most 3 times (`popupRetries`);
- a popup that the browser closes on its own is reopened once (`popupReopens`);
- a check whose condition depends on the closed popup's state still fails on that condition.

## Genuine platform differences (not weakened, recorded)

| ID | Difference |
|---|---|
| C6-1 | Chromium puts a new extension in the extensions (puzzle) menu; the user pins it. Firefox honours `default_area: navbar` |
| C6-2 | Chromium reports the shortcut in the UI language ("Strg+Umschalttaste+2"); the check normalizes it. A real browser-level key press cannot be sent over the DevTools protocol; owner manual check M-8 |
| B3-real-4 | Chromium: trusted click through the DevTools protocol (browser-synthesized, real user activation), with the clipboard read back. Firefox: MANUAL (needs an OS mouse) |
| B3-real-2 | `action.openPopup()` does not grant `activeTab`, so the active-site highlight needs a real toolbar click on a web page: manual smoke test |
| R-3, C5-5 | Firefox keeps a pending replacement or import across an event-page suspension. On Chromium a worker stop locks, because the key lives only in memory; the keepalive prevents idle stops while unlocked. **Ported with Chromium semantics:** the apply after the stop is refused as locked, nothing is written, no pending state remains, and the old token or preview is refused after a new unlock |
| B3-real-4a | With reset permissions, Chrome and Edge let a focused extension popup write to the clipboard without user activation; Firefox refuses. Recorded as a difference, not as PASS. No security impact for CTA: only its own popup code can trigger the copy, and there are no content scripts |
| B6-4 | On Chromium a worker restart locks (session-key checks P6/P8); in Firefox the session survives an event-page suspension |

## Coverage of the 114 Firefox checks

| Status | Count |
|---|---|
| ported | 42 |
| covered by the session-key checks | 3 |
| platform differences | 2 |
| Firefox only | 1 (C2-10) |
| NOT_TESTED | 1 |
| MANUAL | 1 |
| not yet | 64 |

The B7 appearance matrix accounts for 37 of the 64 not yet ported; by owner decision it has lower
priority than security, vault, recovery and functional checks.

| Firefox ID | Firefox check (shortened) | Firefox 1.0 result | Chromium status | Note |
|---|---|---|---|---|
| B6-1 | fresh install: not initialized, setup shown, sensitive commands rejected | PASS | **PORTED: PASS** |  |
| B3-1 | popup layout with 1 account(s) | PASS | **PORTED: PASS** |  |
| B3-25 | popup layout with 25 account(s) | PASS | NOT YET |  |
| B3-50 | popup layout with 50 account(s) | PASS | **PORTED: PASS** |  |
| B3-100 | popup layout with 100 account(s) | PASS | **PORTED: PASS** |  |
| B7-12px/auto/dark | appearance 12px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-12px/22/light | appearance 12px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-12px/25/auto | appearance 12px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-12px/30/custom | appearance 12px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-13px/auto/dark | appearance 13px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-13px/22/light | appearance 13px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-13px/25/auto | appearance 13px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-13px/30/custom | appearance 13px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-14px/auto/dark | appearance 14px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-14px/22/light | appearance 14px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-14px/25/auto | appearance 14px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-14px/30/custom | appearance 14px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-15px/auto/dark | appearance 15px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-15px/22/light | appearance 15px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-15px/25/auto | appearance 15px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-15px/30/custom | appearance 15px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-16px/auto/dark | appearance 16px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-16px/22/light | appearance 16px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-16px/25/auto | appearance 16px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-16px/30/custom | appearance 16px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-17px/auto/dark | appearance 17px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-17px/22/light | appearance 17px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-17px/25/auto | appearance 17px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-17px/30/custom | appearance 17px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-18px/auto/dark | appearance 18px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-18px/22/light | appearance 18px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-18px/25/auto | appearance 18px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-18px/30/custom | appearance 18px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-19px/auto/dark | appearance 19px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-19px/22/light | appearance 19px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-19px/25/auto | appearance 19px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-19px/30/custom | appearance 19px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-20px/auto/dark | appearance 20px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-20px/22/light | appearance 20px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-20px/25/auto | appearance 20px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-20px/30/custom | appearance 20px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-20px/22/custom-low-contrast | appearance 20px/22/custom-low-contrast with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | appearance matrix; popup CSS shared; lower priority (owner) |
| B7-auto | theme auto follows live prefers-color-scheme changes | PASS | **PORTED: PASS** |  |
| B7-options | options: live preview, saved separately, hints, reset keeps behaviour settings | PASS | NOT YET |  |
| F1-1 | custom colors affect only the popup list and the preview, never the options page (auto, light,  | PASS | NOT YET |  |
| F1-2 | row height: effective height shown for every choice and in a note; equal results at a large fon | PASS | NOT YET |  |
| F2-1 | repeated appearance changes (text color, background, font size, row height, text color again) t | PASS | NOT YET |  |
| B8-1 | hover highlights the whole row (name/code/free space/icon, scrolled rows) in light/dark/auto, n | PASS | NOT YET |  |
| B8-2 | keyboard focus shows a visible inset outline without layout shift | PASS | **PORTED: PASS** |  |
| B8-4 | keyboard only (issue #3, supporting evidence): first Tab lands on a row (list not a tab stop),  | PASS | **PORTED: PASS** |  |
| B8-5 | keyboard focus stays on the same entry when the codes refresh at a period boundary | PASS | NOT YET |  |
| B8-3 | prefers-reduced-motion disables the hover transition | PASS | NOT YET |  |
| B3-copy | click copies (writeText resolved), indicator shown and reset | PASS | **PORTED: PASS** |  |
| B6-2 | no secrets in responses, DOM or storage; key non-extractable | PASS | **PORTED: PASS** |  |
| B4-1 | create, edit, reorder, delete via options UI; stale revision rejected | PASS | **PORTED: PASS** | partial |
| B5-1 | legacy preview via file upload; the preview persists nothing; apply offered (C5); malformed rej | PASS | NOT YET |  |
| B3-real-1 | real toolbar popup: 25 accounts, 25 px rows, within Firefox max 800×600 | PASS | **PORTED: PASS** |  |
| B3-real-2 | active-site highlight after a real toolbar click (activeTab) | PASS | NOT_TESTED | action.openPopup() does not grant activeTab, and the check needs a web page with a host; manual smoke test |
| B3-real-3 | real popup: list scrolls to the last account; footer stays visible | PASS | **PORTED: PASS** |  |
| B3-real-4a | real popup: script click without user activation is refused (error indicator) | PASS | PLATFORM DIFFERENCE | Chromium lets a focused extension popup write to the clipboard without user activation (observed with reset permissions); Firefox refuses. Only CTA's own popup code can trigger it |
| B3-real-4 | real popup click-to-copy with a real mouse click | MANUAL | **PORTED: PASS** |  |
| B6-3 | lock wipes key and vault; popup shows locked view | PASS | **PORTED: PASS** |  |
| B6-4 | works after event page suspension and restart | PASS | COVERED (session-key checks) | session-key checks P6/P8 |
| B6-5 | auto-lock after 1 min: locked at the deadline; alarm wipes the idle session | PASS | COVERED (session-key checks) | session-key check P4 |
| C2-1 | setup via UI: 12+ characters, confirmation required, vault created and unlocked, inputs cleared | PASS | **PORTED: PASS** |  |
| C2-2 | popup unlock: wrong passwords rejected, storage.local byte-identical, correct password shows co | PASS | **PORTED: PASS** |  |
| C2-3 | unlock latency measured; 10M-iteration header fails without freezing the UI; oversized rejected | PASS | NOT YET |  |
| C2-4 | password change via UI locks at once; old key and old password dead; no rollback; new password  | PASS | **PORTED: PASS** | through messages (the calls the UI sends) |
| C2-5 | damaged vault: recovery offered without writing; confirmation and correct password required; pr | PASS | **PORTED: PASS** | through messages (the calls the UI sends) |
| C2-5b | destroyed vault header (issue #8): options page and popup show the damaged message for the righ | PASS | **PORTED: PASS** | through messages (the calls the UI sends) |
| C2-6 | after a hard kill and restart: locked, session storage empty, vault persists and unlocks | PASS | **PORTED: PASS** |  |
| C2-7-400 | kill 400 ms into a write burst: vault opens (directly or via confirmed restore), data consisten | PASS | **PORTED: PASS** |  |
| C2-7-1200 | kill 1200 ms into a write burst: vault opens (directly or via confirmed restore), data consiste | PASS | **PORTED: PASS** |  |
| C2-8-100 | kill 100 ms into a password change: exactly one password opens the intact vault | PASS | NOT YET |  |
| C2-8-350 | kill 350 ms into a password change: exactly one password opens the intact vault | PASS | **PORTED: PASS** |  |
| C2-8-800 | kill 800 ms into a password change: exactly one password opens the intact vault | PASS | NOT YET |  |
| C2-9 | authentication scenarios 2-10: wrong passwords fail without writing, correct ones open, after l | PASS | NOT YET |  |
| C2-10 | repeated-derivation speedup is inside Firefox Web Crypto for byte-identical input; the app deri | PASS | PLATFORM-SPECIFIC (Firefox only) | Firefox Web Crypto implementation detail |
| C3-1 | graceful browser restart: locked, no session state, every sensitive command rejected, popup ask | PASS | COVERED (session-key checks) | session-key check P10 |
| C3-2 | auto-lock setting from the options page: shorter applies at once, longer does not extend withou | PASS | **PORTED: PASS** |  |
| C3-3 | popup code refresh across a period boundary does not extend the session | PASS | **PORTED: PASS** |  |
| C3-4 | optional idle lock | NOT_TESTED | NOT YET |  |
| C4-1 | encrypted export via the options UI: file downloaded, decrypts outside Firefox to identical acc | PASS | **PORTED: PASS** |  |
| C4-2 | export with a wrong master password or an invalid export password fails with an error and creat | PASS | **PORTED: PASS** |  |
| C4-3 | lock during an export (session ends while PBKDF2 runs): nothing returned, no file | PASS | **PORTED: PASS** | through messages (the calls the UI sends) |
| C4-4 | after a browser restart, the file restores into a clean vault via the UI (Unicode file name) wi | PASS | NOT YET |  |
| F2-2 | restore check errors: wrong master password and wrong export password each have their own messa | PASS | NOT YET |  |
| R-1 | replace a populated vault via the UI (#25 V2): one check with both passwords; preview with coun | PASS | **PORTED: PASS** |  |
| F3-3 | replacement flow (#25 V2): after the check the preview is in view with the focus on its heading | PASS | NOT YET |  |
| R-3 | pending replacement in real Firefox (#25 V2): survives an event page suspension; a lock removes | PASS | **PORTED: PASS** | Chromium semantics: a worker stop locks; nothing written, no pending state |
| P-1 | previous vault state (#25 V2 §7): master password once, one modal dialog per action (alertdialo | PASS | NOT YET |  |
| UX | #25 polish: the green "backup verified" message after a check is cleared when the form changes  | PASS | NOT YET |  |
| R-2 | hard Firefox termination at the write boundaries of a replacement (after the kept copy, after t | PASS | NOT YET |  |
| C4-5 | restore refused into a non-empty vault; a modified encrypted export fails authentication; nothi | PASS | **PORTED: PASS** | through messages (the calls the UI sends) |
| C4-6 | empty vault and 1,000-account vault: export and restore round trip identical | PASS | **PORTED: PASS** |  |
| C4-7 | plaintext export only after warning + confirmation, complete and versioned; lossy totp.json ref | PASS | **PORTED: PASS** | through messages (the calls the UI sends) |
| C4-9 | restore requires the fresh destination master password; lock during the restore or a locked ses | PASS | **PORTED: PASS** | partial; through messages (the calls the UI sends) |
| C4-8 | native save dialog, cancelling it and download failures (OS dialog; Firefox download panel) | MANUAL | MANUAL | native save dialog (as in Firefox) |
| C5-1 | import via the options UI: preview, replacement name for the unnamed entry, apply appends exact | PASS | **PORTED: PASS** |  |
| C5-6 | import result: skipped entries counted in the message and listed with their reasons; the messag | PASS | NOT YET |  |
| C5-2 | cancel after the preview: nothing written; the cancelled preview can no longer be applied | PASS | **PORTED: PASS** | through messages (the calls the UI sends) |
| C5-3 | vault changed between preview and apply: conflict shown, nothing imported, a new preview is req | PASS | **PORTED: PASS** | through messages (the calls the UI sends) |
| C5-4 | import needs the fresh master password (wrong or missing password: error, nothing written, prev | PASS | **PORTED: PASS** | through messages (the calls the UI sends) |
| C5-5 | event page suspended between preview and apply: the import succeeds (no false conflict); exactl | PASS | **PORTED: PASS** | Chromium semantics: a worker stop locks; nothing written, no pending state |
| T-1 | options tabs: opens on "2FA-Einträge"; tablist/tab/tabpanel roles, aria-selected, aria-controls | PASS | **PORTED: PASS** |  |
| T-2 | options tabs by keyboard: arrow keys, Home and End select and focus tabs (wrapping), focus visi | NOT_TESTED | NOT YET |  |
| T-3 | options tabs: the selected tab stays after a reload, a saved setting and an error; the messages | PASS | NOT YET |  |
| T-6 | popup sorting is in General → Behaviour (not in Appearance); a change is saved and confirmed in | PASS | NOT YET |  |
| T-4 | options tabs: unsaved, non-secret input is kept across tab switches; password fields of a tab a | PASS | NOT YET |  |
| T-5 | options tabs at 1024, 1280 and 1920 px width and 100/150/200 % zoom: no horizontal overflow, ta | PASS | NOT YET |  |
| F3-1 | account rows with websites, long URLs and long names: the four actions stay on one line and rig | PASS | NOT YET |  |
| C6-1 | toolbar button placed in the navigation toolbar by default (issue #6, supporting evidence) | PASS | PLATFORM DIFFERENCE | Chromium puts a new extension in the extensions (puzzle) menu; the user pins it. Firefox honours default_area navbar. Covered by the manual steps (pin once) |
| C6-2 | default shortcut Ctrl+Shift+2 registered for the popup; no Firefox shortcut, menu access key (U | PASS | **PORTED: PASS** |  |
| C6-3 | after all flows of the run: no synthetic secret or password in storage.local or storage.session | PASS | **PORTED: PASS** |  |
