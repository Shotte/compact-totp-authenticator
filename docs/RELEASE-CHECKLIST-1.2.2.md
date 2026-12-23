# Release candidate checklist 1.2.2

Status: **open; candidate built, signed and verified; desktop popup checks passed (RC-3 in Firefox only), S24 checks passed.** RC-3 in Chrome and Edge is `not_tested`. Manual checks on the 1.2.2 candidate, in addition to the
automated suites. Use a disposable profile and synthetic accounts only. Record browser version,
candidate commit and result per row; a check that did not run stays `not_tested`.

Visible Windows runs need the owner's go-ahead. Signing, tagging, publication and store submission
need separate approval.

## Candidate

Source: `main` merge commit `c35e4a1e4b59d8c6c2ee7221e910fba23c5c8c9b` (PR #165), clean checkout.

| Package | Version | SHA-256 |
|---|---|---|
| Firefox, AMO unlisted: `compact_totp_authenticator-1.2.1.90.xpi`, 357,313 bytes | 1.2.1.90 | `1413b9b4d625463c7d5c1c9cb9f55e8ea9ceca8b5efca6d20de7d3947d3d59a5` |
| Android test build, AMO unlisted, own add-on ID: `feae06850b60468da691-1.2.1.9.xpi`, 357,342 bytes | 1.2.1.9 | `fb5052cfd2409abd6f904913ea47474f5e7716554563be8f8e9b9e2a560c6c6d` |
| Chrome and Edge, unsigned `chromium.zip` (candidate only, not for the stores) | 1.2.1 | `0a423146b54d0808b509d3c2df8e17c9123d2ea5650b940c665be7077e283795` |

## Completed checks (2026-12-23)

Headless Firefox 162.0.2 on Windows, throwaway profiles, synthetic data.

| Check | Result |
|---|---|
| Firefox XPI against the prepared source (`scripts/verify-signed.mjs`) | PASS, 6/6; ID `{f587432b-b553-483e-b08d-4feac6378113}`, no `update_url` |
| Android test XPI against the prepared source | PASS: 56 of 57 files byte-identical, `manifest.json` equal as parsed JSON (AMO changes its formatting), only AMO signature files added; ID `{51e386f1-3428-4a4a-9485-4ce1605e9c78}`, no `update_url` |
| Signatures, checked by Firefox with signature enforcement on | PASS for both XPIs (`signedState` 2) |
| Signed update 1.2.1 → 1.2.1.90 from file (`test/browser/update-test.mjs --via-file`) | PASS: U-1 to U-9, U-S1 and U-signed. This headless run cannot cover U-S2 and U-S3; see the next two rows. [Results](evidence/1.2.2-rc/update-results-1.2.1-1.2.1.90-via-file.json) |
| U-S2, real key event after the signed update, default shortcut (visible Firefox 162.0.2) | PASS: Ctrl+Shift+2 opens the toolbar popup and nothing else. [Results](evidence/1.2.2-rc/update-results-default-shortcut-visible.json) |
| U-S3, real key event after the signed update, custom shortcut Ctrl+Shift+9 set on 1.2.1 (visible Firefox 162.0.2) | PASS: Ctrl+Shift+9 stays active after the update and a restart and opens the popup; Ctrl+Shift+2 no longer opens it. [Results](evidence/1.2.2-rc/update-results-custom-shortcut.json) |

U-S2 and U-S3 ran in two visible runs of `update-test.mjs` (the second with `--custom-shortcut Ctrl+Shift+9`),
because 1.2.1 and the candidate have the same default shortcut and the default run cannot test a replaced one.
The script sent native Windows key events to the test browser, with the German and the US layout; nobody pressed
the keys by hand. All other checks of both runs passed too.

## Desktop: real toolbar popup

Run RC-1 and RC-2 in Firefox, Chrome and Edge, starting each scan from the CTA toolbar icon. Set
the preferred scan method in Settings to "Always ask" and choose "Paste a link", or capture a synthetic
QR code from the screen.

| ID | Check | Expected | Firefox | Chrome | Edge |
|---|---|---|---|---|---|
| RC-1 | #84, tab reuse: one settings tab open, nothing typed. From another tab, start a scan. Cancel it, go back to the other tab and scan again. | Both scans use the open settings tab, which comes to the front. No second settings tab. | PASS | PASS | PASS |
| RC-2a | #84, protected tab: type a name in the manual form, do not save. Start a scan from another tab. | The scan opens a separate tab. The typed name is still in the first tab. | PASS | PASS | PASS |
| RC-2b | #84, protected tab: check an encrypted backup and open "Replace the whole vault with this backup instead …", do not confirm. Start a scan from another tab. | The scan opens a separate tab. The replacement preview is unchanged. Cancel it; the vault is unchanged. | PASS | PASS | PASS |
| RC-3 | #140, saved height: save a large list height, make the browser window lower than 600 px, drag the grip down against the limit, close the popup, enlarge the window, reopen. | The large height returns. | PASS | `not_tested` | `not_tested` |

Firefox run (2026-12-23): Firefox 162.0.2 on Windows, candidate commit `c35e4a1`, prepared 1.2.1.90 source
(same files as the signed XPI), 30 synthetic accounts. The owner did every toolbar, popup and grip action;
the script prepared each state (typed name, replacement preview, window size) and measured the result.
RC-3: list height 565 px in the 900 px window, 415 px in the 450 px window with the list scrolling and the
grip visible, 565 px again afterwards; the saved value stayed 559. [Results](evidence/1.2.2-rc/rc-firefox.json)

Chrome and Edge runs (2026-12-23): Chrome 159.0.8154.113 and Edge 159.0.4402.72 on Windows, the candidate's
unpacked Chromium package, same method, RC-1 and RC-2 only. RC-3 was planned for Firefox only.
Results: [Chrome](evidence/1.2.2-rc/rc-chrome.json), [Edge](evidence/1.2.2-rc/rc-edge.json). A first Edge
run stopped during setup, before any check: the test launcher took the first extension it found, most likely
one built into Edge. The rerun used the launcher from PR #150, which matches the manifest; CTA was unchanged.

## Android device (S24)

| ID | Check | Expected | Result |
|---|---|---|---|
| RC-4 | #140: open the popup and Settings → Appearance. | No grip, no "Popup size" and no "Columns" setting; the code list behaves as in 1.2.1. | PASS |
| RC-5a | #84: with a settings tab open and nothing typed, start a scan from another tab. | The scan reuses the open settings tab. | PASS |
| RC-5b | #84: type text in the manual form, do not save, and start a scan from another tab. | A new tab opens and the text stays in the first tab. | PASS |

S24 run (reported 2026-12-23): the owner tested by hand on the S24 with the signed test build 1.2.1.9
(`fb5052cf…6c6d`, see Candidate) and reported PASS for RC-4, RC-5a and RC-5b. The Android and Firefox versions
were not reported; there is no script log for this run.

RC-3 and RC-4 are the checks left open when PR #141 was merged; #84 and #140 were closed on 2026-12-23.
RC-1, RC-2, RC-5a and RC-5b belong to #84.
