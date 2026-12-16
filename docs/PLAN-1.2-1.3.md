# Plan 1.2.0 and 1.3.0: acceptance criteria, packages and architecture decisions

Status: **planning, 2026-12-04; scope expanded 2026-12-10 (§0).** Owner decision 2026-12-04: two
releases after 1.1.0. 1.2.0 work has started (U3 #103, U1 search #104, S1/S2 #102; S3 authorized
2026-12-10); nothing of 1.3.0 has started. The 1.1.0 plan (`PLAN-1.1-RELEASE.md`) is unchanged.
Requirement IDs: `ROADMAP.md`.

**How to read this document:**
- Every package is internally testable and has its own owner gate.
- Packages are **not** public releases. 1.2.0 and 1.3.0 are each published once.
- "D-…" items are open decisions (§4). An implementation package starts only after the decisions
  it depends on are approved.

## 0. Owner scope decision 2026-12-10 ("CTA 1.2.0 — Owner Scope Expansion")

It extends the 2026-12-04 structure. Nothing below is deleted; moved items are marked where they
were.

| Item | Before | After 2026-12-10 |
|---|---|---|
| Usability R3.1–R3.7, biometrics R5.1–R5.10, S2 revision 2 architecture (PR #102, all six §11 decisions approved, S3 authorized) | 1.2.0 | 1.2.0, unchanged |
| R3.6 ordering | 1.2.0 pending D-U3 | 1.2.0, confirmed (D-U3 resolved) |
| R4.4 backup reminders | 1.3.0 | **1.2.0** |
| R4.5 improved recovery, including selective import into an existing vault (#17) | 1.3.0 | **1.2.0** |
| R4.2, R4.3 additional import and export formats | backlog (D-S9) | **1.2.0, subject to the F0 assessment** |
| Remaining local UX: popup sizing, keyboard and screen reader, Android font scaling, QR workflow refinements, outstanding 1.1.x usability defects | partly 1.2.0, partly milestone 1.1.1 | 1.2.0; the 1.1.x defects ship in the separate 1.1.1 maintenance release (confirmed 2026-12-10), with M1 (R3.8) as the fallback for anything not shipped |
| Automatic encrypted cross-device and cross-browser sync, central storage, WebDAV transport, device enrolment and revocation, distributed conflict management, cross-device key rotation (R2.1–R2.14) | 1.3.0 | 1.3.0, now its only theme |

Existing features stay unchanged unless a focused improvement is needed. The rules of §1 apply to
every new package; in particular the new backup, import and export work adds **no permission and no
network access** unless the owner decides otherwise (§2.4).

**Owner decision 2026-12-14 ("Variant B"):** the integrated `main` `05ab281` is a development
baseline, not the release candidate. U1 favorites and ordering, U2 popup sizing, BR1, BR3 and the
F2 evaluation are completed before the 1.2.0 RC; F2 adds a format only if it brings real
compatibility value. Desktop biometrics may be deferred while they stay unavailable on desktop.
#85 is reviewed for inclusion before the RC. UI proposals: `docs/UI-PROPOSAL-1.2-LOCAL.md`.
Status 2026-12-15: the approved packages are merged (#119–#123, #129); RC1 `1.1.90` is built,
unsigned: build evidence [`docs/evidence/1.2-rc1/BUILD.md`](evidence/1.2-rc1/BUILD.md), acceptance checklist
[`docs/acceptance/RC-1.2.0-ABNAHME.md`](acceptance/RC-1.2.0-ABNAHME.md).

## 1. Rules carried over from 1.0 and 1.1

These apply to both releases:
- Firefox users keep their encrypted vault, settings and extension ID across updates.
- The update test from the previous release is a required check.
- No plaintext TOTP secret, master password or derived key leaves the device.
- No new network access, permission or telemetry without the owner's explicit approval.
- Biometrics never authorize vault administration (owner decision 2026-12-03).
- The compact popup stays the default.
- The UX principles and the UX acceptance gate (owner decision 2026-12-10, `DEVELOPMENT.md`) apply
  to every package; owner visual acceptance is a gate where the UX changes materially (§2.5).
- Accessibility is not reduced.
- Every new user-facing string exists in all eight 1.1 locales, following the localization rule in
  `DEVELOPMENT.md`. Machine drafts are marked as such until reviewed.
- The S0 evidence stays as recorded, including the open first-attempt "no passkeys" observation
  (`evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md`).

## 2. CTA 1.2.0 — Usability, biometric unlocking, local backup and recovery, import and export

### 2.1 Functional acceptance criteria

**Usability (R3.1–R3.7)**

| ID | Criterion |
|---|---|
| A-U1 | **Search.** The popup has a search field that filters accounts by name and issuer as the user types. Matching is case-insensitive and diacritic-insensitive. An empty result says so. Search runs in memory only; the query is never stored. |
| A-U2 | **Favorites.** Accounts can be marked as favorites, and favorites are listed first. The mark survives a lock, a browser restart and an update. It behaves the same in password and biometric sessions, following decision D-U1 (decided 2026-12-10: a `favorite` field in the vault, set only in a password session, read-only in the biometric view; S2 §10). |
| A-U3 | **Ordering** (R3.6, confirmed 2026-12-10). The order is user-defined, and the same order applies in the popup and on the options page. Keyboard reordering works without a mouse. Like favorites, the order is vault data and changes only in a password session. |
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

**1.1.x defects and QR workflow refinements (R3.8, added 2026-12-10)**

Each issue already carries its own acceptance criteria; they apply unchanged.

| ID | Criterion |
|---|---|
| A-M1 | #84: a repeated QR scan reuses a CTA settings tab only when it reports no unsaved state; otherwise a new tab opens and nothing in the open tab changes. |
| A-M2 | #85: Escape in the screen-region selection returns to the originating view (option (b) in the issue: close the tab and return to the source page; owner preference 2026-12-10, confirmed; 1.1.1). It never changes an account and announces its status once. |
| A-M3 | #86: the options page never shows an empty account list for an existing vault after an update; an unreachable background leads to a visible retry state, not an empty table. |
| A-M4 | #93: after a language-change reload that discarded a replace preview, the restore section says so. |
| A-M5 | #100: on Android the account name, code and row height follow the font-size setting; 16 px is unchanged from 1.1.0 (PR #101). |
| A-M6 | #94: the priority 1 English source wording is corrected in every locale; priority 2–3 items are handled or left open with a reason. |

**Local backup and recovery (R4.4, R4.5, moved from 1.3.0 on 2026-12-10)**

These replace the backup and recovery parts of A-S10 (§3.1), which stay listed there for history.

| ID | Criterion |
|---|---|
| A-R1 | **Selective import into an existing vault** (#17). An encrypted `cta-export` is imported into a non-empty vault with a preview (`planImport` statuses), a per-account selection and a fresh master-password check. Import is append-only: no existing account is changed or removed. Duplicates and conflicts follow D-I1. The apply is bound to the previewed vault revision and file hash; a stale preview is refused. |
| A-R2 | **Recovery workflow.** The options page offers one clear entry point that explains the three paths: restore into an empty vault (1.0, §13.4), replace from a backup (#25, §13.4a) and merge (A-R1), and the previous-vault-state restore. Wording follows #94 priority 1. The existing paths keep their behaviour and their tests. |
| A-R3 | **Backup reminders** (#106). A configurable reminder inside the existing backup settings area appears when no encrypted backup exists, or when the vault changed and 30 days have passed since the last encrypted backup (D-K2). There is no popup banner and no system notification. It can be turned off and stores only non-sensitive local metadata (D-K1). |
| A-R4 | **No regression.** Restore into an empty vault, replace from a backup, the previous-vault state and the commit protocol (SECURITY.md §7) behave as in 1.1.0. Fault-injection tests cover the new write paths. |

**Additional import and export formats (R4.2, R4.3, placed in 1.2.0 on 2026-12-10)**

| ID | Criterion |
|---|---|
| A-F1 | **Assessment first.** The F0 document lists every candidate format with its specification source, sample files (synthetic), field mapping, loss cases, encryption and KDF, parser approach and licence, and a threat delta. The owner approves the format list (D-F1–D-F4) before F1/F2 start. Formats not approved stay out. |
| A-F2 | **Import.** Each approved format goes through the A-R1 pipeline (preview, selection, duplicates, append-only commit). Unsupported entries (for example HOTP or non-standard OTP types) are listed with a reason and never silently dropped. Malformed, oversized or over-limit files are refused with a `reason_…` code. |
| A-F3 | **Export.** Each approved export format is lossless for the accounts it contains or refuses the incompatible accounts by name, as the legacy `totp.json` export does today (SECURITY.md §13.3). A plaintext format needs the fresh master password, a warning and the confirmation checkbox. |
| A-F4 | **Fixtures and limits.** Every format has synthetic fixtures (`CTA-SYNTHETIC-*` or RFC keys), malformed-input tests and the 1,000-account limit. No real secret enters the repository. |

### 2.2 Internal packages (one public release)

| Package | Content | Gate |
|---|---|---|
| **S0** Feasibility (done) | WebAuthn PRF from an extension page on the S24 Ultra | Done 2026-12-03/04: `evidence/1.1-b3/S0-DEVICE-FINDINGS-1.md` |
| **U1** Search and favorites | A-U1 (PR #104), A-U2 (D-U1 decided 2026-12-10), A-U3 (D-U3 resolved 2026-12-10). Favorites and order are vault writes: they follow the S3 write rules (cv_store rebuild, S2 R-5) | Browser suite and Android emulator checks green |
| **U2** Popup sizing | A-U4, R3.2 investigation note | Desktop and Android layout checks; owner visual review |
| **U3** Keyboard and screen reader | A-U5, A-U6 | Keyboard checks in CI; NVDA and TalkBack evidence |
| **S1** Desktop and Chromium spike | PRF matrix: Firefox desktop (security key, Windows Hello, macOS), Chrome, Edge; run-time optional host permission and its revocation on every target (proposal §10 item 1) | Compatibility matrix with evidence → decision D-B8 |
| **S2** Architecture review | Decisions D-B1–D-B7; storage schema; session levels with every command classified; threat model; `SECURITY.md` update | **Owner approval of the storage schema** — approved 2026-12-10 (`S2-ARCHITECTURE-1.2.md` §11, PR #102), S3 authorized |
| **S3** Implementation behind a setting | A-B1–A-B9; fake authenticator for unit tests; emulator checks for refused administration; texts in 8 locales | Tests green, security review, gates G-S3-1..6 (`S2-ARCHITECTURE-1.2.md` §12), plus the **mandatory upgrade and security regression checks for migrated lock settings** (owner approval 2026-12-10) |
| **S4** Device acceptance | Signed Android test build (test ID); A-B10, A-B11 | Owner device test, including "administration refused without the password" |
| **M1** 1.1.x defects (R3.8) | Only the 1.1.x items not shipped in 1.1.1 when RC-1.2 is cut (A-M1–A-M6); 1.1.1 is the planned vehicle (confirmed 2026-12-10) | Each issue's own criteria; owner retest of the UX items |
| **BR0** Backup and recovery decisions | Owner decisions D-I1, D-I2, D-K1, D-K2, D-R1, D-R2 (§2.4); `SECURITY.md` §13 update draft | **Owner approval**: D-I1, D-I2, D-K1, D-K2, D-P1 approved 2026-12-10; D-R1, D-R2 open, not blocking |
| **BR1** Selective import (#17) | A-R1, A-R4. Reuses the C5 preview and import cache; password session only (S2 §3) | Unit tests from #17 (wrong passwords, expiry or lock during PBKDF2, concurrent write, stale preview, partial selection, 1,000 limit); browser checks; fault injection |
| **BR2** Backup reminders (#106) | A-R3 | Unit tests for the stored state and its tampering; browser checks; no new permission (manifest diff empty) |
| **BR3** Recovery workflow | A-R2 | Browser checks for each path; owner visual review; regression of §13.4/§13.4a tests |
| **F0** Format assessment (#105) | A-F1: candidate formats, specs, fixtures, parser and licence review, threat delta, and the interoperability validation required by D-F1 (Aegis, 2FAS) | D-F1–D-F4 approved 2026-12-10; the owner approves F0's format list within those decisions |
| **F1** Foreign-format import (#105) | A-F2, A-F4 for the approved formats, on the BR1 pipeline | Unit and fuzz-style malformed-input tests; browser checks |
| **F2** Export formats (#105) | A-F3, A-F4 for the approved formats | Round-trip and loss tests; unencrypted-export confirmation checks |
| **RC-1.2** | Release candidate: update test from 1.1.0, full CI matrix, store texts, release notes | Owner release approval |

**Order and dependencies:**
- U1–U3, M1 are independent of S1–S4. U2 starts after #101 (CSS overlap).
- U1 favorites and ordering depended on D-U1/D-U3; both are settled (2026-12-10).
- S3 starts only after the S2 approval (given 2026-12-10).
- BR1, BR2, BR3 start only after BR0 (decisions approved 2026-12-10). F1 and F2 start only after
  F0. F1 needs BR1 (shared pipeline).
- **Interaction with S3:** every import is a vault commit. Once S3 is merged, each new write path
  must rebuild and verify `cv_store` and preserve `favorite` and `security` (S2 §6, test R-5);
  imports stay password-level (S2 §3). If BR1/F1 merge before S3, S3 extends R-5 to cover them; if
  after, BR1/F1 include that coverage. `cta-export` carries `favorite` as an account field (S2 §10);
  foreign formats cannot, which is a loss case for F2.
- Nothing in 1.3 starts implementation before S2, because the sync design depends on the
  code-view key model.

**Release organization (owner recommendation, confirmed 2026-12-10).**
- **1.1.1** is a focused maintenance release. #84, #85, #86, #93, #94 and #100 stay in milestone
  `1.1.1`, and PR #101 targets it.
- **1.2.0** is the consolidated release for local functionality.
- **1.3.0** is automatic multi-device synchronization.
- M1 covers only 1.1.x items that have not shipped in 1.1.1 when RC-1.2 is cut. It is a safety net,
  not planned work.

### 2.3 Audit of local requirements (2026-12-10)

Checked against `ROADMAP.md`, this plan, open issues, milestones and open PRs. Local, non-sync items
not covered by the owner's list:

| Item | Status | Proposed handling |
|---|---|---|
| #8 / `SECURITY.md` §12.5 recovery with an unverifiable vault generation | proposal only; issue closed 2026-11-20 | owner decision D-R1 (recommendation: stays out; restore from an encrypted export covers the case) |
| R2.5 previous-state recovery | 1.3.0 (part of A-S10) | owner decision D-R2 (recommendation: stays in 1.3.0; the 1.0 previous-vault copy covers the local single step, multi-revision history belongs to the sync revision model) |
| #31, #75 Windows CI reliability | no milestone (infrastructure) | not a feature; RC-1.2 needs the required checks green, unchanged |
| R1.4 Brave, Vivaldi, Opera | compatibility-tested, not officially supported | unchanged; not a 1.2.0 requirement unless the owner says so |

### 2.4 Security decisions needed before implementation (import, export, backup)

None of these is decided here. Each is an owner decision; the recommendation is the planner's.
Packages BR1–BR3 wait for BR0, F1–F2 wait for F0.

**Status 2026-12-10:** the owner explicitly approved D-F1–D-F4, D-I1, D-I2, D-K1, D-K2 and D-P1 as
recommended ("Owner Approval: Import, Export, Backup and UX"; the review "S3 UX Review and Local
Feature Decisions" had proposed them).
- The decided wording is in each row.
- BR0 is complete for these decisions; **BR1–BR3 and F1–F2 are unblocked**, still subject to their
  UX gates (§2.5, `DEVELOPMENT.md`).
- F1/F2 still start from the F0 assessment, which produces the interoperability validation that
  D-F1 and D-F2 require.
- D-R1 and D-R2 are still open; neither blocks BR1–BR3.

| ID | Decision | Options and recommendation |
|---|---|---|
| D-F1 ★ | **Which foreign import formats** | Candidates to assess in F0: a plain text list of `otpauth://` URIs; Google Authenticator `otpauth-migration://` (QR or URI, protobuf payload; deferred to R4.2 since 1.1); Aegis JSON (plain and encrypted); 2FAS backup (plain and encrypted); others only on request. **Recommendation:** start with the `otpauth://` list and `otpauth-migration://` (through the existing QR pipeline), add Aegis and 2FAS only if F0 finds a stable public format description and synthetic fixtures. No reverse-engineered or undocumented formats.<br>**Decided 2026-12-10 (owner approval "Owner Approval: Import, Export, Backup and UX"):** prioritize `otpauth://` URI lists and Google Authenticator migration; Aegis and 2FAS only after a documented interoperability validation with stable formats and synthetic fixtures. |
| D-F2 ★ | **Plaintext versus encrypted foreign files** | Plaintext files hold secrets in clear, and CTA cannot remove the source file. Encrypted foreign files may need a KDF that WebCrypto lacks (for example scrypt), which means new third-party code and attacker-chosen cost parameters. **Recommendation:** accept plaintext files with a clear "delete the source file" notice; accept an encrypted format only if its KDF is in WebCrypto or a small pinned, reviewed implementation is approved (THIRD-PARTY.md), with hard caps on KDF parameters; decrypt only in the background; never persist the file or the decrypted payload beyond the C5 cache lifetime.<br>**Decided 2026-12-10 (owner approval "Owner Approval: Import, Export, Backup and UX"):** plaintext import allowed with a clear security warning; encrypted foreign formats require validated KDF implementations, parameter limits and a security review. |
| D-F3 ★ | **Parser trust boundary** | File size cap, the 1,000-account limit, the existing per-URI 2 KB limit, strict schema, per-entry rejection with reasons, and a hand-written minimal protobuf decoder versus a library. **Recommendation:** hand-written decoder limited to the migration fields, with malformed-input tests; no `eval`, no dynamic code; unknown fields ignored, unknown OTP types refused per entry.<br>**Decided 2026-12-10 (owner approval "Owner Approval: Import, Export, Backup and UX"):** strict parser boundaries, file-size and account limits, malformed-input handling, minimal protobuf decoding. |
| D-F4 ★ | **Which export formats, and QR export** | Additional plaintext formats (for example an `otpauth://` list or Aegis plain JSON) widen the plaintext exposure; encrypted foreign exports need their KDFs; showing secrets as QR codes on screen is a new exposure. **Recommendation:** at most one interoperable plaintext format (`otpauth://` list) behind the existing fresh-password, warning and checkbox flow, lossless or refusing by name; no encrypted foreign export and no QR export in 1.2.0.<br>**Decided 2026-12-10 (owner approval "Owner Approval: Import, Export, Backup and UX"):** the encrypted CTA export stays the priority; at most one additional plaintext format, with explicit authentication and warnings; no QR export. |
| D-I1 ★ | **Merge semantics and duplicates for selective import** (#17, F1) | #17 already fixes: append-only, the same normalized secret is a duplicate and skipped, the name alone never proves a duplicate, bound to vault revision and file hash. Open: (a) same secret with different algorithm, digits or period; (b) name conflicts; (c) imported `favorite` and position. **Recommendation:** (a) shown as a conflict and skipped by default, never merged into the existing account; (b) the existing `name-conflict` / `needs-name` rename step; (c) imported accounts are appended at the end; `favorite` is taken only from a `cta-export`, never inferred.<br>**Decided 2026-12-10 (owner approval "Owner Approval: Import, Export, Backup and UX"):** selective, append-only import; duplicate detection; visible conflicts; no silent overwriting. |
| D-I2 ★ | **Authentication for import** | **Recommendation:** password session plus a fresh master-password check (`authorizeSensitive`) for every import into a non-empty vault; the export or foreign-file password stays separate; never available in a biometric session (S2 §3).<br>**Decided 2026-12-10 (owner approval "Owner Approval: Import, Export, Backup and UX"):** fresh master-password authorization when importing into a non-empty vault. |
| D-K1 ★ | **Does the backup reminder store new state, and where** | Options: (a) a device-local record with the time and vault revision of the last encrypted export, unauthenticated; (b) the same inside the vault payload, which turns every export into a vault write and a `cv_store` rebuild; (c) no state: derive from nothing and remind on a fixed schedule. **Recommendation:** (a). It holds no secret and no account data; tampering can only suppress or trigger a reminder, which is documented as accepted.<br>**Decided 2026-12-10 (owner approval "Owner Approval: Import, Export, Backup and UX"):** only non-sensitive local reminder metadata. |
| D-K2 | **Reminder behaviour** | What counts as a backup, interval, presentation. **Recommendation:** only an encrypted `cta-export` counts (plaintext exports do not reset it); remind when none exists or the vault revision changed and at least 30 days passed; an in-page notice in the popup and options page; no system notification (the `notifications` permission would be new); can be turned off.<br>**Decided 2026-12-10 (owner approval "Owner Approval: Import, Export, Backup and UX"):** a configurable backup reminder inside the existing backup settings area; no popup banners and no system notifications; 30-day rule. |
| D-R1 | **Unverifiable-generation recovery** (#8, `SECURITY.md` §12.5) | **Recommendation:** out of 1.2.0; the restore from an encrypted export is the supported path. |
| D-R2 | **R2.5 previous-state recovery** | **Recommendation:** stays in 1.3.0 (see §2.3). |
| D-P1 ★ | **No new permissions or network** | Confirm as a hard constraint for every package of §2.2 except the already-approved optional RP-ID host permission for biometrics. File import uses the existing file input and export the existing download path. A manifest diff check in CI or in the PR review proves it.<br>**Decided 2026-12-10 (owner approval "Owner Approval: Import, Export, Backup and UX"):** no additional permissions and no network access. |

### 2.5 GUI complexity review (UX principles of 2026-12-10)

The owner decision "CTA 1.2.0 — Mandatory UX and Simplicity Principles" (2026-12-10) is binding for
every 1.2.0 package: `DEVELOPMENT.md` §UX principles and UX acceptance gate. The compact popup and
progressive disclosure were reconfirmed as mandatory on 2026-12-10. This review applies it
to the expanded scope **before** implementation.
- **Target for the everyday popup:** nothing new is visible by default, beyond the minimum named
  below.
- **"Proposal" column:** a focused UI proposal (ASCII mockups are enough) and owner visual
  acceptance are required **before** implementation, because the package materially changes the UX.
  Every package also needs owner visual acceptance of the result.

| Package | Where the UI lives | Added to the everyday popup | Progressive disclosure | Automatic instead of an option | Clutter risk and recommended narrowing | Proposal first? |
|---|---|---|---|---|---|---|
| **U1** search (PR #104) | popup | one small magnifier button | field hidden until the button is pressed or the user types (type-to-search); Escape clears and hides it | no setting; search simply exists | low. Already follows the principles; **still needs owner visual acceptance** (`docs/acceptance/POPUP-SUCHE-TASTATUR-1.2.md`) | no (implemented; visual acceptance pending) |
| **U1** favorites | mark in the options account list (password session, D-U1); popup only shows the effect | **nothing**: favorites sort to the top. At most a subtle pin mark on the row, if the owner wants one | the mark is set where accounts are managed, not in the popup | no "show favorites" toggle, no filter tab. Favorites are simply listed first | high if done as a star toolbar or a favorites tab. **Narrow to pin-to-top**, with no extra toolbar or filter | **yes** |
| **U1** ordering (R3.6) | options account list | nothing; the popup follows the order | move with drag-and-drop or keyboard (desktop) and move buttons (Android), only in the management list | no sort option set. The default (today's order) stays (principle 8) | medium. Combine with favorites in **one** "arrange accounts" interaction instead of two features | **yes**, together with favorites |
| **U2** popup sizing (R3.1, R3.2) | options → Appearance (existing tab) | nothing | width and height inside the existing appearance group, with the existing preview | prefer automatic fitting to the account count and name length within browser limits; add a manual size only if automatic fitting is not enough. R3.2 mouse resizing only if the browsers allow it | medium: two more numeric fields. Keep it in Appearance; no new tab; Android unchanged | **yes** (automatic or manual decision plus mockup) |
| **U3** keyboard and screen reader (PR #103) | popup behaviour | nothing visible | n/a | no setting | none; accessibility without UI change | no |
| **S3** biometric unlock UI | popup lock screen; small separate unlock tab (D-B4); the **existing security settings section** for enrol and disable, with a clear explanation | **only after enrolment and when locked:** one additional "Unlock with biometrics" button; the password unlock stays | enrol and disable only in the existing security settings, offered only on a browser that passes G-S3-6. In the biometric code view, a **subtle session indicator** that makes no misleading freshness claim, plus one "unlock with password to manage accounts" hint for administration | after enrolment the extra button appears automatically. A revoked host permission falls back to password unlock, with an explanation in settings and **no silent re-request** | medium: a second unlock path and a tab switch. Keep one button and a subtle indicator; no new options tab | **UI proposal accepted as the implementation direction (owner approval 2026-12-10)**, subject to final visual acceptance of the working UI. The upgrade and security regression checks for migrated lock settings are mandatory |
| **BR1** selective import (#17) | options → existing import/restore area | nothing | a checkbox list appears only after a file is checked, reusing the C5 preview | duplicates are skipped automatically (D-I1); no merge options | medium. Reuse the existing preview; no new section | **yes** (preview with selection) |
| **BR2** backup reminders (#106) | in-page notice in the **existing backup/export area** of the options page | nothing by default. At most a small, dismissable hint when the D-K2 condition is met; recommendation: options page only | the notice appears only when due | automatic condition (D-K2); one on/off switch only if the owner requires it | high if it becomes a popup banner or system notification. **Narrow to the existing backup area**, no popup banner | **yes** (placement decision) |
| **BR3** recovery entry | options → existing restore area | nothing | one entry ("Restore or import a backup") that explains the paths and then shows only the chosen one | the path is suggested from the vault state (empty vault → restore, otherwise merge or replace) | medium: three existing paths could become three buttons. **One entry point**, not new tabs | **yes** |
| **F1/F2** formats (#105) | existing import and export controls | nothing | format chosen from the file (import detects it); export lists only D-F1/D-F4-approved formats in the existing format choice | detect the import format automatically; no format setting | medium if the list grows. **Limit to the D-F1/D-F4 set** (principle 7) | no for import detection; **yes** if export gets a new format choice |
| **M1** 1.1.x defects | where each defect lives | nothing (#84 fewer tabs, #85 Escape target, #86 retry state, #93 status line, #100 font scale) | n/a | #84 and #100 are automatic by design; #85: the owner prefers (b), return to the originating view | low | no: #85 direction preferred (b); delivered in 1.1.1 |

**Recommendations:**
- Merge favorites and ordering into one "arrange accounts" interaction in the options account list.
- Show backup reminders only in the existing backup area.
- Add a manual popup size only if automatic fitting fails.
- Limit formats per D-F1/D-F4.
- Keep the biometric UI to one popup button, the small unlock tab and a stale notice shown only
  when needed.

## 3. CTA 1.3.0 — Automatic encrypted synchronization and central vault infrastructure

Theme narrowed on 2026-12-10 (§0): sync, central storage, WebDAV transport, device enrolment and
revocation, distributed conflict management and cross-device key rotation. Standalone backup and
recovery moved to 1.2.0.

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
| A-S10 | **Backup and recovery.** The user can create an encrypted backup and restore it on a new installation without sync. Previous states can be recovered (R2.5). An encrypted export can be imported into a non-empty vault with preview and without overwriting (#17, R4.5). Backup reminders exist (R4.4). **2026-12-10:** the #17/R4.5 and R4.4 parts moved to 1.2.0 (A-R1–A-R4); in 1.3.0 A-S10 keeps R2.5 previous states in the sync model (pending D-R2). |
| A-S11 | **Platforms.** It works across the 1.1 platforms: Firefox desktop, Chrome, Edge, Firefox for Android. Android background limits are documented, and sync runs at least while the browser is in use (D-S7). |
| A-S12 | **Biometric code view.** It shows synchronized changes after the next unlock, as defined by D-S2. It never gains administration rights through sync. |
| A-S13 | **No secret transmission.** The vault password, K_pw, K_cv, PRF outputs and plaintext secrets never leave the device (R2.8). Backend credentials are stored as a protected secret class (D-S4). |
| A-S14 | **Opt-in.** A user who does not set up sync makes no network request and sees no new permission prompt. |

### 3.2 Internal packages (one public release)

| Package | Content | Gate |
|---|---|---|
| **Y0** Analysis and threat model | D-S1–D-S8, the server and network threat model, privacy and AMO / Chrome Web Store data declarations, #24 updated | **Owner approval of permissions, privacy and threat model** (ROADMAP: first network access) |
| **Y1** Backup and recovery | A-S10. Backup format and versioning, previous states, #17 import into a non-empty vault, reminders. **2026-12-10:** #17 and reminders moved to 1.2.0 (BR1, BR2); Y1 keeps previous states in the sync model (R2.5) and backup-format versioning if Y2 changes the format | Unit and browser tests; update test |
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
| D-U1 ★ | **Where favorites and order are stored** — **decided 2026-12-10:** (a), favorites in the vault (S2 §11 item 5) | (a) In the vault: favoriting needs a password session, and the biometric view only reads. (b) A separate unencrypted UI preference holding only account IDs: it can be changed in a biometric session, but leaks which accounts are favorites, which is minor. (c) Authenticated under K_cv. Recommended: (a) or (c), to keep "biometric sessions never write vault data" literally true. |
| D-U2 | Popup size limits per browser | Firefox and Chromium cap popup size (about 800 × 600). Android popups are full-screen tabs. |
| D-U3 | R3.6 drag-and-drop ordering in 1.2.0? | The 2026-12-04 decision does not name it. It is kept in 1.2.0 pending confirmation. **Resolved 2026-12-10:** ordering is in 1.2.0. Whether mouse drag-and-drop is offered in addition to keyboard reordering is a U1 UX detail (recommendation: both on desktop, move buttons on Android). |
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
| D-S9 | R4.2 and R4.3 (further import and export formats) | Not named in the 2026-12-04 decision. They are in the backlog until the owner places them. **Resolved 2026-12-10:** placed in 1.2.0, subject to F0 and D-F1–D-F4 (§2.4). |

## 5. Issue and milestone mapping (2026-12-04, updated 2026-12-10)

| Issue | Content | Milestone |
|---|---|---|
| #46 | Arrow-key navigation (R3.3, R3.7) | 1.2.0 |
| #60 | Usability: search, favorites, ordering, popup sizing (R3.1, R3.2, R3.4–R3.6) | 1.2.0 |
| #61 | Biometric code-view unlocking (R5.1–R5.10) | 1.2.0 |
| #24 | Encrypted automatic synchronization, WebDAV first (R2.1–R2.14) | 1.3.0 |
| #17 | Import an encrypted export into a non-empty vault (R4.5) | **1.2.0** (moved from 1.3.0 on 2026-12-10), package BR1 |
| #105 | Additional import and export formats (R4.2, R4.3) | 1.2.0 (new 2026-12-10), packages F0–F2 |
| #106 | Backup reminders (R4.4) | 1.2.0 (new 2026-12-10), package BR2 |
| #84, #85, #86, #93, #94, #100 | 1.1.x defects (R3.8) | 1.1.1 (separate maintenance release, confirmed 2026-12-10); M1 only as a fallback |
| PR #101 | Android font scale (#100) | 1.1.1 |
| PR #102 | S1 PRF matrix, S2 architecture (approved 2026-12-10) | 1.2.0 |
| PR #103, PR #104 | U3 arrow keys; U1 search (stacked on #103) | 1.2.0 |
| #22, #56, #31 | 1.1.0 | unchanged (no milestone change; the 1.1.0 plan stays as it is) |
