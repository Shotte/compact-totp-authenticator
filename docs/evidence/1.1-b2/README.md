# 1.1-B2 evidence: Chromium functional suite (in progress)

Status: **development, 2026-11-30.** No release, no signing, no store submission. Suite:
`test/chromium/chromium-suite.mjs`. It drives the real toolbar popup and options page of the
Chromium build over the DevTools protocol, with trusted input through `Input.dispatch*`.
Throwaway profile, synthetic data only. The session-key lifetime checks stay in
`test/chromium/chromium-check.mjs` (evidence/1.1-b1).

## Results

| Run | Result |
|---|---|
| Chrome 158.0.8127.38, Windows, local ([chromium-suite-chrome-158.0.8127.38.json](chromium-suite-chrome-158.0.8127.38.json)) | **21 PASS, 0 FAIL**; 1 NOT_TESTED (B3-real-2), 1 platform difference (C6-1) |
| Chrome 158.0.8127.89, CI `windows-latest`, run 46416727273 ([chromium-suite-chrome-158.0.8127.89.json](chromium-suite-chrome-158.0.8127.89.json)) | **21 PASS, 0 FAIL**; same NOT_TESTED and platform difference. Session-key checks 12/12 in the same job |
| Edge 158.0.4370.33, CI `windows-latest`, run 46416727273 ([chromium-suite-edg-158.0.4370.33.json](chromium-suite-edg-158.0.4370.33.json)) | **21 PASS, 0 FAIL**; same NOT_TESTED and platform difference. Session-key checks 12/12 in the same job |

Areas covered so far:
- **Popup:** B3-real-1, B3-real-3, B3-copy, B3-real-4 (clipboard read back), B8-4 (keyboard).
- **Themes:** B7-light/dark, B7-auto (emulated `prefers-color-scheme`).
- **Setup and unlock:** B6-1, C2-1, C2-2.
- **Locking:** B6-3; auto-lock in the session-key checks.
- **Export and restore:** C4-1 (the file decrypts outside the browser to identical accounts),
  C4-2, R-1 (encrypted restore through the UI, previous vault kept).
- **Import:** C5-1 (legacy `totp.json` through the UI).
- **Shortcut:** C6-2 (API level).
- **Failure recovery:** C2-6 (hard kill), C2-5 (damaged vault).
- **Secrets:** B6-2, C6-3.
- **Accounts:** B4-1 (partial).

## Genuine platform differences (not weakened, recorded)

| ID | Difference |
|---|---|
| C6-1 | Chromium puts a new extension in the extensions (puzzle) menu; the user pins it. Firefox honours `default_area: navbar` |
| C6-2 | Chromium reports the shortcut in the UI language ("Strg+Umschalttaste+2"); the check normalizes it. A real browser-level key press cannot be sent over the DevTools protocol; owner manual check M-8 |
| B3-real-4 | Chromium: trusted click through the DevTools protocol (browser-synthesized, real user activation), with the clipboard read back. Firefox: MANUAL (needs an OS mouse) |
| B3-real-2 | `action.openPopup()` does not grant `activeTab`, so the active-site highlight needs a real toolbar click on a web page: manual smoke test |
| R-3, C5-5 | Firefox keeps a pending replacement or import across an event-page suspension. On Chromium a worker stop locks, because the key lives only in memory; the keepalive prevents idle stops while unlocked. Planned: a dedicated check that shows the lock and that nothing is written |
| B6-4 | On Chromium a worker restart locks (session-key checks P6/P8); in Firefox the session survives an event-page suspension |

## Coverage of the 114 Firefox checks

20 ported, 3 covered by the session-key checks, 4 platform differences, 1 NOT_TESTED,
1 MANUAL (as in Firefox), 85 not yet ported. The B7 appearance matrix (font size × row height ×
theme) accounts for 37 of the 85, and the popup CSS is shared. **Porting the rest is the main
remaining B2 work** (see the table).

| Firefox ID | Firefox check (shortened) | Firefox 1.0 result | Chromium status | Note |
|---|---|---|---|---|
| B6-1 | fresh install: not initialized, setup shown, sensitive commands rejected | PASS | **PORTED: PASS** |  |
| B3-1 | popup layout with 1 account(s) | PASS | NOT YET |  |
| B3-25 | popup layout with 25 account(s) | PASS | NOT YET |  |
| B3-50 | popup layout with 50 account(s) | PASS | NOT YET |  |
| B3-100 | popup layout with 100 account(s) | PASS | NOT YET |  |
| B7-12px/auto/dark | appearance 12px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-12px/22/light | appearance 12px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-12px/25/auto | appearance 12px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-12px/30/custom | appearance 12px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-13px/auto/dark | appearance 13px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-13px/22/light | appearance 13px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-13px/25/auto | appearance 13px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-13px/30/custom | appearance 13px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-14px/auto/dark | appearance 14px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-14px/22/light | appearance 14px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-14px/25/auto | appearance 14px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-14px/30/custom | appearance 14px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-15px/auto/dark | appearance 15px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-15px/22/light | appearance 15px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-15px/25/auto | appearance 15px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-15px/30/custom | appearance 15px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-16px/auto/dark | appearance 16px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-16px/22/light | appearance 16px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-16px/25/auto | appearance 16px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-16px/30/custom | appearance 16px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-17px/auto/dark | appearance 17px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-17px/22/light | appearance 17px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-17px/25/auto | appearance 17px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-17px/30/custom | appearance 17px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-18px/auto/dark | appearance 18px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-18px/22/light | appearance 18px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-18px/25/auto | appearance 18px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-18px/30/custom | appearance 18px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-19px/auto/dark | appearance 19px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-19px/22/light | appearance 19px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-19px/25/auto | appearance 19px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-19px/30/custom | appearance 19px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-20px/auto/dark | appearance 20px/auto/dark with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-20px/22/light | appearance 20px/22/light with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-20px/25/auto | appearance 20px/25/auto with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-20px/30/custom | appearance 20px/30/custom with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-20px/22/custom-low-contrast | appearance 20px/22/custom-low-contrast with 100 accounts | PASS | NOT YET (partly: B7-light/dark) | font size × row height × theme matrix; the popup CSS is shared |
| B7-auto | theme auto follows live prefers-color-scheme changes | PASS | **PORTED: PASS** |  |
| B7-options | options: live preview, saved separately, hints, reset keeps behaviour settings | PASS | NOT YET |  |
| F1-1 | custom colors affect only the popup list and the preview, never the options page (auto, light,  | PASS | NOT YET |  |
| F1-2 | row height: effective height shown for every choice and in a note; equal results at a large fon | PASS | NOT YET |  |
| F2-1 | repeated appearance changes (text color, background, font size, row height, text color again) t | PASS | NOT YET |  |
| B8-1 | hover highlights the whole row (name/code/free space/icon, scrolled rows) in light/dark/auto, n | PASS | NOT YET |  |
| B8-2 | keyboard focus shows a visible inset outline without layout shift | PASS | NOT YET |  |
| B8-4 | keyboard only (issue #3, supporting evidence): first Tab lands on a row (list not a tab stop),  | PASS | **PORTED: PASS** |  |
| B8-5 | keyboard focus stays on the same entry when the codes refresh at a period boundary | PASS | NOT YET |  |
| B8-3 | prefers-reduced-motion disables the hover transition | PASS | NOT YET |  |
| B3-copy | click copies (writeText resolved), indicator shown and reset | PASS | **PORTED: PASS** |  |
| B6-2 | no secrets in responses, DOM or storage; key non-extractable | PASS | **PORTED: PASS** |  |
| B4-1 | create, edit, reorder, delete via options UI; stale revision rejected | PASS | **PORTED: PASS** | partial: create via the options UI; edit and delete; a stale revision is rejected |
| B5-1 | legacy preview via file upload; the preview persists nothing; apply offered (C5); malformed rej | PASS | NOT YET |  |
| B3-real-1 | real toolbar popup: 25 accounts, 25 px rows, within Firefox max 800×600 | PASS | **PORTED: PASS** |  |
| B3-real-2 | active-site highlight after a real toolbar click (activeTab) | PASS | NOT_TESTED | action.openPopup() does not grant activeTab, and the check needs a web page with a host; manual smoke test |
| B3-real-3 | real popup: list scrolls to the last account; footer stays visible | PASS | **PORTED: PASS** |  |
| B3-real-4a | real popup: script click without user activation is refused (error indicator) | PASS | NOT YET |  |
| B3-real-4 | real popup click-to-copy with a real mouse click | MANUAL | **PORTED: PASS** |  |
| B6-3 | lock wipes key and vault; popup shows locked view | PASS | **PORTED: PASS** |  |
| B6-4 | works after event page suspension and restart | PASS | COVERED (session-key checks) | chromium-check P6/P8: a worker restart locks (Chromium); Firefox keeps the session across an event-page suspension |
| B6-5 | auto-lock after 1 min: locked at the deadline; alarm wipes the idle session | PASS | COVERED (session-key checks) | chromium-check P4 (auto-lock 1 min, keepalive stops at the deadline) |
| C2-1 | setup via UI: 12+ characters, confirmation required, vault created and unlocked, inputs cleared | PASS | **PORTED: PASS** |  |
| C2-2 | popup unlock: wrong passwords rejected, storage.local byte-identical, correct password shows co | PASS | **PORTED: PASS** |  |
| C2-3 | unlock latency measured; 10M-iteration header fails without freezing the UI; oversized rejected | PASS | NOT YET |  |
| C2-4 | password change via UI locks at once; old key and old password dead; no rollback; new password  | PASS | NOT YET |  |
| C2-5 | damaged vault: recovery offered without writing; confirmation and correct password required; pr | PASS | **PORTED: PASS** |  |
| C2-5b | destroyed vault header (issue #8): options page and popup show the damaged message for the righ | PASS | NOT YET |  |
| C2-6 | after a hard kill and restart: locked, session storage empty, vault persists and unlocks | PASS | **PORTED: PASS** |  |
| C2-7-400 | kill 400 ms into a write burst: vault opens (directly or via confirmed restore), data consisten | PASS | NOT YET |  |
| C2-7-1200 | kill 1200 ms into a write burst: vault opens (directly or via confirmed restore), data consiste | PASS | NOT YET |  |
| C2-8-100 | kill 100 ms into a password change: exactly one password opens the intact vault | PASS | NOT YET |  |
| C2-8-350 | kill 350 ms into a password change: exactly one password opens the intact vault | PASS | NOT YET |  |
| C2-8-800 | kill 800 ms into a password change: exactly one password opens the intact vault | PASS | NOT YET |  |
| C2-9 | authentication scenarios 2-10: wrong passwords fail without writing, correct ones open, after l | PASS | NOT YET |  |
| C2-10 | repeated-derivation speedup is inside Firefox Web Crypto for byte-identical input; the app deri | PASS | PLATFORM DIFFERENCE | Firefox Web Crypto implementation detail; not a CTA behaviour |
| C3-1 | graceful browser restart: locked, no session state, every sensitive command rejected, popup ask | PASS | COVERED (session-key checks) | chromium-check P10 (browser restart: locked, vault kept) |
| C3-2 | auto-lock setting from the options page: shorter applies at once, longer does not extend withou | PASS | NOT YET |  |
| C3-3 | popup code refresh across a period boundary does not extend the session | PASS | NOT YET |  |
| C3-4 | optional idle lock | NOT_TESTED | NOT YET | optional idle lock: needs the optional idle permission granted in Chrome |
| C4-1 | encrypted export via the options UI: file downloaded, decrypts outside Firefox to identical acc | PASS | **PORTED: PASS** |  |
| C4-2 | export with a wrong master password or an invalid export password fails with an error and creat | PASS | **PORTED: PASS** |  |
| C4-3 | lock during an export (session ends while PBKDF2 runs): nothing returned, no file | PASS | NOT YET |  |
| C4-4 | after a browser restart, the file restores into a clean vault via the UI (Unicode file name) wi | PASS | NOT YET |  |
| F2-2 | restore check errors: wrong master password and wrong export password each have their own messa | PASS | NOT YET |  |
| R-1 | replace a populated vault via the UI (#25 V2): one check with both passwords; preview with coun | PASS | **PORTED: PASS** |  |
| F3-3 | replacement flow (#25 V2): after the check the preview is in view with the focus on its heading | PASS | NOT YET |  |
| R-3 | pending replacement in real Firefox (#25 V2): survives an event page suspension; a lock removes | PASS | PLATFORM DIFFERENCE | Firefox keeps a pending replacement across an event-page suspension. On Chromium a worker stop locks (key only in memory), which drops the pending replacement; the keepalive prevents idle stops while unlocked. To be shown by a dedicated check |
| P-1 | previous vault state (#25 V2 §7): master password once, one modal dialog per action (alertdialo | PASS | NOT YET |  |
| UX | #25 polish: the green "backup verified" message after a check is cleared when the form changes  | PASS | NOT YET |  |
| R-2 | hard Firefox termination at the write boundaries of a replacement (after the kept copy, after t | PASS | NOT YET |  |
| C4-5 | restore refused into a non-empty vault; a modified encrypted export fails authentication; nothi | PASS | NOT YET |  |
| C4-6 | empty vault and 1,000-account vault: export and restore round trip identical | PASS | NOT YET |  |
| C4-7 | plaintext export only after warning + confirmation, complete and versioned; lossy totp.json ref | PASS | NOT YET |  |
| C4-9 | restore requires the fresh destination master password; lock during the restore or a locked ses | PASS | NOT YET |  |
| C4-8 | native save dialog, cancelling it and download failures (OS dialog; Firefox download panel) | MANUAL | MANUAL | native save dialog (as in Firefox) |
| C5-1 | import via the options UI: preview, replacement name for the unnamed entry, apply appends exact | PASS | **PORTED: PASS** |  |
| C5-6 | import result: skipped entries counted in the message and listed with their reasons; the messag | PASS | NOT YET |  |
| C5-2 | cancel after the preview: nothing written; the cancelled preview can no longer be applied | PASS | NOT YET |  |
| C5-3 | vault changed between preview and apply: conflict shown, nothing imported, a new preview is req | PASS | NOT YET |  |
| C5-4 | import needs the fresh master password (wrong or missing password: error, nothing written, prev | PASS | NOT YET |  |
| C5-5 | event page suspended between preview and apply: the import succeeds (no false conflict); exactl | PASS | PLATFORM DIFFERENCE | same as R-3 for a pending import: a worker stop locks on Chromium; the keepalive prevents idle stops while unlocked. To be shown by a dedicated check |
| T-1 | options tabs: opens on "2FA-Einträge"; tablist/tab/tabpanel roles, aria-selected, aria-controls | PASS | NOT YET |  |
| T-2 | options tabs by keyboard: arrow keys, Home and End select and focus tabs (wrapping), focus visi | NOT_TESTED | NOT YET |  |
| T-3 | options tabs: the selected tab stays after a reload, a saved setting and an error; the messages | PASS | NOT YET |  |
| T-6 | popup sorting is in General → Behaviour (not in Appearance); a change is saved and confirmed in | PASS | NOT YET |  |
| T-4 | options tabs: unsaved, non-secret input is kept across tab switches; password fields of a tab a | PASS | NOT YET |  |
| T-5 | options tabs at 1024, 1280 and 1920 px width and 100/150/200 % zoom: no horizontal overflow, ta | PASS | NOT YET |  |
| F3-1 | account rows with websites, long URLs and long names: the four actions stay on one line and rig | PASS | NOT YET |  |
| C6-1 | toolbar button placed in the navigation toolbar by default (issue #6, supporting evidence) | PASS | PLATFORM DIFFERENCE | Chromium puts a new extension in the extensions (puzzle) menu; the user pins it. Firefox honours default_area navbar. Covered by the manual steps (pin once) |
| C6-2 | default shortcut Ctrl+Shift+2 registered for the popup; no Firefox shortcut, menu access key (U | PASS | **PORTED: PASS** |  |
| C6-3 | after all flows of the run: no synthetic secret or password in storage.local or storage.session | PASS | **PORTED: PASS** |  |
