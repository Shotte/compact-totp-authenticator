# Plan 1.2.0 and 1.3.0: acceptance criteria, packages and architecture decisions

Status: **planning only, 2026-12-04.** Owner decision 2026-12-04: two releases after 1.1.0. No
implementation of either release has started. The 1.1.0 plan (`PLAN-1.1-RELEASE.md`) is unchanged.
Requirement IDs: `ROADMAP.md`.

**How to read this document:**
- Every package is internally testable and has its own owner gate.
- Packages are **not** public releases. 1.2.0 and 1.3.0 are each published once.
- "D-…" items are open decisions (§4). An implementation package starts only after the decisions
  it depends on are approved.

## 1. Rules carried over from 1.0 and 1.1

These apply to both releases:
- Firefox users keep their encrypted vault, settings and extension ID across updates.
- The update test from the previous release is a required check.
- No plaintext TOTP secret, master password or derived key leaves the device.
- No new network access, permission or telemetry without the owner's explicit approval.
- Biometrics never authorize vault administration (owner decision 2026-12-03).
- The compact popup stays the default.
- Accessibility is not reduced.
- Every new user-facing string exists in all eight 1.1 locales, following the localization rule in
  `DEVELOPMENT.md`. Machine drafts are marked as such until reviewed.
- The S0 evidence stays as recorded, including the open first-attempt "no passkeys" observation
  (`evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md`).

## 2. CTA 1.2.0 — Usability and biometric unlocking

### 2.1 Functional acceptance criteria

**Usability (R3.1–R3.7)**

| ID | Criterion |
|---|---|
| A-U1 | **Search.** The popup has a search field that filters accounts by name and issuer as the user types. Matching is case-insensitive and diacritic-insensitive. An empty result says so. Search runs in memory only; the query is never stored. |
| A-U2 | **Favorites.** Accounts can be marked as favorites, and favorites are listed first. The mark survives a lock, a browser restart and an update. It behaves the same in password and biometric sessions, following decision D-U1. |
| A-U3 | **Ordering** (R3.6, pending D-U3). The order is user-defined, and the same order applies in the popup and on the options page. Keyboard reordering works without a mouse. |
| A-U4 | **Popup sizing.** Width and height can be set within bounds the browser allows, and the compact default stays unchanged. The Android layout of 1.1 is not affected. R3.2 (mouse resizing) is closed by a documented investigation result, and implemented only if the browsers allow it. |
| A-U5 | **Keyboard.** Up and Down move between rows, Home and End jump, and Enter or Space copies (#46). Focus stays visible. Search is reachable without the mouse, and Escape clears it. |
| A-U6 | **Screen readers.** Rows announce name, issuer, code and remaining time in a usable form, verified with NVDA on Windows and TalkBack on Android. The result is recorded as evidence, closing the 1.0 limitation "screen-reader output not verified". |

**Biometric unlocking (R5.1–R5.10)**

| ID | Criterion |
|---|---|
| A-B1 | **Enrolment.** It needs an open password session. It uses a WebAuthn platform authenticator with user verification and PRF, under the RP ID `compact-totp-auth.github.io`. The host permission is requested only at that moment. |
| A-B2 | **Code view.** After biometric or device screen-lock verification (PIN or pattern accepted where the platform offers it), the user sees and copies codes. It is not called fingerprint-only. |
| A-B3 | **Administration refused.** In a biometric session, adding, editing, deleting, importing, exporting, restoring, replacing, changing the password and changing security settings are all refused. The refusal is cryptographic (no vault key in the session) and enforced by policy in the background. Tests cover every command. |
| A-B4 | **Step-up.** Entering the vault password in a biometric session upgrades it to a password session. This is the only path to administration. |
| A-B5 | **Fallback.** A cancelled, failed or unavailable passkey, a revoked host permission or a missing PRF leads to the password prompt with a clear message. No data is lost, and nothing is retried silently. |
| A-B6 | **Freshness.** A code-view store older than the vault shows the codes it has with the "may be out of date" notice. It never writes. |
| A-B7 | **Disable and remove.** Turning biometric access off deletes the wrapped K_cv for biometrics. Re-enabling it needs the password. Removing the passkey at the provider leads to A-B5. |
| A-B8 | **Integrity.** A tampered code-view store, a tampered wrapped key or tampered settings are detected and refused (signature and MAC, decision D-B2). The password path stays usable. |
| A-B9 | **Vault compatibility.** Vault record v1 is unchanged. Updating from 1.1.0 keeps all accounts. A user who never enables biometrics sees no new permission prompt and no behaviour change. |
| A-B10 | **Platforms.** On Firefox for Android (primary target), the full flow is device-accepted on the S24 Ultra in Firefox Release and Beta. Desktop Firefox, Chrome and Edge either pass A-B1–A-B8 or hide the option with an explanation (decision D-B8). |
| A-B11 | **Device matrix closed.** The S0 open items are closed: cancel, wrong finger, PIN fallback, repeated unlock (at least 3 in a row), Firefox restart on the new RP ID, Google Password Manager, Firefox Release. The first-attempt "no passkeys" incident is either explained or reproduced and reported. Proposal §10 items 3 and 4. |

### 2.2 Internal packages (one public release)

| Package | Content | Gate |
|---|---|---|
| **U1** Search and favorites | A-U1, A-U2 (after D-U1), A-U3 (after D-U3) | Browser suite and Android emulator checks green |
| **U2** Popup sizing | A-U4, R3.2 investigation note | Desktop and Android layout checks; owner visual review |
| **U3** Keyboard and screen reader | A-U5, A-U6 | Keyboard checks in CI; NVDA and TalkBack evidence |
| **S1** Desktop and Chromium spike | PRF matrix: Firefox desktop (security key, Windows Hello, macOS), Chrome, Edge; run-time optional host permission and its revocation on every target (proposal §10 item 1) | Compatibility matrix with evidence → decision D-B8 |
| **S2** Architecture review | Decisions D-B1–D-B7; storage schema; session levels with every command classified; threat model; `SECURITY.md` update | **Owner approval of the storage schema** |
| **S3** Implementation behind a setting | A-B1–A-B9; fake authenticator for unit tests; emulator checks for refused administration; texts in 8 locales | Tests green, security review |
| **S4** Device acceptance | Signed Android test build (test ID); A-B10, A-B11 | Owner device test, including "administration refused without the password" |
| **RC-1.2** | Release candidate: update test from 1.1.0, full CI matrix, store texts, release notes | Owner release approval |

**Order and dependencies:**
- U1–U3 are independent of S1–S4.
- U1 depends on D-U1, because favorites touch the biometric write rules.
- S3 starts only after the S2 approval.
- Nothing in 1.3 starts implementation before S2, because the sync design depends on the
  code-view key model.

## 3. CTA 1.3.0 — Encrypted backup and automatic cross-device synchronization

### 3.1 Functional acceptance criteria

| ID | Criterion |
|---|---|
| A-S1 | **One-time setup.** On the first device the user enters the WebDAV/Nextcloud URL and credentials once. The host permission for that origin is requested at run time. Afterwards synchronization runs on its own. |
| A-S2 | **Enrolling another device.** It needs the vault password on the new device **and** an approval on an already enrolled device (pairing with a short comparison code or QR, D-S3). No file is copied by hand. |
| A-S3 | **Automatic synchronization.** Changes on one device reach every other enrolled device without user action while the browser runs, within a defined interval (D-S7). The status (last sync, pending, error) is visible. |
| A-S4 | **Offline.** Every function except syncing works without the network. Changes made offline are synchronized when the device is back online (eventual consistency). |
| A-S5 | **Conflicts.** Concurrent edits of different accounts merge without loss. Concurrent edits of the same account are resolved by a documented rule (D-S1), and the user is never left with a silent overwrite. |
| A-S6 | **Deletions.** A deletion propagates to every device. An offline device or a rolled-back server cannot resurrect a deleted account (tombstones, D-S1, D-S6). |
| A-S7 | **Untrusted server.** The server sees only ciphertext and metadata needed for transport. Rollback, replay, fork and substitution are detected and reported, never applied silently. |
| A-S8 | **Revocation.** An enrolled device can be revoked from any other password session. A revoked device can no longer upload or download, and the keys it held are rotated (D-S5). |
| A-S9 | **Password change.** A changed vault password reaches every device. No device can write back an older key generation. |
| A-S10 | **Backup and recovery.** The user can create an encrypted backup and restore it on a new installation without sync. Previous states can be recovered (R2.5). An encrypted export can be imported into a non-empty vault with preview and without overwriting (#17, R4.5). Backup reminders exist (R4.4). |
| A-S11 | **Platforms.** It works across the 1.1 platforms: Firefox desktop, Chrome, Edge, Firefox for Android. Android background limits are documented, and sync runs at least while the browser is in use (D-S7). |
| A-S12 | **Biometric code view.** It shows synchronized changes after the next unlock, as defined by D-S2. It never gains administration rights through sync. |
| A-S13 | **No secret transmission.** The vault password, K_pw, K_cv, PRF outputs and plaintext secrets never leave the device (R2.8). Backend credentials are stored as a protected secret class (D-S4). |
| A-S14 | **Opt-in.** A user who does not set up sync makes no network request and sees no new permission prompt. |

### 3.2 Internal packages (one public release)

| Package | Content | Gate |
|---|---|---|
| **Y0** Analysis and threat model | D-S1–D-S8, the server and network threat model, privacy and AMO / Chrome Web Store data declarations, #24 updated | **Owner approval of permissions, privacy and threat model** (ROADMAP: first network access) |
| **Y1** Backup and recovery | A-S10. Backup format and versioning, previous states, #17 import into a non-empty vault, reminders | Unit and browser tests; update test |
| **Y2** Key hierarchy and format | D-S5 outcome. If a random vault data key or format v2 is chosen: migration from v1 with backup and rollback, and tests for interrupted migration | Security review; update test from 1.2.0 |
| **Y3** WebDAV transport | Optional host permission, conditional requests (ETag/If-Match), credential storage (D-S4), a test WebDAV server in CI (local, synthetic) | Transport tests, no network on the non-sync paths |
| **Y4** Sync engine | Change log or record model (D-S1), merge, conflicts, tombstones, offline queue, freshness and rollback detection; A-S3–A-S7, A-S9 | Multi-device simulations in CI (2–3 profiles), fault injection |
| **Y5** Enrolment and revocation | A-S2, A-S8. Pairing protocol (D-S3), device list, key rotation | Protocol tests, security review |
| **Y6** Cross-platform | A-S11, A-S12. Firefox desktop, Chrome, Edge, Android emulator; background limits | Required checks green |
| **Y7** Device acceptance | Real Nextcloud instance chosen by the owner, desktop plus S24 Ultra, signed test builds | Owner device test |
| **RC-1.3** | Release candidate: update test from 1.2.0, full CI matrix, privacy texts, store declarations | Owner release approval |

**Order and dependencies:**
- Y0 comes first.
- Y1 can run in parallel with Y2 and Y3.
- Y4 needs Y2 and Y3; Y5 needs Y2.
- Y6 and Y7 come last.

## 4. Open decisions (security-critical ones marked ★)

### 4.1 Release 1.2.0

| ID | Decision | Options and notes |
|---|---|---|
| D-U1 ★ | **Where favorites and order are stored** | (a) In the vault: favoriting needs a password session, and the biometric view only reads. (b) A separate unencrypted UI preference holding only account IDs: it can be changed in a biometric session, but leaks which accounts are favorites, which is minor. (c) Authenticated under K_cv. Recommended: (a) or (c), to keep "biometric sessions never write vault data" literally true. |
| D-U2 | Popup size limits per browser | Firefox and Chromium cap popup size (about 800 × 600). Android popups are full-screen tabs. |
| D-U3 | R3.6 drag-and-drop ordering in 1.2.0? | The 2026-12-04 decision does not name it. It is kept in 1.2.0 pending confirmation. |
| D-B1 ★ | **Key separation** | K_pw (vault, PBKDF2) ≠ K_cv (random, code view) ≠ K_bio. K_bio = HKDF-SHA-256(PRF output, a fixed CTA-specific info label, a public salt). The PRF output and K_bio are used for nothing else: not for sync, not for backend credentials. The PRF salt is public and fixed per enrolment. Each future purpose gets its own label and its own random key. Proposal §4a. |
| D-B2 ★ | **Integrity of the code-view store and settings** | Proposal §7a: an ECDSA-signed code-view store (private key inside the vault) and a settings MAC under K_pw, versus a simpler MAC under K_cv, which a biometric session could forge. Recommended: signature. |
| D-B3 ★ | **Session levels and command classification** | Every background command is assigned to a level: none, biometric or password. The default is password. Tests are generated from that table. |
| D-B4 | Popup flow | Firefox may close the popup during WebAuthn (bug 2026687). Biometric unlock opens a tab. Decide whether the popup offers it or redirects. |
| D-B5 | Synced passkeys | Accepted (owner decision 2026-12-04). BE and BS are recorded and the user is informed. The final en/de wording is still to be chosen (proposal §11 item 4). |
| D-B6 ★ | **Revocation and K_cv rotation** | Disabling biometrics, removing a passkey or a suspected compromise rotate K_cv and re-encrypt the code-view store in a password session. |
| D-B7 ★ | **RP-ID operations** | `compact-totp-auth.github.io` becomes a permanent build constant. The organization is never renamed or deleted, has 2FA and at most two owners, and the site has no scripts. Proposal §10 item 2. |
| D-B8 | **Platform scope for the 1.2.0 release** | Firefox for Android is required. Desktop Firefox, Chrome and Edge depend on S1; Windows Hello PRF is unconfirmed. Decide whether 1.2.0 ships if a desktop browser lacks PRF; the recommendation is yes, with the option hidden there. |
| D-B9 | Chromium RP ID | Chromium extensions can use the `github.io` RP ID with a host permission, or their own extension ID. Decide whether credentials are shared across browsers; they are separate either way, one enrolment per browser. |

### 4.2 Release 1.3.0

| ID | Decision | Options and notes |
|---|---|---|
| D-S1 ★ | **Sync data model** | (a) The whole vault as one ciphertext object (today's v1 format): simple, but every merge needs decryption, and deletions need tombstones inside the vault. (b) Per-account encrypted records plus a signed manifest: finer merges, but more metadata (account count, change times) is visible to the server. Conflict rule per account: last-writer-wins with a vector clock, or user choice. |
| D-S2 ★ | **Automatic sync versus "merge only in a password session"** | This is the central conflict between R2.9 and R2.11. A merge needs the vault key, but the background has no vault key without a password. Options: (a) merge at the next password unlock, which is safe, but changes are invisible until then; (b) an unattended device key that can decrypt the vault, which makes changes immediate but means the secrets can be decrypted at rest without the user, a real weakening; (c) **recommended:** each device has a key pair, with the private key wrapped under K_cv. A device in a password session encrypts code-view updates to every enrolled device's public key. The receiving device applies them at its next biometric or password unlock, and vault merges stay in password sessions. This keeps "no unattended decryption" and still needs no manual step. |
| D-S3 ★ | **Enrolment protocol** | The vault password on the new device, plus an authenticated key exchange (for example ECDH) with a short comparison code or QR shown on both devices. The enrolled device approves in a password session. No key travels in clear through the server. |
| D-S4 ★ | **Backend credentials (new secret class)** | Background sync needs the WebDAV credential without the user present. Options: (a) encrypted under a non-extractable device key, so it is usable by the extension at rest but grants only ciphertext access; (b) entered per session, which breaks automatic sync. Recommended: (a), with a Nextcloud app password the user can revoke. This must be stated in the privacy texts. |
| D-S5 ★ | **Key hierarchy and revocation** | Today the vault key derives from the password. A revoked device that knows the password can still decrypt old and new ciphertext. Real revocation needs a random vault data key wrapped under K_pw, which can be rotated. That is a **vault format change (v2)** with a migration. Decide v2 versus accepting "revocation blocks transport only". |
| D-S6 ★ | **Freshness and rollback** | Signed, monotonically increasing revisions per device, a generation counter for password changes and key rotations, and fork detection. The signing key is per vault and stored inside the vault. |
| D-S7 | **Schedule and Android limits** | `alarms` (already granted) for periodic sync, plus sync on unlock and on change. Firefox for Android suspends extension backgrounds, so sync runs only while the browser is active. Decide the interval and whether that limit is acceptable. |
| D-S8 | **Permissions and declarations** | An optional host permission for the user's origin only. Firefox `data_collection_permissions` must change from "none" to a declared category, or stay "none" if only user-directed ciphertext is sent (to verify against AMO policy). Chrome Web Store disclosures also need review. |
| D-S9 | R4.2 and R4.3 (further import and export formats) | Not named in the 2026-12-04 decision. They are in the backlog until the owner places them. |

## 5. Issue and milestone mapping (2026-12-04)

| Issue | Content | Milestone |
|---|---|---|
| #46 | Arrow-key navigation (R3.3, R3.7) | 1.2.0 |
| #60 | Usability: search, favorites, ordering, popup sizing (R3.1, R3.2, R3.4–R3.6) | 1.2.0 |
| #61 | Biometric code-view unlocking (R5.1–R5.10) | 1.2.0 |
| #24 | Encrypted automatic synchronization, WebDAV first (R2.1–R2.14) | 1.3.0 |
| #17 | Import an encrypted export into a non-empty vault (R4.5) | 1.3.0 |
| #22, #56, #31 | 1.1.0 | unchanged (no milestone change; the 1.1.0 plan stays as it is) |
