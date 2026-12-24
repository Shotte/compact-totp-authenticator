# Chrome Web Store and Edge Add-ons listing for 1.1 (readiness, updated 2026-12-09)

**Published:**
- **Chrome Web Store:** item ID `nlhedlfeagijdbndopfnpgpggeogpoko`,
  <https://chromewebstore.google.com/detail/nlhedlfeagijdbndopfnpgpggeogpoko>, public, **version 1.2.2**
  (store page "Updated December 24, 2026"; update service 1.2.2; checked 2026-12-24). History: 1.1.0 (#97), 1.2.0
  (#148, store page "Updated: December 20, 2026"), 1.2.1 (#162, store page
  "Updated December 22, 2026"; pending review confirmed by the owner's dashboard on 2026-12-22), 1.2.2
  ([release record](../evidence/1.2.2/RELEASE-1.2.2.md)).
- **Edge Add-ons:** CRX ID `ccpfliopooccdcimghfdpldnnlkibnbj` (Partner Center Store ID `0RDC9CDXL95`),
  <https://microsoftedge.microsoft.com/addons/detail/ccpfliopooccdcimghfdpldnnlkibnbj>, public, **version 1.2.2**
  (public product API `getproductdetailsbycrxid`: version 1.2.2, last update 2026-12-23 16:43 UTC;
  checked 2026-12-23). History: 1.2.0 (#98), 1.2.1 (#161, submitted 2026-12-21), 1.2.2
  ([release record](../evidence/1.2.2/RELEASE-1.2.2.md)).

The readiness notes below are the 2026-12-09 state before submission.

Status (2026-12-09): **ready for submission, not submitted.**
- CTA 1.1.0 is released on AMO.
- Edge Add-ons (issue #98) and the Chrome Web Store (issue #97) each need a separate owner
  approval and owner console work (§8). Nothing here uploads, submits or changes a listing.
- Package: the final 1.1.0 `chromium.zip`, SHA-256
  `087a8fa891eec129d7462fd872639edea40b30819a81e4cc1ebdec02aa288992`
  (`docs/evidence/1.1.0/FINAL-PACKAGES.md`).

Requirements re-checked against the official pages on 2026-12-09: developer.chrome.com/docs/webstore
(register, set-up-account, cws-dashboard-listing, cws-dashboard-privacy, images, review-process,
publish) and learn.microsoft.com/microsoft-edge/extensions (publish-extension, create-dev-account,
port-chrome-extension). First check, 2026-12-05:
- `register`, `set-up-account`, `cws-dashboard-listing`, `cws-dashboard-privacy`, `images`;
- program policies: 2-Step Verification, trader disclosure.

## 1. Readiness checklist

| # | Item | State | Owner action |
|---|---|---|---|
| A-1 | Developer registration, including the one-time fee | **done (owner, 2026-12-05)**: dashboard reachable, 0 items, limit 0/2. The fee is no longer an open prerequisite | – |
| A-2 | Contact email **verified** (Account tab; required for a new developer account) | not confirmed | Account → contact email → "Verify email", then click the link in the mail |
| A-3 | **2-Step Verification** on the Google account (required before publishing or updating any item) | not confirmed | Google account → Security → 2-Step Verification on |
| A-4 | **Trader / non-trader declaration** (EU DSA; self-declared in the dashboard; traders must give verified contact details) | not confirmed | Account → declare the status. A private, non-commercial open-source project is normally non-trader. You decide this; it is not legal advice |
| A-5 | Publisher name (shown under "Offered by" unless a verified publisher) | not confirmed | Account → publisher name, for example "Compact TOTP Authenticator" or your name |
| A-6 | Physical address | not needed: required only for items with purchases or subscriptions; CTA has none | – |
| A-7 | Verified publisher / official URL (optional) | not set | Optional. It needs a site verified in Google Search Console (§3) |
| B-1 | Package `chromium.zip` 1.1.0 | **done**: final package from `main` `b961368` (tree `a818067`), 53 files, 951,502 bytes, SHA-256 `087a8fa8…8992`; built twice with equal hashes; `compare-release` RC4 → 1.1.0 EQUIVALENT; `check-release --target chromium` 32/32; no `update_url`, no `key`; `minimum_chrome_version` 148 | – |
| B-2 | Store texts in 8 languages | **done**. The summary is **not** entered in the dashboard: both stores read name and short description from the package (`extName`, `extDescription`; at most 132 characters). Descriptions per language: Chrome from `STORE-DESCRIPTIONS-1.1.md`; Edge from `EDGE-DESCRIPTIONS-1.1.md` (no "Chrome"). The six machine-drafted languages ship under the owner's localization policy (AI-assisted QA, no native review) | – |
| B-3 | Single purpose, permission justifications, data-use disclosure | prepared (§4, §5). Site-highlighting disclosure: wording approved 2026-12-06; store line added in all 8 languages, UI hint merged in #72 (`bca974b`) and part of RC3 | UI hint in 1.1.0 via RC2 (decision 2026-12-06); verify the dashboard selections (§5, manual_review) |
| B-4 | Privacy policy URL | **done**: `https://github.com/Shotte/compact-totp-authenticator/blob/main/docs/PRIVACY.md` (final for 1.1.0, on `main`) | – |
| B-5 | Store icon 128×128 PNG | **done**: `platforms/chromium/icons/icon-128.png` (in the package as `icons/icon-128.png`). Identical copies, SHA-256 `6d599314…d986`, PNG RGBA 128×128: `docs/amo/icon-128.png` and the upload copy `dist/store-assets/chrome/icon-128.png` (§9). There is **no** `amo/` folder at the worktree root | – |
| B-6 | Screenshots, 1–5, 1280×800 | **done**: `docs/store/screenshots/chromium/<lang>-1-popup.png`, `-2-accounts.png`, `-3-qr-preview.png`, `-4-appearance.png` (en, de). Real Chrome 158, final 1.1.0 package, synthetic accounts, masked secret. The theme follows the dark system theme. Made with `test/chromium/store-screenshots.mjs`. The same images fit Edge (1280×800, at most 6) | – |
| B-7 | Small promo tile 440×280 (optional; items without one are listed after items that have one) | **done**: `docs/store/screenshots/chromium/promo-440x280.png`, the product icon on a plain background with no text. It cannot be localized and is the same for Edge | – |
| B-8 | Marquee 1400×560 (optional; only needed to be featured) | not planned | – |
| B-9 | Reviewer note | prepared (§6) | – |
| C-1 | Publication approval for Chrome | open: separate owner approval (#97) | – |

## 2. Fixed fields

| Field | Value |
|---|---|
| Name | Compact TOTP Authenticator (from the package; `__MSG_extName__`) |
| Category | Chrome Web Store: Privacy & Security. Edge Add-ons: Productivity (check at submission) |
| Languages | the package's 8 locales: en (default), de, fr, es, it, pt_BR, nl, pl. The store reads name and summary per locale from the package; descriptions are entered per language |
| Homepage | `https://github.com/Shotte/compact-totp-authenticator` (§3) |
| Support | `https://github.com/Shotte/compact-totp-authenticator/issues` |
| Privacy policy | `https://github.com/Shotte/compact-totp-authenticator/blob/main/docs/PRIVACY.md` |
| Supported browsers | Chrome 148 or newer; Microsoft Edge (Chromium) |
| Visibility at first submission | recommendation: "Unlisted" first, only if the owner wants a store-signed check before going public; otherwise "Public" after the approval |

## 3. Project website `https://compact-totp-auth.github.io/`

Checked on 2026-12-05:
- HTTP 200 over HTTPS, GitHub Pages of the organization `compact-totp-auth`; repository `compact-totp-auth/compact-totp-auth.github.io`.
- The content is the title, one line ("Project identity and WebAuthn RP ID") and a link to the GitHub repository.
- `/privacy` returns 404.

| Use | Assessment |
|---|---|
| Homepage URL in the listing | **Possible, but not useful yet.** It is reachable and project-owned, but has no description, no support or privacy link, and no screenshots. Until it has real content, the GitHub repository is the better homepage |
| Privacy policy URL | not possible today (no page). The GitHub `PRIVACY.md` works now |
| Verified publisher / official URL | possible later: verify `https://compact-totp-auth.github.io/` as a URL-prefix property in Google Search Console (HTML file or meta tag in that repository), then choose it in the dashboard |
| **Constraint** | The site is the planned **WebAuthn RP ID** for 1.2 biometric unlocking (`acceptance/S0-RPID-MIGRATION.md`). Content added there must stay static: no `<script>`, no third-party resources. A change to that repository is a separate task and needs the owner's approval |

## 4. Single purpose, permission justifications

**Single purpose:**

```text
Generate time-based one-time passwords (TOTP) for the user's own accounts and show them in a compact toolbar popup, stored encrypted on the device.
```

| Permission | Justification (dashboard text) |
|---|---|
| `storage` | Stores the encrypted vault and the settings on the device (storage.local) and session metadata without any key (storage.session). |
| `alarms` | Locks the vault automatically at the auto-lock time the user configured. |
| `activeTab` | Only after the user acts: (1) when the popup opens, reads the current tab's address to highlight the account for that site; (2) when the user chooses "scan QR code" → screen region, captures the visible tab once so the user can select a QR code. The image is decoded on the device and discarded; nothing is stored or sent. |
| `idle` (optional, requested at runtime) | Optional: locks the vault when the computer becomes idle, if the user turns this on. |
| Host permissions | None. |
| Remote code | No. All code is in the package; no eval, no remote scripts. |

Camera use (live QR scan) is a web API permission prompt (`getUserMedia`) and needs no manifest
permission. It is still disclosed in §5 and in PRIVACY.md.

## 5. Privacy tab: data usage

**Status: proposal. The final selections in the dashboard are pending the owner's verification**
against the dashboard's own field texts, which Google does not publish on the policy pages.

Terms, kept apart below:
- **local processing**: data used inside the extension on the device;
- **collection**: data taken off the device by the developer;
- **transmission**: data sent over a network to anyone;
- **sharing**: data passed to third parties.

The User Data FAQ (checked 2026-12-06) calls all of these "handling" ("collecting, transmitting,
using, or sharing user data"). It requires disclosure "even when data is processed or stored
locally on a user's device and is not transmitted to external servers or third parties".

| Data (FAQ term) | What CTA does with it | Local processing | Collection | Transmission | Sharing |
|---|---|---|---|---|---|
| Authentication information | TOTP secrets: stored encrypted in `storage.local`. Master password: used to derive the key, never stored | yes | no | no | no |
| Website content and resources | the visible-tab image during a screen-region QR scan; camera or file images during a QR scan: decoded, then discarded | yes | no | no | no |
| Web browsing activity | only the active tab's address, read when the user opens the popup, to highlight matching accounts. The host is compared in memory and dropped when the popup closes. No list of visited pages, no titles, no visit times. A screen-region QR recapture keeps a SHA-256 fingerprint of the source tab's address (not the address) in `storage.session` until the browser closes | yes | no | no | no |

Proposed dashboard answers (**manual_review**: the owner checks each label and tooltip before ticking):
- Data types: "Authentication information", "Website content", "Web history". The mapping of the
  FAQ terms to these labels is an assumption until checked. "Web history" must not be read as
  collecting the browsing history; the description says what is used.
- Certifications (true, and stated in PRIVACY.md): no sale or transfer to third parties; no use
  for purposes unrelated to the single purpose; no use for creditworthiness or lending.
- Limited Use: PRIVACY.md contains the Chrome Web Store User Data Policy statement.

Facts that do not depend on the dashboard: the extension makes no network requests (no host
permissions, no remote code; `check-release` audits this). AMO's `required: ["none"]` declares
that nothing is collected or transmitted. Chrome's form also asks about local handling. Both
describe the same behaviour.

**Site highlighting: disclosure (finding 2026-12-05, owner decision 2026-12-06).**

Policy text (checked 2026-12-06 on developer.chrome.com):
- Limited Use policy: "Collection and use of web browsing activity is prohibited, except to the extent required for a user-facing feature described prominently in the Product's Chrome Web Store page and in the Product's user interface."
- User Data FAQ: web browsing activity is "any information about the websites or other web resources a user requests or interacts with, including the domains or URLs the browser interacts with". Disclosure is required "even when data is processed or stored locally".
- Neither page mentions `activeTab` or the current tab's URL specifically. The dashboard checkbox labels ("Web history", "Website content", …) and their tooltip texts are not published on these pages; the mapping above follows the FAQ terms. **manual_review:** the owner reads the tooltips in the dashboard's Privacy tab before ticking.

What the code does (verified 2026-12-06, `main` `b44c493`):
- `popup/popup.js` `init()`: `tabs.query({active, currentWindow})[0].url` once when the popup opens. Without the activeTab grant the URL is absent and nothing is highlighted.
- `lib/accounts.js` `matchesSite()`: compares the hostname with each account's saved website (exact host or subdomain). The URL stays in a popup variable; it is not written to storage, not logged and not sent (the extension makes no network requests).
- `lib/scan-source.js`: only for a screen-region QR recapture, a SHA-256 fingerprint of the source tab's address, in `storage.session`.
- Permissions: `activeTab` only; no `tabs`, no `history`, no host permissions.

Disclosure, owner-approved wording:
1. Store descriptions, all 8 languages (STORE-DESCRIPTIONS-1.1.md), en: "CTA can highlight matching accounts using the address of the active browser tab. Processing takes place locally in your browser."
2. UI, below "Website (optional)": "Used to highlight matching accounts when visiting this website." PR #72, not merged.

The wording describes reading the active tab's address on demand, not collecting browsing history. The "Web history" row above says the same.

**Release decision (release coordinator, 2026-12-06):** the UI hint (PR #72) is part of 1.1.0, for
all browsers. The approved candidate 1.0.90 (RC1) does not contain it, so 1.1.0 is built from a
new candidate, RC2 `1.0.91` (PLAN-WP8-RC-1.1.0.md). RC1 stays as verified historical evidence.

## 6. Note for reviewers (Chrome and Edge)

```text
No build step beyond copying files; no minification; no remote code. Source: public repository (link in the listing); the Chromium package is produced by scripts/build-targets.mjs.

Service worker keepalive: while the vault is unlocked, the service worker calls chrome.runtime.getPlatformInfo() every 20 seconds, which resets the idle timer as documented in the service worker lifecycle guide. The non-extractable session key lives only in the worker's memory and is never written to storage. The keepalive stops at the user's auto-lock deadline and on every lock; when Chrome stops the worker for any reason, the vault is locked. No offscreen document, no network.

activeTab: used only after a user gesture, to highlight the matching account in the popup and, on request, to capture the visible tab once for QR-code selection. The capture is decoded locally and discarded.

To test: install, set a master password (12+ characters), add an account with the synthetic secret JBSWY3DPEHPK3PXP, open the popup (toolbar or Ctrl+Shift+2) and click a code.
```

## 7. Microsoft Edge Add-ons: readiness (issue #98)

Checked on 2026-12-09 against learn.microsoft.com/microsoft-edge/extensions (publish-extension,
updated 2026-11-23; create-dev-account, 2026-09-02; port-chrome-extension, 2026-08-12).

| # | Item | State | Owner action |
|---|---|---|---|
| E-1 | Partner Center developer account for Microsoft Edge | **not set up** | Register: free; needs a personal Microsoft account (MSA), not a work or school account. Choose type **Individual** (a short check; Company needs business verification). Country and account type cannot be changed later. The publisher display name (at most 50 characters) is public |
| E-2 | Package | **ready**: the same `chromium.zip` as Chrome (B-1). Edge's porting rules are met: no `update_url`; no "Chrome" in name or short description. All APIs used exist in Edge (the CI runs the full suite in Edge 158) | – |
| E-3 | Name and short description | from the package (`_locales`, 8 languages). Partner Center detects them through `__MSG_…__` and `default_locale` | – |
| E-4 | Description per language (250–10,000 characters) | **ready**: `EDGE-DESCRIPTIONS-1.1.md`, 8 languages, 1,291–1,494 characters, no "Chrome" | paste per language |
| E-5 | Store logo (1:1, 300×300 recommended, 128×128 minimum) | **ready**: `docs/store/screenshots/chromium/edge-logo-300x300.png`, product icon, transparent | upload for each language |
| E-6 | Small promo tile 440×280 (optional) | **ready**: `promo-440x280.png` | optional |
| E-7 | Screenshots (optional, at most 6, 640×480 or 1280×800) | **ready**: the 4 Chromium images per language (1280×800) | upload en for en, de for de; en images for the other 6 languages |
| E-8 | Search terms (optional; at most 7, each ≤ 30 characters, 21 words in total) | **proposal**: `TOTP`, `2FA`, `authenticator`, `two-factor authentication`, `one-time password`, `QR code`, `offline` (de: `TOTP`, `2FA`, `Authenticator`, `Zwei-Faktor-Authentifizierung`, `Einmalpasswort`, `QR-Code`, `offline`) | optional |
| E-9 | Properties | Category **Productivity** (choose a security or privacy category if Partner Center offers one); Website `https://github.com/Shotte/compact-totp-authenticator`; Support `https://github.com/Shotte/compact-totp-authenticator/issues`; Mature content: no | select |
| E-10 | Privacy page | the same content as Chrome §4 (single purpose, one justification per permission, remote code **No**) and §5 (data-use selections, certifications); privacy policy URL as B-4 | enter; check the field texts (manual_review) |
| E-11 | Availability | Public, all markets (default) | – |
| E-12 | Notes for certification | the reviewer note in §6, unchanged ("Chrome" occurs only in the API name `chrome.runtime`, which is a technical term) | paste |

## 8. Submission procedures (each needs a separate owner approval; nothing here is authorized yet)

**Common rules:**
- The package is `C:\Workspace\_cta-release-1.1.0\dist\targets\chromium.zip`. Check its hash before
  uploading: `(Get-FileHash ... -Algorithm SHA256).Hash` must start with `087A8FA8`.
- Never paste credentials into GitHub or chat.
- Upload the same ZIP to both stores. No rebuild, no product change.

**Microsoft Edge Add-ons** (order D-4: before Chrome):
1. Partner Center (`https://partner.microsoft.com/dashboard/microsoftedge/overview`) → **Create new
   extension** → Packages → upload `chromium.zip`. Partner Center checks the manifest and detects
   the 8 languages.
2. Availability: Public; Markets: all.
3. Properties: E-9.
4. Privacy: E-10.
5. Store listings: keep a listing for **all 8 package languages**. Removing languages left the Store listings step grey and Publish disabled (draft `0RDC9CDXL95`, #98). Microsoft support said in upstream microsoft/MicrosoftEdge-Extensions#944: add all available languages through "Add a language". Per language:
   - description from `EDGE-DESCRIPTIONS-1.1.md`;
   - logo `edge-logo-300x300.png`;
   - promo tile;
   - screenshots (E-7);
   - search terms (E-8).
6. **Publish** with the notes for certification (E-12). Certification takes up to 7 business days.
   Partner Center publishes the extension when certification passes; a deferred-publish option is
   not documented (not verified). Submitting therefore means publishing after certification.
7. Afterwards, record the listing link and status in #98.

**Chrome Web Store:**
1. Prerequisites A-2…A-5 (§1) in the developer dashboard: email verified, 2-Step Verification on,
   trader or non-trader declared, publisher name set.
2. Developer Dashboard → **New item** → upload `chromium.zip`. The name and summary come from the
   package.
3. Store listing, per language: description from `STORE-DESCRIPTIONS-1.1.md`. Category: Privacy &
   Security. Screenshots: `docs/store/screenshots/chromium/<lang>-*.png` (up to 5; 4 prepared);
   small promo tile `promo-440x280.png`. Homepage and support URLs from §2.
4. Privacy tab:
   - single purpose and permission justifications (§4);
   - remote code: **No**;
   - data usage (§5, checked against the field texts);
   - certifications, including Limited Use;
   - privacy policy URL (B-4).
5. Test instructions: the reviewer note (§6).
6. Distribution: Public, all regions. **Untick automatic publishing** ("defer publish"). After
   approval, publishing is the owner's separate step, within 30 days, otherwise the item goes back
   to draft.
7. Submit for review. Review usually takes a few days, longer for new developers. Then record the
   status in #97.

**Recommended order:**
1. Edge first (D-4): free, no 2-Step Verification or trader prerequisites, and the account can be
   set up quickly.
2. Chrome next, once A-2…A-5 are done. Submit with deferred publishing; publishing is a separate
   decision.

Both stores review independently. A rejection in one does not affect the other or AMO.

## 9. Upload files: exact paths (2026-12-09)

The upload folder is `C:\Workspace\_cta-release-1.1.0\dist\store-assets\`. It is local and not in Git
(`dist/` is ignored); rebuild it from the tracked sources in the last column.

| Store | Field | Upload file (Windows path) | Size | SHA-256 | Tracked source |
|---|---|---|---|---|---|
| both | Package | `C:\Workspace\_cta-release-1.1.0\dist\targets\chromium.zip` | 951,502 bytes | `087a8fa891eec129d7462fd872639edea40b30819a81e4cc1ebdec02aa288992` | built from `main` `b961368` (FINAL-PACKAGES.md) |
| Chrome | Store icon | `C:\Workspace\_cta-release-1.1.0\dist\store-assets\chrome\icon-128.png` | 128×128 PNG RGBA | `6d599314a3385973976c6173df4fde792423f39ff89929555138dd0c6727d986` | `platforms/chromium/icons/icon-128.png` = `docs/amo/icon-128.png` |
| Chrome | Small promo tile | `C:\Workspace\_cta-release-1.1.0\dist\store-assets\chrome\promo-440x280.png` | 440×280 | `6e941cf0ab2dd3cd24432f687736276a948a7b024cd059797cf7fcc7e8ea1209` | `docs/store/screenshots/chromium/promo-440x280.png` |
| Chrome | Screenshots en | `…\dist\store-assets\chrome\en-1-popup.png`, `en-2-accounts.png`, `en-3-qr-preview.png`, `en-4-appearance.png` | 1280×800 | `c4851257…`, `9fa2e69a…`, `dac03fac…`, `744e6c72…` | `docs/store/screenshots/chromium/` |
| Chrome | Screenshots de | `…\dist\store-assets\chrome\de-1-popup.png` … `de-4-appearance.png` | 1280×800 | `d9eea666…`, `5a23f006…`, `07e7d86f…`, `1a0f91be…` | `docs/store/screenshots/chromium/` |
| Edge | Store logo | `C:\Workspace\_cta-release-1.1.0\dist\store-assets\edge\logo-300x300.png` | 300×300 PNG, transparent | `530debfaf2cc9e90fa808d64555600301dc72e3bdcfd922a918d1ea1117e12de` | `docs/store/screenshots/chromium/edge-logo-300x300.png` |
| Edge | Small promo tile | `…\dist\store-assets\edge\promo-440x280.png` | 440×280 | as Chrome | as Chrome |
| Edge | Screenshots en, de | `…\dist\store-assets\edge\<lang>-1…4-*.png` | 1280×800 | as Chrome | as Chrome |

Rebuild the folder (PowerShell, from `C:\Workspace\compact-totp-authenticator` on `main`):

```powershell
$D = "C:\Workspace\_cta-release-1.1.0\dist\store-assets"
New-Item -ItemType Directory -Force "$D\chrome", "$D\edge" | Out-Null
Copy-Item platforms\chromium\icons\icon-128.png "$D\chrome\icon-128.png"
Copy-Item docs\store\screenshots\chromium\*-?-*.png, docs\store\screenshots\chromium\promo-440x280.png "$D\chrome\"
Copy-Item docs\store\screenshots\chromium\*-?-*.png, docs\store\screenshots\chromium\promo-440x280.png "$D\edge\"
Copy-Item docs\store\screenshots\chromium\edge-logo-300x300.png "$D\edge\logo-300x300.png"
```
