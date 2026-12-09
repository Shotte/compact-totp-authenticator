# Chrome Web Store and Edge Add-ons listing for 1.1 (readiness, updated 2026-12-09)

Status: **prepared, not submitted.** Chrome Web Store publication waits for the final CTA 1.1.0
acceptance and a separate owner approval (D-4: Chrome separately, after AMO and Edge). Nothing
here uploads, submits or changes a listing. The Chromium build is
`npm run check:chromium` → `dist/targets/chromium.zip`. The 1.1.0 package comes from WP-8 step 8
(`PLAN-WP8-RC-1.1.0.md`).

Requirements were checked against developer.chrome.com/docs/webstore on 2026-12-05:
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
| B-1 | Package `chromium.zip` 1.1.0 | the RC4 build exists (`19d15d69…8126`, manifest version 1.0.0; RC3 `0eacf3a2…5c01f` plus 6 locale files; owner B and C on RC3 PASS 2026-12-09, RC4 retest G PASS). The release-PR build of 1.1.0 is `compare-release` EQUIVALENT to RC4 (53 files). The final ZIP is built from the merged release commit (WP-8 step 8) | – |
| B-2 | Store texts (summary ≤ 132 characters, description) in 8 languages | drafts in `STORE-DESCRIPTIONS-1.1.md`. fr, es, it, pt-BR, nl and pl are machine-drafted and need a native-speaker review | review |
| B-3 | Single purpose, permission justifications, data-use disclosure | prepared (§4, §5). Site-highlighting disclosure: wording approved 2026-12-06; store line added in all 8 languages, UI hint merged in #72 (`bca974b`) and part of RC3 | UI hint in 1.1.0 via RC2 (decision 2026-12-06); verify the dashboard selections (§5, manual_review) |
| B-4 | Privacy policy URL | `https://github.com/Shotte/compact-totp-authenticator/blob/main/docs/PRIVACY.md`. Final text in the 1.1.0 release PR; valid once that PR is merged | merge the release PR |
| B-5 | Store icon 128×128 PNG | exists: `platforms/chromium/icons/icon-128.png` (also in the package) | – |
| B-6 | Screenshots, 1–5, 1280×800 (preferred) or 640×400 | **missing**. The AMO images show Firefox and must not be used. No harness captures the Chromium popup yet | before a Chrome submission: capture 1–3 images in Chrome (throwaway profile, synthetic accounts from the AMO set): popup, settings with tabs, QR preview. Exact size 1280×800, PNG or JPEG, no browser chrome needed |
| B-7 | Small promo tile 440×280 (optional; items without one are listed after items that have one) | missing | optional; a text-free tile (icon on a plain background), 440×280 PNG/JPEG |
| B-8 | Marquee 1400×560 (optional; only needed to be featured) | not planned | – |
| B-9 | Reviewer note | prepared (§6) | – |
| C-1 | Publication approval for Chrome | open (D-4) | separate owner approval after the AMO release |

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

## 7. Edge Add-ons (for comparison)

- Microsoft Partner Center account: not confirmed.
- Registration is free.
- The same package and texts are used. Edge asks for a privacy policy URL and short and long descriptions per language.
