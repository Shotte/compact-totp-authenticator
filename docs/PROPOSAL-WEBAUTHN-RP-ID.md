# Proposal: a free, neutral WebAuthn RP ID for biometric access (2026-12-03)

**Owner decisions 2026-12-03 (after this proposal):**
- Organization `compact-totp-auth` created.
- **`compact-totp-auth.github.io` is the candidate permanent RP ID**, subject to the device test `docs/acceptance/S0-RPID-MIGRATION.md`.
- **Device test PASS (reported 2026-12-04):** S24 Ultra, Firefox Beta 162, Samsung Pass. Registration, PRF, sealing, other salt, and (owner report) repeated unlock. **Phone reboot PASS** (2026-12-04, §9.1). It is now the **successfully device-tested candidate RP ID** (`docs/evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md` §9).
- The minimal static Pages site stays: no JavaScript, no WebAuthn, no third-party resources.
- Production CTA requests `https://compact-totp-auth.github.io/*` only when the user enables passkey unlock.
- Synced passkeys are permitted and not considered device-bound.
- The device PIN may substitute for the fingerprint.

Status: **research and proposal only.**
- No GitHub organization is created, no permission is changed, and the extension is not modified.
- The S0 result with `cta.shotte.de` (`docs/evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md` §8) and all
  existing builds stay as they are.
- Biometric access stays outside CTA 1.1.0 (`docs/PROPOSAL-BIOMETRIC-UNLOCK.md` §10).

## 1. Requirements (owner, 2026-12-03)

No paid domain. No dependency on the owner's home network. No server for unlocking. No personal
domain in the published extension. A stable identity and a safe life cycle across updates.

`cta.shotte.de` breaks three of these:
- it is a personal domain;
- it is a CNAME to `shotte.de`, which resolves to the owner's own host (DNS lookup 2026-12-03);
- its continuity depends on a paid registration.

## 2. Browser rules for an extension's RP ID (verified)

**Firefox 150+** (bug 1956484; source `dom/webauthn/WebAuthnUtil.cpp`, `ExtensionCanClaimRpId`,
read on 2026-12-03 from `mozilla-firefox/firefox` main). An extension page may use an RP ID when:
1. it is a valid ASCII domain string;
2. it is **not a known public suffix** and not a single-label name (loopback names excepted);
3. the extension has a host permission for `https://<rpId>/` (`CanAccessURI`), or for `http://`
   when the name is a loopback name.

The extension's own `moz-extension://` origin cannot be the RP ID (bug 1693562, open).
**The check is entirely local.** Firefox does not resolve, fetch or verify anything on the
domain.

**Chromium 122+** (`chrome_web_authentication_delegate.cc`, `origins.md`; MDN):
- An extension may assert an RP ID if it has host permissions for a host that could itself assert
  that RP ID.
- It may not claim an eTLD.
- It can always use its **own extension ID** as the RP ID; then the `rp.id` field is left empty.
- This is also a local check.

**Not verified:** whether the Android credential providers check anything on the RP domain when
the caller is a privileged browser with an extension origin.
- S0 used `cta.shotte.de`, which resolves and serves the owner's host.
- No evidence shows that Samsung Pass or Google contacted it, but no evidence excludes it either.
- See the device check in §6.

## 3. `github.io` and the Public Suffix List (verified)

- `github.io` is in the private section of the Public Suffix List ("GitHub, Inc.", submitted by
  GitHub security; list fetched 2026-12-03).
- So `github.io` is a public suffix, and `<name>.github.io` is a **registrable domain** (eTLD+1).
  `<name>.github.io` passes Firefox condition 2 and Chromium's "no eTLD" rule. `github.io` alone
  would be refused.
- The PSL entry also isolates `<name>.github.io` from every other GitHub Pages site: no other
  account can claim it as an RP ID suffix.
- **DNS is a wildcard.** Every `<name>.github.io` resolves to GitHub Pages
  (185.199.108–111.153), even an unclaimed one. An unclaimed name answers HTTP 404, checked with
  `compact-totp-authenticator.github.io`.
- So **DNS proves nothing about control.** Control means who can publish a Pages site there, and
  that is only the GitHub account named `<name>`, through its repository `<name>.github.io`.

## 4. Options

| Option | Cost | Personal reference | Server | Control and risk | Verdict |
|---|---|---|---|---|---|
| **A. Dedicated GitHub organization, RP ID `<org>.github.io`** | Free | None | None (§5) | Held by the organization account. Risk: losing or releasing the name (§7) | **Recommended** |
| B. Owner's user account `shotte.github.io` | Free | **Yes** | None | Tied to the personal account | Rejected (personal) |
| C. `cta.shotte.de` (S0) | Paid domain | **Yes** | Owner's host resolves it | Registration and home host | Rejected for production; kept for the S0 evidence |
| D. `localhost` (Firefox allows loopback names with `http://localhost/*`) | Free | None | None | **Shared by every local web server and every extension with that permission.** The passkey appears as "localhost" among the user's developer passkeys. Provider support is unconfirmed | Rejected (no owned identity) |
| E. Free subdomain services (dynamic DNS, `eu.org`, `is-a.dev` and similar) | Free | None | Depends on a third party | Control rests on a third-party registry or community | Rejected (weaker control than A) |
| F. Chromium only: own extension ID as RP ID | Free | None | None | Needs **no host permission**. The IDs differ per store (Chrome, Edge), and Firefox does not support it | **Optional for Chromium** (§8) |

## 5. Must a GitHub Pages site be published?

**No, as far as the browsers are concerned.** Firefox and Chromium check the RP ID against the
host permission locally (§2), and WebAuthn itself never contacts the RP domain.
- Biometric unlocking needs **no server**.
- It works offline: the OS and the passkey provider do the verification.
- What matters is that the name **is held**, not that a site exists.

**Recommendation: no Pages site at first.**
- Every script that runs on `https://<org>.github.io` can start WebAuthn requests for this RP ID.
  An empty origin is the smallest attack surface.
- If a page is wanted for transparency ("this name is CTA's passkey domain"), use plain static
  HTML with `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`
  and no scripts.
- GitHub Pages cannot set HTTP headers, but a CSP meta tag can forbid scripts.
- **No `.well-known/webauthn` file.** Related Origin Requests are not used.

**Open point:** the provider-side behaviour on Android without a site (§2) is unverified. The
device check in §6 settles it.

## 6. Device check before any decision (proposal; nothing built)

- **What:** the same S0 procedure with the RP ID `<org>.github.io` and **no** Pages site
  published.
- **Build:** `spikes/s0-webauthn-prf/build.mjs` already takes `--rp-id`, and `validRpId` accepts
  such a name. **No code change** is needed, only a new S0 build and signing, which needs the
  owner's approval.
- **Pass:** registration, PRF on `get()`, and a stable fingerprint across unlock and a Firefox
  restart, with **Samsung Pass and Google Password Manager**.
  - Then the remaining S0 steps: phone reboot, cancel, wrong finger.
- **Fail:** if a provider refuses an RP ID without a site, repeat once with a static placeholder
  page (§5). Then a published site is a proven requirement.

## 7. Ownership risks and safeguards

| Risk | Effect | Safeguard |
|---|---|---|
| The organization is **renamed** | The old name is free **at once** (GitHub Docs). Someone else can claim `<org>.github.io` | Never rename it. Document that the RP ID is permanent |
| The organization is **deleted** | The name is free after **90 days** (GitHub Docs) | Never delete it. At least two owners, or a documented successor |
| Someone claims the name and publishes a page | That page can trigger the user's CTA passkey and receive assertions and PRF outputs, including for CTA's salt, which is treated as public. It can derive K_bio but cannot use it: the wrapped K_cv exists only in CTA's extension storage (biometric proposal §4a). Residual risk: deception (a "CTA" passkey prompt on a foreign page) | The account is not released (above). Security does not rely on salt secrecy |
| The account is compromised, or a member publishes scripts | Same as above, from the inside | Organization with only the owner (or two owners), 2FA required, no other members, no Pages repository unless needed |
| Another extension with a host permission for the RP ID (including `<all_urls>`) | It can request the CTA passkey with a user verification prompt in Firefox and Chromium, independent of who owns the domain | Same as above: without CTA's extension storage it gains nothing usable. CTA validates the origin of every assertion it uses (biometric proposal §4a.4) |
| GitHub changes Pages or the PSL | A rename of `github.io` would orphan the RP ID. Removing it from the PSL would leave the RP ID valid (a subdomain of `github.io`) | The life-cycle rule below: losing the RP ID loses no data |
| The name is squatted before creation | The chosen name cannot be used | Create the organization at the decision. Candidates are free as of 2026-12-03 (GitHub API 404): `compact-totp-authenticator`, `compact-totp`, `cta-webauthn`, `cta-passkey` |

## 8. Identity and life cycle across updates

- **The RP ID is permanent and the same for every Firefox build.** It is a build constant,
  together with the matching `host_permissions` entry `https://<org>.github.io/*`. It is never
  derived at run time.
- **Every enrolment record stores the RP ID it was made with.** A version whose RP ID differs
  treats the enrolment as unavailable.
  - The user is told: "biometric access is no longer available; unlock with the password".
  - Re-enrolment is offered.
  - **No data can be lost**, because the code-view store is derived data and the vault password
    always works (biometric proposal §7, §7a.4).
- **Changing the RP ID** in a later version is therefore safe but costs every user a re-enrolment.
  It is an owner decision with a release note, never silent.
- **The permission:**
  - the add-on asks for access to `<org>.github.io` only;
  - it has no content scripts and makes no requests to that site;
  - in Manifest V3 it is requested at run time, at enrolment (as in S0), not at install.
  - The permission policy conflict (R5.9) remains an owner decision. Option A only makes the
    domain neutral.
- **Chromium (option F):** the own-extension-ID RP ID needs no host permission. Enrolment is per
  browser profile anyway, so different RP IDs per browser cost nothing. PRF from an extension
  origin in Chromium is unverified (biometric proposal §5); it belongs to S1.

## 9. Recommendation

1. **Option A:**
   - a dedicated GitHub organization owned by the project, for example `compact-totp-authenticator`;
   - the RP ID `<org>.github.io` for Firefox (desktop and Android);
   - no Pages site, or only a script-free static page.
   - Free, neutral, no server, no home network, and the check is local in both browser engines.
2. **Safeguards:** never rename or delete the organization; 2FA; at most two owners; the RP ID is a
   documented permanent constant; enrolments store their RP ID.
3. **Before deciding:** the device check of §6, to verify that Android providers need no site.
4. **Chromium:** evaluate the own-extension-ID RP ID in S1 (option F). It avoids the host
   permission there.

## Sources

- [Bug 1956484](https://bugzilla.mozilla.org/show_bug.cgi?id=1956484): extensions may assert RP IDs of hosts they have permissions for (Firefox 150).
- Firefox source [`WebAuthnUtil.cpp`](https://searchfox.org/firefox-main/source/dom/webauthn/WebAuthnUtil.cpp) (`ExtensionCanClaimRpId`).
- [Bug 1693562](https://bugzilla.mozilla.org/show_bug.cgi?id=1693562): `moz-extension` origin as RP ID (open).
- [MDN: Use the Web Authn API in web extensions](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Use_the_web_authn_api).
- [Chromium `origins.md`](https://chromium.googlesource.com/chromium/src/+/main/content/browser/webauth/origins.md) and [`chrome_web_authentication_delegate.cc`](https://chromium.googlesource.com/chromium/src/+/HEAD/chrome/browser/webauthn/chrome_web_authentication_delegate.cc).
- [W3C public-webauthn: Chrome extensions will be able to claim site RP IDs](https://lists.w3.org/Archives/Public/public-webauthn/2023Dec/0078.html).
- [Public Suffix List](https://publicsuffix.org/list/) (`github.io`, GitHub, Inc. section).
- GitHub Docs: [deleting an organization](https://docs.github.com/en/organizations/managing-organization-settings/deleting-an-organization-account) (90 days) and [renaming an organization](https://help.github.com/articles/renaming-an-organization) (old name free at once).
