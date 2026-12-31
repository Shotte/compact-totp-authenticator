# Releasing to the Chrome Web Store and Edge Add-ons

How to submit a version, what `scripts/store-release.mjs` can do, and how to go on after a timeout. Each store needs its own
approval by the owner before anything is uploaded or submitted. Record of the last release: [RELEASE-1.3.0.md](../evidence/1.3.0/RELEASE-1.3.0.md);
1.3.0 was submitted by hand in the dashboards.

- **Texts or images change:** use the dashboards for everything. Neither API page says that a submission through the API includes
  listing edits saved in the dashboard.
- **Only the package changes:** the script can upload and submit. **No upload or submission has been made with it yet**, see "Tested so far".

## What the APIs support (official pages, read on 2026-12-28)

| Step | [Chrome Web Store API v2](https://developer.chrome.com/docs/webstore/using-api) | [Edge Update API v1.1](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/api/using-addons-api) |
|---|---|---|
| Upload the package | yes | yes |
| Submit for review | yes | yes, with the notes for certification |
| Read the published and the submitted version | yes, `fetchStatus`; a read-only scope exists | **no**; only the state of an operation whose ID is known |
| See a saved draft | **dashboard only** | **dashboard only** |
| Descriptions, screenshots, privacy form | **dashboard only** | **dashboard only** |
| Reviewer note | **dashboard only** (Test instructions, 500 characters) | API or dashboard (2,000 characters) |
| Cancel a review | dashboard; the script does not offer it | dashboard |
| Check the public listing | no API; `verify` reads the public pages | same |
| Set up access | Google Cloud and Developer Dashboard | Partner Center |

## Order: package, then listing, then one submission

Both stores keep one draft per extension; package and listing go to review together. Upload first, because name, short description and the
list of languages come from the package. Submit once, when both are in the draft. During a review, Chrome's listing can only be edited after
cancelling the review; in Edge, publishing a change restarts it. **Both stores publish automatically after the review.**

## Dashboard steps

| | [Chrome](https://chrome.google.com/webstore/devconsole) | [Edge](https://partner.microsoft.com/dashboard/microsoftedge/overview) |
|---|---|---|
| 1. Stop if | "Pending review", or a draft besides the published version | "In draft" or "In review" instead of "In the store" |
| 2. Package | Package → Upload new package; check version and permissions | Packages → replace; check the version |
| 3. Texts, 8 languages | Store listing: replace the description | Store listings → Edit details. No other browser's name in the text. French may be listed as French (Canada) |
| 4. Screenshots | up to 5; German images for German, English ones for the others | up to 6; English first, "Duplicate" to all languages, then replace the German ones |
| 5. Privacy | compare with the manifest; change it only if the version requires it | same |
| 6. Reviewer note | Test instructions | "Notes for certification", asked when publishing |
| 7. Save | save, **reload**, check version, every language and the image order | same; every language must say "Complete" |
| 8. Submit, once | Submit for review | Publish |

A success message is not proof: in 1.3.0 Edge reported one language as saved that was not. Only the reloaded page counts. If a page hangs while
submitting, reload and read the status first; "Pending review" (Chrome) or "In review" (Edge) means it was received.

## Script: access, set up once by the owner

- **Chrome:** Google Cloud project with the Chrome Web Store API enabled, OAuth client, access token (valid about one hour) from the OAuth
  Playground, signed in with the account that owns the item. Scope for `status`: `https://www.googleapis.com/auth/chromewebstore.readonly`; for
  upload and submission: `https://www.googleapis.com/auth/chromewebstore`. Publisher ID: Developer Dashboard → Publisher → Settings.
- **Edge:** Partner Center → Microsoft Edge → Publish API → Create API credentials: Client ID and API key. Product ID: Extension overview →
  Extension identity (a GUID, not the CRX ID and not the Store ID).

Credentials are entered in the owner's terminal only, never in chat, files or GitHub. The script reads them from the environment and does not
write them to its state file or output.

## Script: commands (PowerShell, from the repository folder)

**Paste one block at a time and read the result before the next.** Upload and submission are separate approvals. The script refuses a ZIP whose
SHA-256 is not the approved one.

```powershell
# 1. Values for both stores
$V = "<version>"; $Z = "<path to chromium.zip>"
$P = "--version",$V,"--zip",$Z,"--sha256","<approved SHA-256>"
function Read-Secret($n) { [Net.NetworkCredential]::new("", (Read-Host $n -AsSecureString)).Password }
```

| Step | Chrome | Edge |
|---|---|---|
| 2. Access | `$env:CWS_PUBLISHER_ID = Read-Host "Chrome publisher ID"` and `$env:CWS_TOKEN = Read-Secret "Chrome access token"` | `$env:EDGE_CLIENT_ID = Read-Host "Edge client ID"`, `$env:EDGE_PRODUCT_ID = Read-Host "Edge product ID"` and `$env:EDGE_API_KEY = Read-Secret "Edge API key"` |
| 3. Read only | `node scripts/store-release.mjs chrome status @P` | `node scripts/store-release.mjs edge status @P` (public version only) |
| 4. Upload, after approval and a look for other drafts | `node scripts/store-release.mjs chrome upload --no-other-draft @P` | `node scripts/store-release.mjs edge upload --no-other-draft @P` |
| 5. Look at the draft in the dashboard | version, texts, images | version, texts, images |
| 6. Submit, after approval | `node scripts/store-release.mjs chrome submit --listing-saved @P` | `node scripts/store-release.mjs edge submit --listing-saved --notes <reviewer note file> @P` |
| 7. Remove the access | `Remove-Item Env:CWS_PUBLISHER_ID, Env:CWS_TOKEN` | `Remove-Item Env:EDGE_CLIENT_ID, Env:EDGE_PRODUCT_ID, Env:EDGE_API_KEY` |

After publication, without credentials:

```powershell
node scripts/store-release.mjs chrome verify --version $V --texts <Chrome descriptions file>
node scripts/store-release.mjs edge verify --version $V --texts <Edge descriptions file>
```

`verify` compares version and descriptions. Look at the screenshots on the store pages.

## After a timeout: never upload or submit twice

The script writes each upload and submission to `store-release\<store>-<version>.json` next to the ZIP **before** sending it. **Do not delete, edit
or move this file** until the version is public; without it the script does not know what was sent. Exit code 0: done. 1: stopped, nothing open.
2: outcome not known, or still being processed.

After exit code 2, or if the terminal was closed, **run the same command again**. It does not send a request whose outcome is open:

| What was open | What the repeated command does |
|---|---|
| Chrome upload, store had confirmed that it is processing | asks the store for the result |
| Chrome submission | looks for the version in the account; found: recorded as done |
| Edge upload or submission, operation ID received | asks for the result of that operation |
| Anything else: no answer, or a server error (5xx) | stops with exit code 2 and asks for a look in the dashboard |

In the last case open the dashboard, reload it, wait a few minutes and reload again. Then record what it shows:

| The dashboard shows | Command |
|---|---|
| the new version in the draft | `node scripts/store-release.mjs <store> resolve upload yes @P` |
| no draft with the new version | `node scripts/store-release.mjs <store> resolve upload no @P` |
| "Pending review", "In review" or published | `node scripts/store-release.mjs <store> resolve submit yes @P` |
| clearly still a draft, not submitted | `node scripts/store-release.mjs <store> resolve submit no @P` |
| not clear, or not reachable | nothing. Wait; do not answer with a guess |

Only `no` allows the request to be sent again, with the normal command. A refusal by the store (4xx) or a failed operation is not a timeout: the
request had no effect, and the command can be repeated once the cause is fixed.

If you finish by hand in the dashboard after an upload with the script, do not run `submit` afterwards.

## Tested so far

| Action | Mocked answers (`test/store-release.test.mjs`) | Live store |
|---|---|---|
| `verify`, Chrome and Edge | yes | **yes**, 1.3.0 on 2026-12-28 and 2026-12-29 |
| `status` without credentials (public version) | yes | **yes**, 2026-12-31 |
| `status` with credentials, Chrome | yes | `not_tested` |
| `upload`, Chrome and Edge | yes | `not_tested` |
| `submit`, Chrome and Edge | yes | `not_tested` |
| Timeout, 5xx, refusal, `resolve`, resumed operation | yes | `not_tested` |
| Access setup in Google Cloud and Partner Center | – | `not_tested` |

The mocked answers follow the official pages; the stores' real answers may differ. For the first live use take a package-only update, start with
`status`, and compare every step with the dashboard before the next one.
