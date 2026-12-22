# Release candidate checklist 1.2.2

Status: **open; no candidate built yet.** Manual checks on the 1.2.2 candidate, in addition to the
automated suites. Use a disposable profile and synthetic accounts only. Record browser version,
candidate commit and result per row; a check that did not run stays `not_tested`.

Visible Windows runs need the owner's go-ahead. Signing, tagging, publication and store submission
need separate approval.

## Desktop: real toolbar popup

Run RC-1 and RC-2 in Firefox, Chrome and Edge, starting each scan from the CTA toolbar icon. Set
the preferred scan method in Settings to "Always ask" and choose "Paste a link", or capture a synthetic
QR code from the screen.

| ID | Check | Expected | Firefox | Chrome | Edge |
|---|---|---|---|---|---|
| RC-1 | #84, tab reuse: one settings tab open, nothing typed. From another tab, start a scan. Cancel it, go back to the other tab and scan again. | Both scans use the open settings tab, which comes to the front. No second settings tab. | `not_tested` | `not_tested` | `not_tested` |
| RC-2a | #84, protected tab: type a name in the manual form, do not save. Start a scan from another tab. | The scan opens a separate tab. The typed name is still in the first tab. | `not_tested` | `not_tested` | `not_tested` |
| RC-2b | #84, protected tab: check an encrypted backup and open "Replace the whole vault with this backup instead …", do not confirm. Start a scan from another tab. | The scan opens a separate tab. The replacement preview is unchanged. Cancel it; the vault is unchanged. | `not_tested` | `not_tested` | `not_tested` |
| RC-3 | #140, saved height: save a large list height, make the browser window lower than 600 px, drag the grip down against the limit, close the popup, enlarge the window, reopen. | The large height returns. | `not_tested` | `not_tested` | `not_tested` |

## Android device (S24)

| ID | Check | Expected | Result |
|---|---|---|---|
| RC-4 | #140: open the popup and Settings → Appearance. | No grip, no "Popup size" and no "Columns" setting; the code list behaves as in 1.2.1. | `not_tested` |
| RC-5 | #84: with a settings tab open and nothing typed, start a scan; then repeat with typed text in the manual form. | First scan reuses the tab; the second opens a new tab and the text stays. | `not_tested` |

RC-3 and RC-4 are the checks left open when PR #141 was merged; #140 stays open until they are done.
RC-1, RC-2 and RC-5 belong to #84.
