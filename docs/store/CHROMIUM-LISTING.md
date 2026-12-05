# Chrome Web Store and Edge Add-ons listing for 1.1 (readiness, 2026-12-05)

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
| B-1 | Package `chromium.zip` 1.1.0 | the RC build exists (`1bed53fa…`, version 1.0.0); final after WP-8 step 8 | – |
| B-2 | Store texts (summary ≤ 132 characters, description) in 8 languages | drafts in `STORE-DESCRIPTIONS-1.1.md`. fr, es, it, pt-BR, nl and pl are machine-drafted and need a native-speaker review | review |
| B-3 | Single purpose, permission justifications, data-use disclosure | prepared (§4, §5). Finding: site highlighting must be described in the listing (§5) | decide §5 items 1–2 |
| B-4 | Privacy policy URL | `docs/PRIVACY.md` on `main`. It still says "draft, 2026-12-04" and must be final before submission | release PR (WP-8 step 7) |
| B-5 | Store icon 128×128 PNG | exists: `platforms/chromium/icons/icon-128.png` (also in the package) | – |
| B-6 | Screenshots, 1–5, 1280×800 (preferred) or 640×400 | **missing**. The AMO images show Firefox and must not be used | Claude: generate from the Chromium 1.1.0 build with synthetic accounts |
| B-7 | Small promo tile 440×280 (optional; items without one are listed after items that have one) | missing | Claude: draft one without text, so it fits every language |
| B-8 | Marquee 1400×560 (optional; only needed to be featured) | not planned | – |
| B-9 | Reviewer note | prepared (§6) | – |
| C-1 | Publication approval for Chrome | open (D-4) | after the 1.1.0 acceptance |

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

- **Disclosure applies to local processing too.** Chrome's User Data FAQ (checked 2026-12-05): extensions must disclose how they handle user data, "even when data is processed or stored locally on a user's device and is not transmitted". So every type below is ticked, with the local-only processing explained.
- **Data types to tick:**

| Data type | What CTA handles | Where | Kept? |
|---|---|---|---|
| Authentication information | TOTP secrets, the master password | on the device | secrets encrypted in `storage.local`; the password never |
| Website content | the visible-tab image during a screen-region QR scan; camera or file images during a QR scan | on the device | no: decoded, then discarded |
| Web history | the current tab's address, read when the popup opens, to highlight the matching account | on the device | no: compared in memory, never stored |

- **Collected or transmitted off the device:** none. The extension makes no network requests.
- **Certifications** (all three are true and stated in PRIVACY.md):
  - no sale or transfer to third parties;
  - no use for purposes unrelated to the single purpose;
  - no use for creditworthiness or lending.
- **Limited Use:** PRIVACY.md contains the Chrome Web Store User Data Policy statement.

AMO's `required: ["none"]` declares that nothing is **collected** (transmitted). Chrome's form
also asks about local **handling**. Both answers describe the same behaviour and do not
contradict each other.

**Finding (review of 2026-12-05): site highlighting must be described in the listing.**
- Chrome's Limited Use policy allows web browsing activity only "to the extent required for a user-facing feature described prominently in the Product's Chrome Web Store page and in the Product's user interface".
- CTA reads the current tab's address to highlight the matching account. That feature is documented in PRIVACY.md and USER-GUIDE.md, but it is **missing from the store descriptions** (STORE-DESCRIPTIONS-1.1.md, all 8 languages).
- The UI shows only the field label "Website (optional)", without saying what it is for.

Recommendation, an owner decision before the Chrome submission:
1. Add one line to the Chrome and Edge descriptions in every language, for example (en): "- Highlights the account for the site you are on (the site address you saved; the tab address is compared on your device and never stored)."
2. Add a short hint below the "Website (optional)" field (a new en/de string plus the 6 other locales). This is a UI change for 1.1.0 or 1.1.1, with its own PR and tests.

Without item 1, a reviewer can rightly ask why the extension reads the tab address.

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
