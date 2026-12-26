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

Manual results already recorded for these changes: PR #173 and PR #176 (desktop and S24).
