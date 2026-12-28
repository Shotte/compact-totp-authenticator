# Submitting CTA 1.3.0 to the Chrome Web Store and Edge Add-ons

Status (2026-12-28): **prepared, nothing uploaded or submitted.** Each store needs its own approval by the owner.

**1.3.0 is submitted by hand in the dashboards** (owner's decision, 2026-12-28): the texts and images need the dashboard anyway, and the
submission is certain to contain both. Use the two sections "Dashboard steps". The API part is for later updates that change only the package.

| | |
|---|---|
| Package | `C:\Workspace\_cta-release-1.3.0\dist\targets\chromium.zip`, 68 files, 1,330,994 bytes, built from `2d76c58f1d5cb236b621045626bea32b0ba5458e` |
| SHA-256 | `3b8ff069587dcdd19549999f27b06d0d1d6701ed53e01641f99b58b905d75c27` |
| Texts | Chrome: [STORE-DESCRIPTIONS-1.3.md](STORE-DESCRIPTIONS-1.3.md); Edge: [EDGE-DESCRIPTIONS-1.3.md](EDGE-DESCRIPTIONS-1.3.md) (without the sentence that names Firefox); all eight languages approved by the owner |
| Reviewer note | [REVIEWER-NOTE-1.3.txt](REVIEWER-NOTE-1.3.txt), new for 1.3.0, corrected on 2026-12-28 (minified ZXing library named) |
| Images | selection in [SCREENSHOTS-1.3.0.md](../SCREENSHOTS-1.3.0.md): 5 for Chrome, 6 for Edge, German and English |
| Upload set | `C:\Workspace\_scratch\compact-totp-authenticator\1.3.0-stores\` (`chrome`, `edge`, `SHA256SUMS.txt`) |

## Order: package, then listing, then one submission

Both stores keep one draft per extension; package and listing go to review together. Upload first, because name, short description and the list
of languages come from the package; submit once, when both are in the draft. Submitting the package first would leave the listing out of that
review. While a submission is in review, Chrome's listing can only be edited after cancelling the review; in Edge, publishing a change restarts it.

**Both stores publish automatically after the review.** Chrome offers to hold the approved version back (untick automatic publishing, 30 days);
Edge documents no such option.

## Dashboard steps, Chrome (<https://chrome.google.com/webstore/devconsole>)

1. Open Compact TOTP Authenticator. Stop if it shows "Pending review" or if **Package** has a draft besides the published 1.2.2.
2. **Package** → Upload new package → `chrome\compact-totp-authenticator-1.3.0-chromium.zip`. The draft must show version 1.3.0 and no new permission.
3. **Store listing**, for each of the 8 languages: replace the description with `chrome\texte\<language>.txt`.
4. Screenshots: delete the 4 old ones; German gets `chrome\bilder-de\1` to `5`, English `chrome\bilder-en\1` to `5`, in that order. The other languages
   use the English images: replace them wherever the old ones are shown (global or localized screenshots).
5. Icon, promo tile, category, website and support address stay as they are.
6. **Privacy:** change nothing. Check: permissions `storage`, `alarms`, `activeTab`, optional `idle`; remote code "No"; policy link `…/blob/main/docs/PRIVACY.md`.
7. **Test instructions:** replace the text with `chrome\pruefhinweis.txt`. The field takes 500 characters; the approved short note is [REVIEWER-NOTE-1.3-chrome.txt](REVIEWER-NOTE-1.3-chrome.txt).
8. **Save draft**, reload the page, check version 1.3.0 and every language.
9. After the owner's approval for Chrome: **Submit for review**, once. If the page hangs, reload and read the status first; "Pending review" means it was received.

## Dashboard steps, Edge (<https://partner.microsoft.com/dashboard/microsoftedge/overview>)

1. Open Compact TOTP Authenticator. Stop if it shows "In draft" or "In review" instead of "In the store".
2. **Packages** → replace the package with `edge\compact-totp-authenticator-1.3.0-chromium.zip`; version 1.3.0 must be shown.
3. **Store listings:** keep all 8 languages. Each: Edit details, replace the description with `edge\texte\<language>.txt`. French may be listed as French (Canada).
4. Screenshots: delete the 4 old ones. First English `edge\bilder-en\1` to `6` and "Duplicate" for all languages, then replace the German ones with `edge\bilder-de\1` to `6`.
5. Logo, promo tile, search terms, availability and properties stay as they are. **Privacy:** change nothing, same check as for Chrome.
6. **Save draft** in every language; the status column must say "Complete" for all 8.
7. After the owner's approval for Edge: **Publish**, paste `edge\pruefhinweis.txt` into "Notes for certification" and submit, once. If the page hangs,
   reload and read the status first; "In review" means it was received.

## After publication (no credentials)

```powershell
$T = "C:\Workspace\_worktrees\cta-130-chromium-stores"
node $T\scripts\store-release.mjs chrome verify --version 1.3.0 --texts $T\docs\store\STORE-DESCRIPTIONS-1.3.md
node $T\scripts\store-release.mjs edge verify --version 1.3.0 --texts $T\docs\store\EDGE-DESCRIPTIONS-1.3.md
```

## Later, package-only updates: what the APIs can and cannot do (official pages, read 2026-12-28)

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

## Later, package-only updates: access, set up once by the owner

- **Chrome:** Google Cloud project with the Chrome Web Store API enabled, OAuth client, access token (valid about one hour) from the OAuth
  Playground, signed in with the account that owns the item. Scope for `status`: `https://www.googleapis.com/auth/chromewebstore.readonly`; for
  upload and submission: `https://www.googleapis.com/auth/chromewebstore`. Publisher ID: Developer Dashboard → Publisher → Settings.
- **Edge:** Partner Center → Microsoft Edge → Publish API → Create API credentials: Client ID and API key. Product ID: Extension overview →
  Extension identity (a GUID, not the CRX ID and not the Store ID).

Credentials are entered in the owner's terminal only, never in chat, files or GitHub.

## Later, package-only updates: commands (PowerShell)

Neither API page says in so many words that a submission through the API includes listing edits saved in the dashboard; use it only without such edits.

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

```

## Submitted

Each draft was submitted once on 2026-12-28 from the dashboard, after a reload check of package, eight texts, screenshots and note.

| Store | Submitted | Status read after a reload |
|---|---|---|
| Chrome Web Store | 16:20 | 1.3.0 "Überprüfung ausstehend" (pending review), 1.2.2 still public; publishes automatically after approval |
| Edge Add-ons | 16:21 | 1.3.0 "Wird geprüft" (in review), 1.2.2 live; answer announced within 7 working days |
