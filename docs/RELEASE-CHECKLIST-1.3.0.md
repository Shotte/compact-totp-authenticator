# Release checklist 1.3.0

Status: **accepted; 1.3.0 published on 2026-12-28** ([record](evidence/1.3.0/RELEASE-1.3.0.md)). Chrome and Edge are public too. The signed candidate 1.2.2.90 / 1.2.2.18 (`bfccafa`) is **superseded and not releasable**: it used one password for the device and the shared
vault (owner decision of 2026-12-27, #24). The accepted signed candidate is 1.2.2.92 with the S24 test build 1.2.2.20 (`7afce6f`). Manual checks for 1.3.0, in addition to the automated suites.
Use a disposable profile and synthetic accounts only. Record browser version, commit and result per row; a
check that did not run stays `not_tested`. More rows follow with the candidate and with synchronization (#24).

Visible Windows runs need the owner's go-ahead. Signing, tagging, publication and store submission
need separate approval.

| ID | Check | Expected | Result |
|---|---|---|---|
| RC-1 | Screen reader, Vault tab (PR #173): switch to the tab, import, export, check a backup. | Tab, headings, fields and status messages are announced; every step can be completed. | PASS on 2026-12-28 (owner), Windows Narrator, Firefox desktop with the signed candidate 1.2.2.92 (`7afce6f`): tab name and selection, headings, field names, export with one mismatch and then corrected, backup check with a wrong and then the right export password. Import into the vault was cancelled at the preview |
| RC-2 | Screen reader, password forms (PR #176): popup unlock, setup, password change, export and backup check, each with one refused entry. | The eye button announces its name and state; the message at the field is announced. | PASS on 2026-12-28 (owner), Windows Narrator, Firefox desktop with the signed candidate 1.2.2.92 (`7afce6f`): setup, popup unlock, local password change, export and backup check, each with one refused entry; eye button checked at setup and in the popup |
| RC-3 | Desktop, setup form by hand (PR #176): password too short, then two different passwords. | A message at the field gives the reason; the entries stay for correcting. | PASS on 2026-12-27 (owner), signed candidate 1.2.2.90 and test build 1.2.2.18 (`bfccafa`), PC |
| RC-4 | S24, empty password fields (#177, PR #180): tap the button with an empty field in Settings unlock, popup unlock and backup check, keyboard open. | "Please fill in this field." at the field (popup: in the status line); other entries stay. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`) |
| RC-5 | Shared vault, Firefox desktop by hand (#24, PR #182): real permission prompt, create, connect with preview, review list, disconnect. | As in the PR; no request before the consent. | PASS on 2026-12-26 (owner), commit `7800387`, Nextcloud test account |
| RC-6 | Shared vault, S24 (#24, PR #182): connect to the desktop's vault, codes in airplane mode, changes in both directions, offline deletion. | Codes appear at once; no entry lost or brought back. | PASS on 2026-12-26 (owner), commit `7800387`, test build 1.2.2.13 |
| RC-8 | Automatic sync, PC and S24 (#24, PR #182), without "Sync now": change on each side; change offline, then reconnect; Firefox on the S24 in the background for some minutes. | The change is on the other device within about 30 seconds of opening CTA there, unlocked with its password. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`). Found: the list was not renewed while a new entry was being typed; corrected afterwards, see RC-15 |
| RC-9 | Popup notice, PC and S24: create a conflict, open the popup, use the button. | The number is right; the button leads to the list; the notice stays until the last conflict is decided. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`) |
| RC-10 | Conflict choices, PC and S24: one deletion conflict (restore, and once keep deleted) and one with two edits; look at the second device after its sync. | Both devices show what the chosen text said. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`) |
| RC-11 | Screenshots, desktop, German and English ([SCREENSHOTS-1.3.0.md](SCREENSHOTS-1.3.0.md)): every Settings tab, the real toolbar popup with one and two columns, connected shared vault, conflict notice, both kinds of conflict. | Complete set with commit, browser, platform and locale; no password, QR code or private address in it. | **PASS** on 2026-12-28 for the code of the accepted candidate `7afce6f`: 114 images from the visible run, reviewed, checksums confirmed. Retake after a UI change |
| RC-12 | Screenshots, S24: popup and Vault tab. | As RC-11; the line with the server address is not in the image. | **PASS** on 2026-12-28: taken by the owner on the S24, the popup on 2026-12-27 with the signed test build 1.2.2.17 (`6bcf5af`), the Vault tab in German and English on 2026-12-28 with 1.2.2.20 (`7afce6f`, two passwords); each image reviewed: test accounts only, no server address, user name or notification text. Store images are cropped ([SCREENSHOTS-1.3.0.md](SCREENSHOTS-1.3.0.md)). |
| RC-13 | Texts for the release: privacy policy, AMO listing, Chrome and Edge descriptions. | "No network access" is gone from the Firefox texts; sync is named for Firefox only. | Final drafts presented to the owner on 2026-12-28, checked against the code of `7afce6f`. The owner approved the German and English copy at `c281738` as the source for the other six AMO languages; these are translated ([AMO-LISTING-1.3.0-TRANSLATIONS.md](AMO-LISTING-1.3.0-TRANSLATIONS.md)), without a native speaker's review. **Done** on 2026-12-28: approved by the owner; texts, images and the privacy policy (English, German) are public on AMO, the Chrome and Edge texts are submitted |
| RC-14 | Permission after a cancelled setup, S24 (#24, PR #182), without an existing connection: set up to connect, grant access, cancel in the preview, set up again and finish. | Firefox asks for access again on the second attempt. | PASS on 2026-12-26 (owner), signed test build 1.2.2.15 (`a809bc0`) |
| RC-15 | Corrections after that run, S24 and PC (PR #182): type a new entry with an invalid key and save, use the eye button; meanwhile add an entry on the other device. | The key stays, masked, with a message at the field; the eye shows it; the other entry appears in the list while typing. | PASS on 2026-12-27 (owner), PC and S24: list refresh with 1.2.2.17 (`6bcf5af`), the kept input, the message at the field and the eye button with the signed candidate 1.2.2.90 and test build 1.2.2.18 (`bfccafa`) |
| RC-16 | Manual order, PC and S24 (PR #182), sorting set to manual: move an entry with the arrow buttons on the PC, another one on the S24, then add an entry; one move while the S24 is offline. | Both devices show the same order in Settings and popup; the new entry is at the end; nothing is missing or twice. | PASS on 2026-12-27 (owner), signed test build 1.2.2.17 (`6bcf5af`): a move on either device gave the same order on the other; after the S24 was offline, both showed the moved entry at its new place and the new entry at the end, nothing missing or twice |
| RC-17 | *Superseded.* Changing the one shared master password, PC and S24. | See RC-21 to RC-25. | Worked as designed on 2026-12-27 (owner), signed candidate 1.2.2.90 and test build 1.2.2.18 (`bfccafa`); the design (one password after connecting) was rejected and replaced |
| RC-18 | Popup notice, S24 or PC: withdraw the server permission in the add-on settings, open the popup, use the button, then "Sync now". | The notice appears within about 30 seconds and stays; the browser asks for the permission again; the notice goes away. | PASS on 2026-12-27 (owner), signed candidate 1.2.2.90 and test build 1.2.2.18 (`bfccafa`), PC |
| RC-19 | Feedback of account editing, PC and S24 with the keyboard open: edit an entry in a long list with only spaces as the name, then with a valid name; move it, mark it as a favorite, delete one. | The error stands at the field above the keyboard; the result stands in the entry's row without scrolling; the page does not jump. | PASS on 2026-12-27 (owner), signed candidate 1.2.2.90 and test build 1.2.2.18 (`bfccafa`), PC and S24 |
| RC-20 | Screen reader for RC-19 and RC-24. | The notice, the error at the field and the result are announced once; the focus stays at the entry. | PASS on 2026-12-28 (owner), Windows Narrator, Firefox desktop with the signed candidate 1.2.2.92 (`7afce6f`): empty name refused at the field, renaming, moving, favorite, wrong shared vault password, popup notice after a refused login: each announced once. The button of the notice opens the Vault tab, where the refused login is announced. Deleting an entry was not part of the run |
| RC-7 | Update from 1.2.2 to the 1.3.0 candidate with a filled vault, Firefox desktop. | Vault, codes and settings survive; no new prompt. | PASS on 2026-12-28 (owner), signed candidate 1.2.2.92 (`7afce6f`), PC: 1.2.2 to 1.2.2.92, 10 entries kept, installed version and signature confirmed in the profile. Before that on 2026-12-27 with the superseded 1.2.2.90 |
| RC-21 | Two passwords, migration, S24: update the connected test build 1.2.2.18, unlock, sync. | Opens with the password used before (there also the shared one); all entries there; sync goes on without a question. | PASS on 2026-12-28 (owner), signed candidate 1.2.2.92 (PC) and test build 1.2.2.20 (S24), `7afce6f`; automated: unit tests with vaults of the old layout, and once in Firefox with data written by `bfccafa` |
| RC-22 | Two passwords, connecting, PC (the profile of RC-7, own local password): connect to the shared vault with the shared password, look at the preview, connect; lock and unlock the PC, also try the shared password. | The PC still opens with its own local password and refuses the shared one; the S24 opens as before; both have all entries. | PASS on 2026-12-28 (owner), signed candidate 1.2.2.92 (PC) and test build 1.2.2.20 (S24), `7afce6f`; automated: SV-06, V-password |
| RC-23 | S24: change the local password to a third one, try the previous one, unlock with the new one; then add one entry on each device. | The S24 opens only with its new local password, the PC with its unchanged one; both entries arrive without a question. From here on three distinct passwords are in use. | PASS on 2026-12-28 (owner), signed candidate 1.2.2.92 (PC) and test build 1.2.2.20 (S24), `7afce6f`; automated: SV-27 |
| RC-24 | Shared password change on the PC (Vault tab): enter as current shared password first a wrong one, then the PC's local one, then the right one. S24 offline meanwhile, unlock, add an entry; back online, popup notice, enter the new shared password once wrong and once right. | On the PC the two wrong entries are refused at the field and change nothing. Both local passwords stay valid; the wrong entry on the S24 is explained at the field and changes nothing; the offline entry is on both devices afterwards. | PASS on 2026-12-28 (owner), signed candidate 1.2.2.92 (PC) and test build 1.2.2.20 (S24), `7afce6f`; automated: SV-25, V-password, V-password-phone |
| RC-25 | Interrupted shared password change, PC: change it again; a test script takes Firefox offline as soon as the server has stored the file. Lock, unlock, go online again, "Sync now". Then enter the new password on the S24. | CTA says that the outcome is not certain and claims no success; the PC opens with its local password while offline; after the sync the change is finished without another entry; the S24 asks once; no entry lost. | PASS on 2026-12-28 (owner), signed candidate 1.2.2.92 (PC) and test build 1.2.2.20 (S24), `7afce6f`. The log of the test script shows the interruption after the server's successful answer to the write, 146 s offline; automated: SV-28 and unit tests for every step |

Manual results already recorded for these changes: PR #173 and PR #176 (desktop and S24).

## Open items for 1.3.0

| Item | Next step |
|---|---|
| #166 backups above 1,000 entries | Done: PR #179 merged, issue closed |
| #177 empty password fields | PR #180 merged, RC-4 passed; the owner decides on closing the issue |
| #24 shared vault | PR #182 merged on 2026-12-28 (`be47a48`); RC-7 and RC-21 to RC-25 passed with 1.2.2.92 and 1.2.2.20. Shipped in 1.3.0; the owner decides on closing the issue |
| Six languages without native review | Shipped as reviewed drafts, as in 1.2.x; corrections welcome in #158 |

## Store updates to 1.3.0

| Item | Status and next step |
|---|---|
| Installed Chrome update 1.2.2 to 1.3.0 | PASS on 2026-12-29 (agent; the owner added 1.2.2 from the store), 8/8, synthetic data ([record](evidence/1.3.0/RELEASE-1.3.0.md)) |
| Installed Edge update 1.2.2 to 1.3.0 | `not_tested`; the store no longer serves 1.2.2. For the next version, install the old one before the store switches |
| AMO update 1.2.2 to 1.3.0 on the S24 | `not_tested` |
| AMO update 1.2.2 to 1.3.0, Firefox desktop | PASS on 2026-12-28 (agent), 10/10, headless, synthetic data ([record](evidence/1.3.0/RELEASE-1.3.0.md)) |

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
