# Release checklist 1.3.0

Status: **open; no candidate built yet.** Manual checks for 1.3.0, in addition to the automated suites.
Use a disposable profile and synthetic accounts only. Record browser version, commit and result per row; a
check that did not run stays `not_tested`. More rows follow with the candidate and with synchronization (#24).

Visible Windows runs need the owner's go-ahead. Signing, tagging, publication and store submission
need separate approval.

| ID | Check | Expected | Result |
|---|---|---|---|
| RC-1 | Screen reader, Vault tab (PR #173): switch to the tab, import, export, check a backup. | Tab, headings, fields and status messages are announced; every step can be completed. | `not_tested` |
| RC-2 | Screen reader, password forms (PR #176): popup unlock, setup, password change, export and backup check, each with one refused entry. | The eye button announces its name and state; the message at the field is announced. | `not_tested` |
| RC-3 | Desktop, setup form by hand (PR #176): password too short, then two different passwords. | A message at the field gives the reason; the entries stay for correcting. | `not_tested` by hand; covered by automated tests |
| RC-4 | S24, empty password fields (#177, PR #180): tap the button with an empty field in Settings unlock, popup unlock and backup check, keyboard open. | "Please fill in this field." at the field (popup: in the status line); other entries stay. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`) |
| RC-5 | Shared vault, Firefox desktop by hand (#24, PR #182): real permission prompt, create, connect with preview, review list, disconnect. | As in the PR; no request before the consent. | PASS on 2026-12-26 (owner), commit `7800387`, Nextcloud test account |
| RC-6 | Shared vault, S24 (#24, PR #182): connect to the desktop's vault, codes in airplane mode, changes in both directions, offline deletion. | Codes appear at once; no entry lost or brought back. | PASS on 2026-12-26 (owner), commit `7800387`, test build 1.2.2.13 |
| RC-8 | Automatic sync, PC and S24 (#24, PR #182), without "Sync now": change on each side; change offline, then reconnect; Firefox on the S24 in the background for some minutes. | The change is on the other device within about 30 seconds of opening CTA there, unlocked with the master password. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`). Found: the list was not renewed while a new entry was being typed; corrected afterwards, see RC-15 |
| RC-9 | Popup notice, PC and S24: create a conflict, open the popup, use the button. | The number is right; the button leads to the list; the notice stays until the last conflict is decided. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`) |
| RC-10 | Conflict choices, PC and S24: one deletion conflict (restore, and once keep deleted) and one with two edits; look at the second device after its sync. | Both devices show what the chosen text said. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`) |
| RC-11 | Screenshots, desktop, German and English ([SCREENSHOTS-1.3.0.md](SCREENSHOTS-1.3.0.md)): every Settings tab, the real toolbar popup with one and two columns, connected shared vault, conflict notice, both kinds of conflict. | Complete set with commit, browser, platform and locale; no password, QR code or private address in it. | **PASS** for the code of `1901bd1` (2026-12-26): 114 images, each one reviewed; the six views of the "2FA entries" tab retaken for `925a650`. Retake after a UI change |
| RC-12 | Screenshots, S24: popup and Vault tab. | As RC-11; the line with the server address is not in the image. | **PASS** on 2026-12-27: taken by the owner with the signed test build 1.2.2.17 (`6bcf5af`), each image reviewed: test accounts only, no server address, user name or notification text. Store images are cropped ([SCREENSHOTS-1.3.0.md](SCREENSHOTS-1.3.0.md)) |
| RC-13 | Texts for the release: privacy policy, AMO listing, Chrome and Edge descriptions. | "No network access" is gone from the Firefox texts; sync is named for Firefox only. | Drafts for review, privacy policy included ([PRIVACY-1.3.0.md](PRIVACY-1.3.0.md)). It replaces PRIVACY.md with the version PR |
| RC-14 | Permission after a cancelled setup, S24 (#24, PR #182), without an existing connection: set up to connect, grant access, cancel in the preview, set up again and finish. | Firefox asks for access again on the second attempt. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`) |
| RC-15 | Corrections after that run, S24 and PC (PR #182): type a new entry with an invalid key and save, use the eye button; meanwhile add an entry on the other device. | The key stays, masked, with a message at the field; the eye shows it; the other entry appears in the list while typing. | **Partly confirmed** on 2026-12-27 (owner), signed test build 1.2.2.17 (`6bcf5af`), PC and S24. Confirmed: with the form open, a new entry from the other device appeared in the list, in both directions; the S24 refused `ABCD9999` as invalid Base32. Unconfirmed by hand: the unfinished input stayed; the message stood at the field; the eye showed the retained key. All three are automated on desktop |
| RC-16 | Manual order, PC and S24 (PR #182), sorting set to manual: move an entry with the arrow buttons on the PC, another one on the S24, then add an entry; one move while the S24 is offline. | Both devices show the same order in Settings and popup; the new entry is at the end; nothing is missing or twice. | PASS on 2026-12-27 (owner), signed test build 1.2.2.17 (`6bcf5af`): a move on either device gave the same order on the other; after the S24 was offline, both showed the moved entry at its new place and the new entry at the end, nothing missing or twice |
| RC-17 | Changing the shared master password, PC and S24 (#24, PR #182): change it on the PC in the Security tab; add an entry on the S24 while it is offline; open the S24 popup, use the notice, enter the new password once wrong and once right. Then lock and unlock both. | The S24 opens with its previous password until then; the notice stays until the new one is entered; the wrong entry is explained at the field; both devices then have all entries and open only with the new password. | `not_tested` by hand; automated: SV-25, V-password |
| RC-18 | Popup notice, S24 or PC: withdraw the server permission in the add-on settings, open the popup, use the button, then "Sync now". | The notice appears within about 30 seconds and stays; the browser asks for the permission again; the notice goes away. | `not_tested` by hand; automated: SV-26 |
| RC-19 | Feedback of account editing, PC and S24 with the keyboard open: edit an entry in a long list with only spaces as the name, then with a valid name; move it, mark it as a favorite, delete one. | The error stands at the field above the keyboard; the result stands in the entry's row without scrolling; the page does not jump. | `not_tested` by hand; automated: B4-2 to B4-5, M-edit |
| RC-20 | Screen reader for RC-17 and RC-19. | The notice, the error at the field and the result are announced once; the focus stays at the entry. | `not_tested` |
| RC-7 | Update from 1.2.2 to the 1.3.0 candidate with a filled vault, Firefox desktop. | Vault, codes and settings survive; no new prompt. | `not_tested` until a candidate exists |

Manual results already recorded for these changes: PR #173 and PR #176 (desktop and S24).

## Open items for 1.3.0

| Item | Next step |
|---|---|
| #166 backups above 1,000 entries | Done: PR #179 merged, issue closed |
| #177 empty password fields | PR #180 merged, RC-4 passed; the owner decides on closing the issue |
| #24 shared vault | Merge decision for PR #182 (pilot); open by hand: three details of RC-15, RC-17 to RC-19. The password-change workflow awaits the owner's review. Before a release: public privacy policy, store texts and data declaration |
| Six languages without native review | Shipped as reviewed drafts, as in 1.2.x; corrections welcome in #158 |

## Carried over from 1.2.2

| Item | Status and next step |
|---|---|
| Installed Chrome update to 1.2.2 | `not_tested`; compare version and vault in an installed copy when convenient |
| Installed Edge update to 1.2.2 | `not_tested`; same |
| AMO update on the S24 | `not_tested`; check the version in the add-on list and that the vault opens |

## Open issues outside 1.3.0

| Issue | Reason for deferral and next step |
|---|---|
| #143, #144, #146 | Deferred by owner decision |
| #46 arrow keys in the popup | Shipped in 1.2.0. Open: real keys on Linux, screen reader. RC-1 and RC-2 are the occasion for the screen reader part |
| #105 further formats | Shipped in 1.2.0. Open: a real import into one third-party app chosen by the owner |
| #130 stale setup tab | Not reachable through the visible UI; fix when the setup view changes |
| #145 Android coverage | Remaining device scenarios; the S24 session for RC-4 and RC-6 can cover some |
| #158 localization | Needs native speakers |
| #31, #75, #115, #126, #135, #138 CI failures without a known cause | Diagnostics are in place. Each new occurrence is recorded in its issue. A recurrence of #135 blocks the release until explained |
| #128 Android emulator crash (exit code 139) | Rerun and record. Possible improvement: stop at once when the emulator is gone |
