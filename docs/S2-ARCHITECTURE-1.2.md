# S2 architecture decision package: biometric code-view unlocking (CTA 1.2.0)

**Status: proposal for the owner's approval (2026-12-10). No implementation.**
- S3, the implementation, starts only after the owner approves §8 (PLAN-1.2-1.3 §2.2).
- This document builds on `PROPOSAL-BIOMETRIC-UNLOCK.md` (§3, §4a, §7a) and
  `PROPOSAL-WEBAUTHN-RP-ID.md`, and does not repeat their research.
- It turns them into a concrete storage schema, key hierarchy, session-level table, write
  protocol and fallback rules for the decisions D-B1…D-B9 and D-U1 (PLAN-1.2-1.3 §4.1).

Invariants that stay as they are:
- vault record v1 and the password path;
- PBKDF2-SHA-256 with 600,000 iterations;
- no plaintext secret at rest;
- biometrics never authorize administration (owner decision 2026-12-03).

## 1. Key hierarchy (D-B1)

| Key | How it is made | Where it lives | Used for | Never used for |
|---|---|---|---|---|
| **K_pw** | PBKDF2 from the master password (as today), non-extractable | session only (password session) | vault, wrapping K_cv and K_sign | anything in a biometric session |
| **K_cv** | random AES-256-GCM key, created at enrolment | wrapped twice: under K_pw (`cv_wrap_pw`) and under K_bio (`cv_wrap_bio`); in the session as a non-extractable key | encrypting the code-view store | the vault, exports, sync |
| **K_bio** | HKDF-SHA-256(PRF output; salt = the per-enrolment public `hkdfSalt`; info = `"CTA 1.2 code-view wrap v1"`), non-extractable | derived on every biometric unlock, never stored | unwrapping K_cv only | anything else; the PRF output is zeroized after HKDF |
| **K_sign** | ECDSA P-256 key pair, created at enrolment | private key wrapped under K_pw (`cv_sign`); public key in clear next to it | **signing** the code-view store and the security settings in password sessions; anyone can verify | nothing in a biometric session can sign |

Rules:
- **One purpose per key.** The PRF eval salt (`prfSalt`, 32 random bytes) and `hkdfSalt` are
  public and fixed per enrolment. Security does not rely on their secrecy (proposal §4a).
- Future purposes, such as sync in 1.3, each get their own random key and their own HKDF label.
  K_bio and the PRF output are never reused.

**Deviation from proposal §7a, recommended:**
- The settings get an **ECDSA signature under K_sign**, not a MAC under a key derived from K_pw.
- A MAC key would have to be present to verify, so a biometric session could also forge with it.
  K_pw itself is a non-extractable PBKDF2 output, so nothing can be derived from it.
- One signing key then covers both the code-view store and the settings. Verifying needs only the
  public key.

## 2. Storage schema (new `storage.local` records; the vault record v1 is unchanged)

| Record | Content | Protection |
|---|---|---|
| `cv_store` | `{ v: 1, vaultRevision, generation, createdAt, iv, ct, sig }`. `ct` is AES-GCM under K_cv of `[{ id, name, url, secret, algorithm, digits, period, favorite }]` | confidentiality: K_cv. Integrity: `sig` = ECDSA(K_sign) over the canonical `{ v, vaultRevision, generation, createdAt, iv, ct }` |
| `cv_wrap_pw` | `{ v: 1, iv, ct }`: K_cv raw, AES-GCM under K_pw, AAD `"cv_wrap_pw|v1|" + generation` | K_pw |
| `cv_wrap_bio` | `{ v: 1, credentialId, prfSalt, hkdfSalt, iv, ct, backupEligible, backedUp, createdAt }`: K_cv raw, AES-GCM under K_bio, AAD `"cv_wrap_bio|v1|" + credentialId + "|" + generation` | K_bio (passkey PRF plus OS user verification) |
| `cv_sign` | `{ v: 1, publicKey (JWK), iv, ct }`: private JWK, AES-GCM under K_pw | K_pw; the public key is in clear |
| `settings_sig` | `{ v: 1, sig }` over the canonical **security settings**: `autoLockMinutes`, `idleLock`, `idleLockMinutes`, `biometric` (on/off) | K_sign |

- **Not exported, not backed up, not synced.** These records are device-local, derived data
  (proposal §7a.4).
- Export, the restore/replace previews and the 1.3 sync carry the vault only.
- "Delete all data" removes these records too.

**Favorites (D-U1), recommended option (a):** the favorite flag lives in the vault, as an account
field, and is copied into `cv_store`.
- Marking favorites needs a password session.
- A biometric session shows them read-only.
- "Biometric sessions never write vault data" stays literally true.
- Old versions ignore the extra field: `validatePayload` accepts unknown account fields. This is
  checked in the update test.

## 3. Session levels and command classification (D-B3)

Today one session type holds the vault key. 1.2 adds a session `level`:
- `"password"`: K_pw, plus K_cv once enrolled;
- `"biometric"`: K_cv only.

The background refuses any command above the current level with `locked` / `reason:
"password-required"`. Tests are generated from this table; the default for a new command is
**password**.

| Command (service.js today) | Level | Note |
|---|---|---|
| `status` | none | adds `level`, `biometricEnrolled` and `cvStale` |
| `setup`, `unlock`, `restore` (recovery of a damaged vault) | none → password | the password is the authentication |
| `lock`, `activity` | any session | |
| `getCodes` | **biometric** or password | biometric: from `cv_store` after the signature check; password: from the vault, as today |
| `listAccounts`, `findAccount` | password | options page and QR duplicate check: administration |
| `addAccount`, `updateAccount`, `deleteAccount`, `moveAccount` | password | |
| `changePassword`, `exportVault`, `restorePrevious`, `discardPrevious` | password + fresh password | as today (`authorizeSensitive`) |
| `importPreview`, `importApply`, `importCancel`, `importExport` | password | |
| `replacePreview`, `replaceApply`, `replaceCancel`, `previousStatus` | password | |
| **new** `bioEnrol` | password + fresh password | creates K_cv, K_sign and the records; requests the host permission from the page beforehand |
| **new** `bioUnlock` | none → biometric | the page sends the PRF output once, over the extension message channel only; the background derives K_bio and discards the output |
| **new** `bioDisable` | password + fresh password | deletes `cv_wrap_bio` and rotates K_cv (§5) |
| **new** `setSecuritySettings` | password | the only way to change security settings, which are then signed (§4) |
| step-up | biometric → password | `unlock` with the password inside a biometric session |

## 4. Security settings must go through the background (new finding)

Today the options page writes **all** settings straight into `storage.local` (`options.js` lines
428 and 450), including `autoLockMinutes` and `idleLock`.
- In 1.2, a biometric session must not be able to change them.
- **Proposal:**
  - security settings are written only through `setSecuritySettings` (password level) and signed
    into `settings_sig`;
  - appearance settings (theme, colours, font, rows, language, scan preferences) stay
    page-writable;
  - the background **reads security settings only when `settings_sig` verifies**, and otherwise
    uses the safe defaults: auto-lock 15 min, idle lock off, biometric off. The password path is
    unaffected.
- This also fixes the documented 1.0 limitation "settings integrity is policy only" (proposal §5
  item 6) for the settings that matter.

## 5. Write protocol, rotation and freshness (D-B6, A-B6)

All of this runs in the password session, inside the existing `exclusive()` section and with the
backup, read-back and rollback protocol (`SECURITY.md` §7).

| Event | Effect on the new records |
|---|---|
| Every vault commit (add, edit, delete, move, import, replace, restore previous) | rebuild `cv_store` from the committed vault, sign it, verify it by reading it back. If that fails, the vault commit still stands, `cv_store` is marked stale and rebuilt at the next password session. A stale or missing `cv_store` never blocks the password path |
| `changePassword` | re-wrap K_cv (`cv_wrap_pw`) and the K_sign private key (`cv_sign`) under the new K_pw in the same commit. `cv_wrap_bio` stays valid |
| `bioDisable`, passkey removed, suspected compromise | delete `cv_wrap_bio`. **Rotate K_cv:** new K_cv, re-encrypt and re-sign `cv_store`, re-wrap `cv_wrap_pw` |
| Restore of a damaged vault / replace from backup | rebuild `cv_store`; bump `generation` |
| "Delete all data" | remove `cv_store`, `cv_wrap_pw`, `cv_wrap_bio`, `cv_sign`, `settings_sig` |
| **Freshness** | `cv_store.vaultRevision` ≠ the vault revision: the biometric view shows the codes with "may be out of date; unlock with the password to update" and never writes |

## 6. Permission boundaries and password fallback (A-B1, A-B5)

**Host permission:**
- `https://compact-totp-auth.github.io/*` is an **optional** host permission, requested only on
  the user's enrolment click.
- Without it, biometric unlock is unavailable and the password works as always.
- When the user revokes it (`permissions.onRemoved`), CTA treats biometrics as unavailable. It
  never re-requests silently; re-enabling it needs a password session.
- No other new permission.

**Fallback.** Each of the following leads to the password prompt with a specific message, and
nothing is retried silently:
- cancel or timeout;
- no PRF result;
- `SecurityError`;
- a missing or revoked permission;
- a removed passkey;
- a signature failure on `cv_store` or `settings_sig`;
- a missing or corrupt `cv_*` record.

The password path never reads any `cv_*` record, so no biometric failure can lock the user out.

**Popup (D-B4).** Firefox may close the popup during WebAuthn (bug 2026687). The popup offers
"Unlock with biometrics", which opens a small unlock tab and returns, as in S0. Inline WebAuthn
in the popup is not used.

## 7. Threat model delta (for `SECURITY.md`)

| Attacker or failure | 1.1 | 1.2 with biometrics enrolled |
|---|---|---|
| Copy of the profile, no password, no passkey device | cannot read secrets (PBKDF2) | unchanged: needs K_pw or K_bio |
| Copy of the profile plus user verification on **any** device holding the (synced) passkey | — | **can read codes** (`cv_store`), not administer. The inherent price; stated to the user (D-B5 texts) |
| Malicious or buggy code inside a biometric session | — | cannot decrypt the vault, cannot sign `cv_store` or settings, cannot export. Can delete records (availability), as any extension code can today |
| Control of `compact-totp-auth.github.io` | — | can phish passkey assertions. Without this profile's `cv_wrap_bio` that yields no codes; D-B7 operations rules apply |
| Old `cv_store` rolled back by storage manipulation | — | the signature is still valid (old revision). Detected as stale through `vaultRevision`; shown with the notice. A rollback of both the vault and `cv_store` is out of scope, as today |

## 8. Owner decisions that block S3 (please approve or change)

1. **Storage schema §2** (five new records; vault v1 unchanged; device-local, not exported).
2. **One signing key K_sign for the code-view store and the security settings** (§1, a deviation
   from proposal §7a's MAC).
3. **Security settings only through the background, signed; safe defaults if unverifiable** (§4).
4. **Session-level table §3** (default password; new commands `bioEnrol`, `bioUnlock`,
   `bioDisable`, `setSecuritySettings`).
5. **D-U1: favorites in the vault**, read-only in biometric sessions (§2).
6. **D-B4: biometric unlock in a small tab**, started from the popup (§6).

Decided earlier and only confirmed here:
- RP ID and optional host permission (2026-12-03/04);
- synced passkeys accepted (D-B5);
- D-B7 operations rules.

Waiting for S1 measurements, **not** blocking S3 design work:
- **D-B8 platform scope.** Recommendation: ship 1.2.0 with Firefox for Android as a requirement,
  and hide the option with an explanation on any desktop browser where PRF is unavailable.
- **D-B9 Chromium RP ID.** Recommendation: the github.io domain via the optional host permission on
  all browsers, for one consistent RP ID, but one enrolment per browser.
