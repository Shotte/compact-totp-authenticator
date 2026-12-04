# Proposal: biometric access to TOTP codes (security concept)

Status: **roadmap and architecture only.**
- Nothing is implemented.
- The production vault format, CTA 1.0.0 and the Android test builds (1.0.0.5) are unchanged.
- Research date: 2026-12-03. Facts carry sources; items marked *unconfirmed* need a device test.
- **S0 device result (2026-12-03):** technical feasibility PASS on the S24 Ultra with Firefox Beta
  162 and Samsung Pass (`docs/evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md` §8). Not production
  readiness; see §10.
- **Not part of CTA 1.1.0.**

## 1. Owner decisions

| Date | Decision |
|---|---|
| 2026-12-03 | Biometric unlock as a high-priority roadmap item. Primary target: Firefox for Android on the Samsung Galaxy S24 Ultra; desktop evaluated separately. |
| 2026-12-03 | **Biometric authentication is only for everyday access to TOTP codes. Vault management always requires the vault password; biometrics never bypass it.** |
| 2026-12-04 | **Roadmap consolidation:** biometric unlocking of the code view is a core requirement of **CTA 1.2.0** (together with usability), not an optional follow-up. Synchronization moves to 1.3.0. Acceptance criteria and open decisions: `docs/PLAN-1.2-1.3.md` §2, §4.1. |

**Requirements of the second decision:**
1. OS-managed biometrics only. CTA never collects or stores fingerprints. *Clarified
   2026-12-03 (§4a.3):* the platform may accept the device PIN, pattern or password instead of a
   biometric. CTA cannot require a fingerprint and does not promise fingerprint-only access.
2. Biometrics may unlock the **read-only code view** (show and copy codes).
3. The vault password is required to add, change, delete, import or export accounts, and to change
   sensitive security settings.
4. Biometrics never authorize vault administration.
5. TOTP secrets stay encrypted at rest. A cosmetic UI lock is not enough.
6. Investigate a cryptographically protected, device-bound mechanism for biometric access that
   does not store the vault password.
7. Future synchronization: routine background syncing must not need repeated password entry.
8. Enrolling a new synchronization device needs explicit authorization.
9. A safe password-based recovery remains when biometrics are unavailable.
10. Evaluate feasibility, security boundaries and the impact on the vault format before any
    implementation.

## 2. The central point: read-only access still needs the secrets

A TOTP code is computed from the account's secret, so a code view without the secrets is
impossible. "Read-only" therefore cannot mean "without decryption". It must mean:
- the biometric session can decrypt **the data needed for codes**;
- it holds **no key that can produce a valid vault**.

The separation must be **cryptographic**, not only a check in the user interface (requirement 5).

**Today** (vault format v1, `src/lib/vault.js`, `src/lib/kdf.js`):
- The whole vault is encrypted with AES-256-GCM under a non-extractable key that PBKDF2 derives
  from the master password.
- A password session holds exactly that key in `storage.session`.
- Whoever holds it can read **and write** the vault.

**Consequence.** A biometric mechanism that recovers this key, or a shared data key of an envelope
format, would give the biometric session full write power, with only a policy check in the way.
That contradicts requirement 4. Such designs are therefore **rejected**: options A and B of the
earlier draft of this document.

## 3. Proposed design: a separate code-view store with its own key

| Component | Content | Key | Who can open it |
|---|---|---|---|
| **Vault** (unchanged v1 record) | All accounts, all data; the single source of truth | Password key K_pw (PBKDF2, non-extractable) | Password session only |
| **Code-view store** (new record) | Per account only what codes need: id, display name, site, secret, algorithm, digits, period; plus the vault revision it was built from | Random 256-bit **code-view key K_cv** (AES-256-GCM) | Whoever holds K_cv |
| **K_cv wrapped for the password** (new record) | K_cv encrypted under K_pw | K_pw | Password session |
| **K_cv wrapped for biometrics** (new record) | K_cv encrypted under K_bio | K_bio = HKDF-SHA-256(WebAuthn PRF output) | Only after OS user verification (section 4) |

**How the sessions use it:**
- **Password session (administration):**
  - opens the vault as today;
  - unwraps K_cv;
  - after every vault write, rebuilds the code-view store in the same write protocol, with backup
    and rollback (`docs/SECURITY.md` §7).
  - All administration stays here.
- **Biometric session (codes only):**
  - unwraps K_cv;
  - decrypts the code-view store and computes codes as today.
  - It **holds no K_pw**, so it cannot decrypt the vault, cannot produce a valid vault record and
    cannot export (exports are built from the vault and sealed under the password).
  - Administration commands are refused by the background (policy). They are also
    **cryptographically impossible**, because the session has no vault key.
- **Step-up:** in a biometric session, entering the vault password upgrades it to a password
  session. That is the only way to administration.
- **Stale store:** if the code-view store's revision does not match the vault's, the biometric view
  shows the codes it has with the notice "may be out of date; unlock with the password to update".
  It never writes.

**Sensitive settings** (lock times, biometric on/off, password change, restore, replace) need a
password session.
- Limitation: settings are stored unencrypted in `storage.local` today. The rule is therefore
  enforced by the background, not by cryptography.
- A later step could authenticate them with a MAC under K_pw.

## 4. Biometric mechanism: WebAuthn PRF (device and OS managed)

**How it works:**
- The OS performs user verification (fingerprint, face or device PIN); CTA never sees biometric
  data (requirement 1).
- A WebAuthn credential with the PRF extension (CTAP2 `hmac-secret`) returns a 32-byte output
  derived from a secret held by the authenticator and an input ("salt") chosen by CTA.
- The spec requires the user-verified secret: "MUST be the one used for when user verification is
  performed" (W3C WebAuthn Level 3, "prf").
- So the output exists only after a successful OS check, and K_bio is derived from it
  (requirement 6).

**What is stored:**
- Stored: credential id, a random 32-byte PRF input ("salt") and the wrapped K_cv. The salt is
  treated as **public**; security does not depend on its secrecy (§4a.1).
- Never stored: PRF output, K_bio, K_cv in plain form, K_pw, the password.

**Device binding:**
- The wrapped K_cv and the salt exist only in this browser profile.
- **Synced passkeys are the normal case, not an exception.** In S0, Samsung Pass registered the
  passkey with `backupEligible=true` and `backedUp=true`. Google Password Manager synchronizes
  passkeys too.
- So the authenticator secret, and with it the PRF function, is available on every device signed
  in to the provider account.
- Those devices still lack this profile's wrapped K_cv. The binding is to **this extension's
  storage in this browser profile plus the passkey**. This is profile binding, **not physical
  device binding** (§4a.2).
- A device-bound credential, such as a security key or a non-syncing provider, would bind to
  hardware. *Which Android providers offer that with PRF is unconfirmed.*

**Consequences of synchronized passkeys (design rules):**
1. **The wrapped K_cv is the profile binding.**
   - It stays in the extension's storage in this browser profile.
   - CTA never exports, backs up or synchronizes it (§7a.4).
   - Anyone who can use the synced passkey can compute the PRF output, because the salt is
     treated as public. That covers another device in the provider account, a page on the RP
     domain and another extension (§4a.4). Without the wrapped K_cv, that output opens
     nothing.
2. **The provider account is part of the trust base.**
   - A takeover of the Samsung or Google account gives the attacker the passkey on their own
     device.
   - Without a copy of this profile's wrapped K_cv, that yields nothing.
   - Users must be told this in plain words.
3. **CTA cannot enforce device-bound passkeys.**
   - The BE and BS flags come from the provider, without attestation.
   - CTA records them and may show them ("passkey is synchronized"). It does not refuse synced
     passkeys, because that would rule out the providers shipped with Android.
4. **Deleting the passkey in the provider deletes it on every synchronized device.**
   - Biometric access then fails everywhere, with a fall back to the password (life cycle below).
   - No data is lost.
5. **A new phone that receives the synced passkey has no biometric access** until the user
   re-enrols there in a password session. The salt and the wrapped K_cv did not move with it.
   That is intended.
6. **PRF stability across synchronized devices is not needed and not assumed.** K_bio is only
   used on the device that enrolled.

**Rejected alternatives:**
- **"Prompt-only"** (an assertion, then release of a stored key): the stored key would be readable
  without the prompt.
- **A non-extractable `CryptoKey` persisted in IndexedDB:** profile-bound, but no user
  verification. Anyone with extension context can use it, so it is a cosmetic lock.

**Life cycle:**

| Event | Effect |
|---|---|
| Enrolment | Only in a password session, after the password is entered again |
| Disabling | Deletes the wrapped K_cv and the salt |
| Cancellation, failed verification | Nothing changes; the password is offered |
| Changed device credentials, removed fingerprint, provider reset, lost passkey | Unwrap fails: "biometric access is no longer available; unlock with the password", then re-enrolment is offered |
| Auto-lock and idle rules | Unchanged; the same for both session types |
| Password change | K_cv stays; only "K_cv for the password" is re-wrapped |
| Restore or replace of the vault | The code-view store is rebuilt from the restored vault |

## 4a. Security clarifications (owner requirements 2026-12-03)

**1. The salt is not a secret.**

The design must stay secure if the PRF salt is disclosed. The salt is stored next to the wrapped
K_cv in the same profile, so it never was an independent factor.

**What protects the code-view secrets on the biometric path:**
- **(a)** the wrapped K_cv, which exists only in the extension's storage of this browser profile
  and is never exported, backed up or synchronized;
- **(b)** the PRF secret of the passkey, which the authenticator releases only after user
  verification;
- **(c)** control of the RP ID, which limits who can ask the user for that verification.

**With a disclosed salt:**
- An attacker who can obtain a PRF evaluation computes K_bio, but without (a) it opens nothing.
  Such an attacker is one who controls an origin or extension allowed to use the RP ID, and gets
  the user to verify.
- An attacker who has (a) has a copy of the profile, and so had the salt anyway.
- Salt secrecy therefore adds no protection, and the design does not claim any.

**Derivation with domain separation** (unchanged security, clearer purpose):
- PRF input = `SHA-256("CTA code-view PRF v1" || enrolment id)`, with a random enrolment id.
- K_bio = `HKDF-SHA-256(PRF output, salt = "CTA code-view v1", info = RP ID || credential id || enrolment id)`.

**2. Profile binding vs. physical device binding.**
- **Profile binding (provided):** biometric access works only where this extension's storage
  holds the wrapped K_cv.
- **Physical device binding (not provided):**
  - Synced passkeys (Samsung Pass and Google Password Manager, BE and BS set in S0) put the PRF
    secret on every device in the provider account.
  - A copied browser profile carries the wrapped K_cv. On desktop, file system access is
    enough. On Android the profile is app-private; whether Android backup excludes it is
    *unverified*.
- CTA texts say "this browser on this device, together with your passkey", never "only this
  phone".

**3. User verification is not fingerprint-only.**
- WebAuthn's UV flag says only that the platform verified the user. It does not say how: by
  fingerprint, face, or the device PIN, pattern or password.
- Samsung Pass and Android may fall back to the screen lock, and S0-8 (wrong finger) is meant to
  show this.
- So the security level of the biometric path equals the **device screen lock**.
- CTA must not promise fingerprint-only access. The feature is described as "unlock with your
  device's biometrics or screen lock".

**4. Other origins and extensions under the same RP ID.**

WebAuthn scopes a passkey to its RP ID, not to the calling origin. The PRF output for a given
input is the same for every caller allowed to use the RP ID: the client hashes the input the same
way for every caller. These callers can request the CTA passkey on their own:
- **a web page** whose origin may claim the RP ID. For `<org>.github.io` that is only
  `https://<org>.github.io`. The PSL entry `github.io` isolates other Pages sites, and Pages serves
  no deeper subdomains;
- **any other extension with a host permission covering the RP ID**, including `<all_urls>`
  (Firefox `CanAccessURI`, Chromium host permissions);
- **origins that a hostile RP-domain owner lists in `/.well-known/webauthn`** (Related Origin
  Requests, Chromium).

Each of them needs the user to complete a user verification prompt, which names the RP ID. None
of them can read CTA's extension storage, so none can use the result without (a).

**Requirements this places on CTA:**
- **Origin validation.** CTA accepts a PRF result only from its **own** `navigator.credentials.get()`
  call. It checks every assertion before use:
  - `clientDataJSON.type` is `"webauthn.get"`;
  - the `challenge` is the one CTA just generated;
  - the `origin` is CTA's own extension origin;
  - `rpIdHash` equals SHA-256 of the build-time RP ID;
  - the UV flag is set;
  - the credential id matches the enrolment.

  CTA never receives K_bio, a PRF output or an assertion through messaging, from a content script
  or from a web page.
- **Key separation:**
  - The RP ID and its passkey serve **only** CTA's code view: no website login, no other purpose.
  - PRF inputs and HKDF labels are CTA-specific and versioned (item 1).
  - K_bio wraps only K_cv, never K_pw or the vault key.
  - A future second use, for example sync device approval, gets its own label and its own
    enrolment.
- **No active content on the RP origin:** no Pages site, or a script-free static page with a CSP
  meta tag. No `.well-known/webauthn` file.

**5. Future test matrix** (all `not_tested` so far, apart from the S0 steps reported PASS):

| Area | Cases |
|---|---|
| Stability | Phone reboot; at least three unlocks in a row; Firefox restart (PASS in S0, repeat on the final RP ID) |
| Failure paths | Cancel; wrong finger until the PIN fallback (records whether the screen lock satisfies UV); fingerprint added or removed |
| Authenticators | Samsung Pass (S0), Google Password Manager, another provider if offered; desktop: security key, Windows Hello, macOS |
| Browsers | Firefox Release (160) and Beta on Android; Firefox desktop; Chrome and Edge (S1) |
| RP ID | The chosen zero-cost RP ID without a published site (`docs/PROPOSAL-WEBAUTHN-RP-ID.md` §6) |
| Reliability | Several clean enrol-and-unlock cycles; the first-attempt "no passkeys" failure (S0-DEVICE-FINDINGS-1 §1–§5) stays **open** until explained or reproduced |

## 5. Compatibility and technical incompatibilities

| Browser | WebAuthn from an extension page | Platform authenticator | PRF |
|---|---|---|---|
| **Firefox desktop** | Yes from Firefox 150 (bug 1956484), but the RP ID must be a domain in **`host_permissions`**; the extension's own origin is rejected (test `test_ext_webauthn.html`; bug 1693562 open) | Yes | Yes, 135/139 (bugs 1935277, 1935278, 1935280); Windows Hello PRF *unconfirmed* |
| **Firefox for Android** | **Yes, measured** (S0, Beta 162, Android 17), with the RP ID in `host_permissions`; an RP ID outside them gives `SecurityError`. Release 160 not tested | Yes (GMS FIDO2 since 68; Credential Manager on Android 14+ since 128, bug 1862132); S0: Samsung Pass | **`get()` returns PRF, measured** in S0, although MDN BCD marks it unsupported. `create()` reported `prfEnabled=true` without an output, so the first `get()` seals |
| **Chrome / Edge desktop** | Yes; the own extension ID is the RP ID; host-permission domains since M122 | Yes | Yes since 116; from an extension origin *unconfirmed* |
| **Chrome for Android** | No extensions | – | – |

No WebExtension API offers the Android Keystore or biometrics (MDN API list; `pkcs11` is not on
Android).

**Incompatibilities and impacts:**
1. **Firefox needs a new permission.** WebAuthn from CTA pages needs a host permission for a domain
   the owner controls, which serves nothing else.
   - This conflicts with "no unnecessary permissions".
   - Any page on that domain, and any extension with a host permission for it, can request
     assertions and PRF outputs for the credential. The design does not rely on salt secrecy
     against this (§4a).
   - **Owner decision.**
2. **Firefox for Android: feasible, reliability open.**
   - S0 showed WebAuthn from an extension page, with PRF on `get()`, on one device, one provider
     and the Beta channel.
   - The first attempt failed with "no passkeys available" for a just-registered passkey; the cause
     is unknown (S0-DEVICE-FINDINGS-1 §1–§5, §8).
   - The phone reboot, Google Password Manager and Firefox 160 release are not tested.
3. **Popup.** Firefox may close the popup during WebAuthn (bug 2026687). Biometric unlock would
   open a tab, which is one step more than today.
4. **Storage and write protocol.** The vault record format v1 can stay unchanged. Three new records
   are added: the code-view store and two wrapped K_cv. They must be included in:
   - backup, read-back verification and rollback (§7);
   - restore and replace (§13), and import (§14);
   - "delete all data".

   This is a storage-schema change and needs a review, even though the vault record itself does
   not change.
5. **Session model.** Today there is one session type with the vault key. The future service needs
   two levels: code view (K_cv) and administration (K_pw). Every command must be classified, and
   the refusal must be tested.
6. **Settings integrity** is policy-only until settings are authenticated (section 3).
7. **Secrets in two places at rest** (vault and code-view store), both AES-GCM encrypted. The
   code-view store must never be weaker than the vault: K_cv is random, and it is wrapped only
   under K_pw or K_bio.
8. **Desktop Windows Hello PRF** is unconfirmed; security keys and macOS are supported.

## 6. Synchronization (roadmap 1.3.0 since 2026-12-04) under this decision

**Routine background sync without a password (requirement 7):**
- The server and the transport only see **ciphertext**: vault record, code-view store and wrapped
  keys.
- A background sync uploads and downloads ciphertext and needs no vault key.
- Each device authenticates to the sync backend with its own device credential: a non-extractable
  key, never the vault password.
- **Merging** changes means decrypting the vault, so it happens at the next password session on
  that device. A fast-forward to a newer remote vault needs no decryption.
- New accounts from other devices appear in the **biometric** code view only after a password
  session on this device has rebuilt the code-view store, because K_cv stays on the device. This is
  a deliberate trade-off.

**New device enrolment (requirement 8):**
- The vault password is needed on the new device.
- An approval on an already enrolled device is needed too, for example a short pairing code shown
  on both devices.
- Every enrolled device is listed and can be revoked (roadmap R2.6).

**No transmission** of the password, K_pw, K_cv or PRF outputs (R2.8).

## 7. Recovery (requirement 9)

- **Without biometrics:** the vault password always opens the vault, and from there everything,
  including re-enrolment, is possible.
- **Losing the vault password** is unrecoverable, as today. Biometric access deliberately cannot
  replace it, because biometrics never authorize administration. A future recovery key would be a
  separate decision.

## 7a. Security review of the code-store design (owner request of 2026-12-03)

**1. Duplicated secret material and attack surface**
- The TOTP secrets exist twice at rest: in the vault (under K_pw) and in the code-view store
  (under K_cv). Both are AES-256-GCM.
- **Offline attack.** The vault can be attacked by guessing the password (PBKDF2, 600,000
  iterations). The code-view store has no password: K_cv is random. It can only be reached through
  its two wrappings:
  - K_pw: the same strength as the vault;
  - K_bio: the PRF secret of the passkey **plus** a successful OS user verification on a device
    holding the passkey. It opens only this profile's wrapped K_cv.
- **What is added** is the K_bio path. An attacker who has this browser profile's data and can
  pass user verification on any device with the passkey can read the secrets.
  - Synced passkeys widen "any device". S0 measured this with Samsung Pass (BE and BS set), and
    Google Password Manager synchronizes too; see §4.
  - The wrapped K_cv binds the attack to a copy of this profile. The salt is public and adds no
    protection (§4a.1).
  - This is the inherent price of biometric access, and it must be stated to users.
- **The password does not get weaker:** the code-view store adds no password-guessing surface.

**2. Cryptographic separation: what it guarantees and what it does not**

| Property | Guaranteed? | Why |
|---|---|---|
| A biometric session cannot read the vault key or decrypt the vault | **Yes** | It never holds K_pw; K_pw is derived only from the password |
| A biometric session cannot produce a valid vault (add, edit, delete accounts or settings inside the vault) | **Yes** | AES-GCM under K_pw; without K_pw no valid ciphertext |
| A biometric session cannot export | **Yes** | Exports are built from the vault and sealed under the password |
| A biometric session cannot **forge the code-view store** | **No**, unless signed | It holds K_cv, so faulty or compromised code in that session could write a store that decrypts correctly (wrong codes shown) |
| Storage integrity and availability: nothing deletes or overwrites records | **No** | Extension code with `storage` access can delete or overwrite any record, the vault included; that is equally true today |
| Settings in `storage.local` (lock times and others) | **No**, policy only | Unencrypted today; a MAC under K_pw would make changes detectable |

**Recommendation.** Sign the code-view store:
- An ECDSA P-256 key pair; the private key is stored **inside the vault** (password only), the
  public key next to the store.
- A biometric session can verify the store but cannot forge it. A failed verification shows "codes
  unavailable; unlock with the password".
- Settings get a MAC under a key derived from K_pw. A biometric session can read settings but not
  change them undetected.

**3. "Read-only" while the code can still write storage**
- An extension is one trust domain. The background code of a biometric session technically keeps
  `browser.storage` write access, and no browser mechanism removes it per session.
- **"Read-only" is therefore a property of the keys, not of storage access.** Without K_pw no write
  can produce a valid vault, and without the signing key no valid code-view store. Deleting or
  rolling back records stays possible for any code in the extension, as today.
- The existing backup, read-back and rollback protocol (`docs/SECURITY.md` §7) and the revision
  checks limit the damage of unintended writes.

**4. Revocation, recovery, backup, synchronization**

| Topic | Design |
|---|---|
| **Revocation** (disable biometric access, a suspected device, a changed passkey) | In a password session: delete the wrapped K_cv for K_bio and the salt, then **rotate K_cv**: re-encrypt the code-view store under a new K_cv and re-wrap it for the password. Rotation matters because the old K_cv may have been used in biometric sessions. The passkey itself is deleted in the provider by the user, and CTA explains how. |
| **Recovery** | The vault password always opens the vault. The code-view store is derived data and is rebuilt from the vault. Losing K_cv, the salt or the passkey never loses data. |
| **Backup and export** | The code-view store, wrapped keys and salt are **never** exported or backed up as user data. They are device-local, derived data. Rollback or restore of the vault marks the store stale and rebuilds it. |
| **Synchronization** | Only vault ciphertext is synced. K_cv, the salt, the wrapped keys and the code-view store stay on the device. A device that receives new vault data updates its biometric view at the next password session. A stolen sync copy contains no biometric material. |

**5. Verdict**
- **Sound** for confidentiality of the vault key and integrity of the vault itself.
- **Two additions are needed** before implementation:
  - a signed code-view store;
  - authenticated settings.
- **One limit must be documented,** because no extension design can remove it: storage
  availability against code running inside the extension.

## 8. Phases (each with an owner gate)

| Phase | Content | Exit criterion |
|---|---|---|
| **S0 – device spike** | A throwaway test extension (test ID, never published) with a test host permission. It runs `create`/`get` with PRF from a tab-opened extension page on the S24 Ultra in Firefox 160 and 162 Beta, with Google Password Manager and, if offered, Samsung Pass. Synthetic data only. | Measured: is WebAuthn allowed from the extension page; PRF on `create`; PRF on `get`; output stable across 3 unlocks, 2 browser restarts and 1 reboot. **Go/no-go for Android.** **Result 2026-12-03: technical feasibility PASS** (Beta 162, Samsung Pass; 2 unlocks and 1 restart stable). Reboot, cancel, wrong finger, Google Password Manager and Firefox 160 not tested. First-attempt "no passkeys" failure unresolved |
| S1 – desktop spike | Firefox 150+ (security key, Windows Hello, macOS), Chrome and Edge (own extension ID) | Compatibility matrix with evidence |
| S2 – architecture review | Code-view store and wrapped-key records; write protocol, rollback, restore and import; session levels and command classification; `docs/SECURITY.md` update; threat model | Owner approval of the storage schema and the permission |
| S3 – implementation behind a setting | Enrolment, code view, step-up, disable, failure states, en/de texts; unit tests with a fake authenticator; emulator tests for refusal of administration in a biometric session | Tests green, security review |
| S4 – device acceptance | Signed Android test build | Owner's device test, including "administration refused without the password" |

## 9. Recommendation

1. **The concept is consistent with the owner's decision.** A code-view store under its own key
   gives biometrics codes only and no write power. The separation is cryptographic, not cosmetic.
2. **Feasibility on the primary target is shown; production readiness is not.**
   - S0 measured WebAuthn plus PRF from a Firefox for Android extension page.
   - Reliability, other providers, the release channel and the reboot case are open (§10).
3. **Firefox needs a new host permission** for a dedicated domain in every case. This is the one
   hard conflict with the existing permission policy and needs an owner decision before S0.
4. **No implementation** before S0 and S2. If S0 fails on Android, keep the password there; do not
   ship a prompt-only shortcut.

**Sources:**
- W3C WebAuthn Level 3 ("prf").
- MDN *WebAuthn extensions*, browser-compat-data, Firefox 135 and 139 release notes.
- Bugzilla 1863819, 1935277, 1935278, 1935280, 1958716, 2008744, 1956484, 1693562, 2026687,
  1862132, 1391438, 2022389.
- searchfox `test_ext_webauthn.html`.
- Chromium `content/browser/webauth/origins.md`.
- blink-dev *Intent to Ship: WebAuthn PRF*.
- Google *Passkeys supported environments*.
- MDN *WebExtensions API* list.

## 10. Prerequisites for a future implementation (prioritized, status 2026-12-03)

Biometric access stays **outside CTA 1.1.0**. The owner decision of §1 stands:
- biometrics authorize only everyday access to TOTP codes;
- adding, changing, deleting, importing or exporting accounts and changing security settings
  always need the vault password.

| # | Prerequisite | Why | Kind |
|---|---|---|---|
| 1 | **Host permission** `https://compact-totp-auth.github.io/*` (R5.9) | **Decided 2026-12-03:** requested only when the user enables passkey unlock. Still open: verify that an optional (run-time) host permission works on every target browser, and how its revocation by the user is handled (biometric access off, password fallback) | Compatibility check |
| 2 | **RP ID `compact-totp-auth.github.io`** (`docs/PROPOSAL-WEBAUTHN-RP-ID.md`) | **Preferred candidate, device-tested 2026-12-04** (S0-DEVICE-FINDINGS-1 §9). Remaining operations rules: never rename or delete the organization, 2FA, at most two owners, the static site without scripts or third-party resources, and the RP ID as a permanent build constant. Whoever controls the site can deceive users; the codes stay protected without the wrapped K_cv (§4a) | Operations |
| 3 | **Reliability of `get()` on Android** | The first S0 attempt failed with "no passkeys" and the cause is unknown. Needs: several clean enrol-and-unlock cycles; the failure either explained or reproduced and reported to Mozilla or Samsung; a defined fallback (password, then re-enrolment) | Device tests, analysis |
| 4 | **Future test matrix** (§4a.5). Done on the new RP ID: registration, PRF, other salt, repeated unlock, **phone reboot (PASS 2026-12-04)**. Still open: cancel, unavailable passkey, PIN fallback, Firefox restart on the new RP ID (passed on the old one), Google Password Manager and other providers, Firefox Release | Phone reboot, repeated unlock (at least three in a row), cancel, wrong finger and the PIN fallback, an additional fingerprint, alternative authenticators (Google Password Manager; on desktop a security key and Windows Hello), Firefox Release | Device tests, owner |
| 5 | **Policy for synchronized passkeys** (§4) | BE and BS are normal. The trust base includes the provider account. CTA cannot enforce device binding. User texts (en and de) must say so | Decision, texts |
| 6 | **S1 desktop and Chromium matrix** | Firefox desktop (security key, Windows Hello PRF unconfirmed), Chrome and Edge with their own extension origins | Spikes |
| 7 | **S2 architecture review** | Code-view store and wrapped-key records (vault record v1 unchanged). Plus: signed code-view store (ECDSA, private key in the vault), settings MAC under K_pw, K_cv rotation on revocation, write, backup, rollback, restore and import protocol, two session levels with every command classified, threat model including synced passkeys and RP-domain control, `docs/SECURITY.md` update | Review, owner approval of the storage schema |
| 8 | **Popup flow** | Firefox may close the popup during WebAuthn (bug 2026687). Biometric unlock opens a tab | UX design |
| 9 | **S3 implementation behind a setting, then S4 device acceptance** | Including tests that refuse administration in a biometric session, and a device test that "administration without the password" is refused | Only after 1 to 7 and an owner gate |

## 11. Decisions requiring owner approval (status 2026-12-03)

1. ~~The RP ID~~: **decided and device-tested.** `compact-totp-auth.github.io`, with a static
   site without scripts (2026-12-03/04).
2. ~~The host permission~~: **decided.** `https://compact-totp-auth.github.io/*`, requested only on
   opt-in. Compatibility of the run-time request is still to be verified.
3. **The remaining device matrix** on the new RP ID, as owner device tests: cancel, unavailable
   passkey, PIN fallback, Firefox restart, Google Password Manager, Firefox Release. The phone
   reboot passed on 2026-12-04.
4. **User-facing wording:**
   - "device biometrics or screen lock";
   - "this browser on this device, together with your passkey";
   - synchronized passkeys and the provider account as part of the trust base.
5. **Acceptance of synchronized passkeys.** CTA records BE and BS and informs the user, but does
   not refuse them.
6. **The start of S1 and S2** (desktop and Chromium spikes, architecture review). Implementation
   (S3) only after these.

The first-attempt Samsung Pass failure stays an **open reliability risk**. Biometric access stays
outside CTA 1.1.0; target release 1.2.0 (owner decision 2026-12-04).
