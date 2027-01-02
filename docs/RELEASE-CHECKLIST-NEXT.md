# Release checklist for the next version (shared vault in Chrome and Edge)

Status: **in preparation.** The version number is open. Disposable profiles and synthetic accounts only. A check that did not run stays `not_tested`.
Signing, merging, tagging, store submission and publication each need their own approval.

## 1. Short acceptance of the permission fix

Why again: the manual sessions on Windows and the S24 and the eight-hour run used `bacb4ad`. The fix (`c5cbfeb`) came later: access to an
unrelated server no longer ends a sync pause. CI covers it in Chrome and Edge with a real restart and prompt (RV-03, RV-07, RV-08).

**Candidate:** commit `18818ed46c5586ad74ca2e74c5a5d6efaa62e0c9` for all packages. Chromium package unsigned; Firefox `1.3.0.90` and the S24
test build `1.2.2.22` (own add-on ID) signed unlisted, approved by the owner on 2027-01-02 for testing only. Firefox was planned as `1.2.2.93`, but the
source already carries 1.3.0 and a lower number cannot be prepared or tested as an update. These numbers do not decide the release version.

### Windows, `dev-win11`, Chrome and Edge (by the agent, real browser prompts, simulated server)

| ID | Step | Expected | Result |
|---|---|---|---|
| NA-1 | Load the package, connect, accept the browser's prompt, one edit each way | Both edits arrive | `not_tested` |
| NA-2 | Withdraw the access on the extension's details page, edit an entry, "Sync now" | Paused, no request, codes work | `not_tested` |
| NA-3 | Restart the browser, unlock, give access to another server, "Sync now" | Still paused, no request, also if the browser brought the access back | `not_tested` |
| NA-4 | "Allow server access again": cancel, then agree | Paused after cancelling; after agreeing the waiting edit arrives | `not_tested` |

For NA-3 the test script lets CTA ask for the other server: entering it on the details page alone did not activate it in Chrome 159.

### Windows, `dev-win11`, Firefox with the signed candidate (by the agent)

| ID | Step | Expected | Result |
|---|---|---|---|
| NF-1 | Update a connected profile from the public 1.3.0 to the signed `1.3.0.90`, "Sync now" | Syncs without a question | `not_tested` |
| NF-2 | Withdraw the server's access in the add-on's permissions, restart, "Sync now" | Paused, no request | `not_tested` |
| NF-3 | "Allow server access again", accept Firefox's prompt | Syncs; note the prompt's text | `not_tested` |

### S24 (five short steps, by the owner)

Firefox for Android offers no switch for an unrelated server, so this session checks the changed code around the pause, not that case itself.

| ID | Step | Expected | Result |
|---|---|---|---|
| NS-1 | Install the signed `1.2.2.22` over `1.2.2.21`, unlock, "Sync now" | Version shown, all entries there, syncs without a question | `not_tested` |
| NS-2 | Turn off the server's access in Firefox's permissions for the add-on, "Sync now" in CTA | Paused, "Allow server access again" is shown, codes work | `not_tested` |
| NS-3 | Close and reopen Firefox, unlock, "Sync now" | Still paused | `not_tested` |
| NS-4 | "Allow server access again", agree; **note whether Firefox shows a prompt of its own** | Syncs only after agreeing | `not_tested` |
| NS-5 | Withdraw the access as in NS-2, "Sync now", lock CTA, give the access back in Firefox's permissions, unlock, "Sync now" | Paused at first; then syncs without a question of CTA | `not_tested` |

A deviation stops the session. NS-4 also closes the point left open on 2027-01-02, whether Firefox asks on the S24.

## 2. Texts and images

| Item | Status |
|---|---|
| Chrome and Edge descriptions, AMO copy (eight languages), privacy policy (en, de) | Approved by the owner on 2027-01-02 at `c5cbfeb`. Assembled: [STORE-DESCRIPTIONS-NEXT.md](store/STORE-DESCRIPTIONS-NEXT.md), [AMO-LISTING-NEXT.md](AMO-LISTING-NEXT.md), [amo-metadata-next.json](amo-metadata-next.json) |
| Reviewer notes | Ready: AMO (in the metadata, 3,000 characters), [Edge](store/REVIEWER-NOTE-NEXT.txt) (2,000), [Chrome](store/REVIEWER-NOTE-NEXT-chrome.txt) (500). Older parts are shortened to fit. Replace `<VERSION>` and `<RELEASE-COMMIT>` |
| [Release notes](RELEASE-NOTES-NEXT.md) | Draft |
| Chrome and Edge images | Selection below, not yet approved; `<lang>-manifest.json` names the commit. Retake after any UI change before the release |
| AMO images | Unchanged |

Images, 1280 × 800, German for German and English for the other seven languages, taken with `test/chromium/store-screenshots.mjs`:

| # | File | Caption (en) | Caption (de) |
|---|---|---|---|
| 1 | `<lang>-1-popup` | One compact row per account; click a code to copy it. | Eine kompakte Zeile pro Konto; ein Klick kopiert den Code. |
| 2 | `<lang>-5-popup-two-columns` | Two columns on the desktop, if you like. | Auf Wunsch zwei Spalten am Computer. |
| 3 | `<lang>-7-vault-connected` | Optional shared vault through a Nextcloud or WebDAV server you choose. | Freiwilliger gemeinsamer Tresor über einen Nextcloud- oder WebDAV-Server deiner Wahl. |
| 4 | `<lang>-3-qr-preview` | Scan a QR code and check it before saving; the key stays masked. | QR-Code scannen und vor dem Speichern prüfen; der Schlüssel bleibt verdeckt. |
| 5 | `<lang>-2-accounts` | Manage, edit and reorder your entries. | Einträge verwalten, bearbeiten und sortieren. |
| 6 (Edge only) | `<lang>-8-consent` | CTA names the server and what it sends before anything is sent. | CTA nennt Server und Daten, bevor etwas gesendet wird. |

## 3. Open decisions (owner)

- Data usage category in both stores' privacy forms, after comparing the actual fields ([facts](store/CHROMIUM-SYNC-DRAFT.md#2-privacy-forms))
- Test account for store reviewers
- Version number
- Merge of #198: it publishes the new privacy policy at once
- Signing, store submissions, tag and publication

## 4. Before the stores switch

- Install the public 1.3.0 in disposable Chrome and Edge profiles, so that the store update can be tested afterwards.
- Update from the public 1.3.0 with a filled vault, in Firefox, Chrome and Edge.

Not available: macOS prompts and real Windows standby (`not_tested`), native-speaker review.
