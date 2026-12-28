# Submitting CTA 1.3.0 to the Chrome Web Store and Edge Add-ons

Status (2026-12-28): **prepared, nothing uploaded or submitted.** Each store needs its own approval by the owner.

| | |
|---|---|
| Package | `C:\Workspace\_cta-release-1.3.0\dist\targets\chromium.zip`, 68 files, 1,330,994 bytes, built from `2d76c58f1d5cb236b621045626bea32b0ba5458e` |
| SHA-256 | `3b8ff069587dcdd19549999f27b06d0d1d6701ed53e01641f99b58b905d75c27` |
| Texts | [STORE-DESCRIPTIONS-1.3.md](STORE-DESCRIPTIONS-1.3.md); German and English approved, the other six languages **awaiting approval** |
| Reviewer note | [REVIEWER-NOTE-1.3.txt](REVIEWER-NOTE-1.3.txt), new for 1.3.0, **awaiting approval** |
| Images | selection in [SCREENSHOTS-1.3.0.md](../SCREENSHOTS-1.3.0.md): 5 for Chrome, 6 for Edge, German and English |
| Upload set | `C:\Workspace\_scratch\compact-totp-authenticator\1.3.0-stores\` (`chrome`, `edge`, `SHA256SUMS.txt`) |

## What the APIs can and cannot do (official pages, read 2026-12-28)

| | [Chrome Web Store API v2](https://developer.chrome.com/docs/webstore/using-api) | [Edge Update API v1.1](https://learn.microsoft.com/en-us/microsoft-edge/extensions/update/api/using-addons-api) |
|---|---|---|
| Published and submitted version | yes, `fetchStatus`; a read-only scope exists | no; only the state of an operation whose ID is known |
| Saved draft | **not shown** | **not shown** |
| Upload, submit | yes | yes; the submission carries the notes for certification |
| Description, images, privacy form | **dashboard only** | **dashboard only** |

`scripts/store-release.mjs` therefore records every write in `dist\targets\store-release\<store>-1.3.0.json` before sending it.
After a timeout it sends nothing again: Chrome submissions and Edge operations are looked up, everything else waits for the
owner's answer from the dashboard (`resolve upload yes|no`, `resolve submit yes|no`). It refuses a ZIP with another hash, a version that
is not newer, and, for Chrome, a second submission while one is active.

## Order: package, then listing, then one submission

Both stores keep one draft per extension; package and listing go to review together.

1. **Look:** no foreign draft, no pending submission. While a submission is in review the listing cannot be edited in Chrome without cancelling
   the review; in Edge, publishing a change restarts it.
2. **Upload the package.** Name, short description and the list of languages come from the package.
3. **Texts and images** in the dashboard, **Save draft**, then reload the page and check package version 1.3.0 and every language.
4. **Submit once**, when both are in the draft. Do not submit the package first: the listing would be missing from that review.
5. After publication: `verify` compares version and descriptions; look at the images on the store page.

Neither API page says in so many words that the API submission includes listing edits saved in the dashboard; the draft model implies it.
If the owner wants certainty, press the dashboard's own submit button in step 4 instead. For Chrome, `status` then shows the submission; for Edge, only Partner Center does.
**Both stores publish automatically after the review.** Chrome could hold the approved version back (`STAGED_PUBLISH`, 30 days); Edge documents no such option.

## Access, set up once by the owner

- **Chrome:** Google Cloud project with the Chrome Web Store API enabled, OAuth client, access token (valid about one hour) from the OAuth
  Playground, signed in with the account that owns the item. Scope for `status`: `https://www.googleapis.com/auth/chromewebstore.readonly`; for
  upload and submission: `https://www.googleapis.com/auth/chromewebstore`. Publisher ID: Developer Dashboard → Publisher → Settings.
- **Edge:** Partner Center → Microsoft Edge → Publish API → Create API credentials: Client ID and API key. Product ID: Extension overview →
  Extension identity (a GUID, not the CRX ID and not the Store ID).

Credentials are entered in the owner's terminal only, never in chat, files or GitHub.

## Commands (PowerShell)

```powershell
$T = "C:\Workspace\_worktrees\cta-130-chromium-stores"
$P = "--version","1.3.0","--zip","C:\Workspace\_cta-release-1.3.0\dist\targets\chromium.zip","--sha256","3b8ff069587dcdd19549999f27b06d0d1d6701ed53e01641f99b58b905d75c27"
function Read-Secret($n) { [Net.NetworkCredential]::new("", (Read-Host $n -AsSecureString)).Password }

# Chrome
$env:CWS_PUBLISHER_ID = Read-Host "Chrome publisher ID"; $env:CWS_TOKEN = Read-Secret "Chrome access token"
node $T\scripts\store-release.mjs chrome status @P                        # read-only
node $T\scripts\store-release.mjs chrome upload --no-other-draft @P       # after approval
node $T\scripts\store-release.mjs chrome submit --listing-saved @P        # after the dashboard steps
Remove-Item Env:CWS_PUBLISHER_ID, Env:CWS_TOKEN

# Edge
$env:EDGE_CLIENT_ID = Read-Host "Edge client ID"; $env:EDGE_PRODUCT_ID = Read-Host "Edge product ID"; $env:EDGE_API_KEY = Read-Secret "Edge API key"
node $T\scripts\store-release.mjs edge status @P                          # public version only
node $T\scripts\store-release.mjs edge upload --no-other-draft @P         # after approval
node $T\scripts\store-release.mjs edge submit --listing-saved --notes $T\docs\store\REVIEWER-NOTE-1.3.txt @P
Remove-Item Env:EDGE_CLIENT_ID, Env:EDGE_PRODUCT_ID, Env:EDGE_API_KEY

# after publication, no credentials
node $T\scripts\store-release.mjs chrome verify --version 1.3.0 --texts $T\docs\store\STORE-DESCRIPTIONS-1.3.md
node $T\scripts\store-release.mjs edge verify --version 1.3.0 --texts $T\docs\store\STORE-DESCRIPTIONS-1.3.md
```

## Dashboard steps, Chrome (<https://chrome.google.com/webstore/devconsole>)

1. Open Compact TOTP Authenticator. **Before the upload:** is the status "Published" without "Pending review", and does **Package** show only 1.2.2?
2. **After the upload:** Package shows a draft with version 1.3.0 and no new permission.
3. **Store listing**, for each of the 8 languages in the language list: replace the description with `chrome\texte\<language>.txt`.
4. Screenshots: delete the 4 old ones, add `chrome\bilder-de\1` to `5` for German and `chrome\bilder-en\1` to `5` for English, in that order. Other languages
   use the English images: replace them wherever the 4 old ones are shown (either as global or as localized screenshots).
5. Icon, promo tile, category, website and support address stay as they are.
6. **Privacy:** change nothing. Check only: permissions `storage`, `alarms`, `activeTab`, optional `idle`; remote code "No"; the policy link points to `docs/PRIVACY.md`.
7. **Test instructions:** replace the text with `chrome\pruefhinweis.txt` (says "no network requests" and explains the unused `fetch()`). If the field is too short, stop and shorten the text together.
8. **Save draft**, reload, check every language once more. Do not press "Submit for review" unless this replaces the API submission.

## Dashboard steps, Edge (<https://partner.microsoft.com/dashboard/microsoftedge/overview>)

1. Open Compact TOTP Authenticator. **Before the upload:** is the status "In the store", without "In draft" or "In review"?
2. **After the upload:** Packages shows 1.3.0.
3. **Store listings:** keep all 8 languages. For each: Edit details, replace the description with `edge\texte\<language>.txt`. French may be listed as French (Canada).
4. Screenshots: delete the 4 old ones; German gets `edge\bilder-de\1` to `6`, English `edge\bilder-en\1` to `6`. The other six languages get the English images
   ("Duplicate" copies to **all** languages: use it for English first, then set German).
5. Logo, promo tile, search terms, availability and properties stay as they are. **Privacy:** change nothing, same check as for Chrome.
6. **Save draft** in every language; the status column must say "Complete" for all 8. Do not press "Publish" unless this replaces the API submission.
