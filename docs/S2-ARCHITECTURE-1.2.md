# S2 architecture decision package: biometric code-view unlocking (CTA 1.2.0)

**Status: revision 2, approved by the owner on 2026-12-10 (all six decisions in §11). S3
implementation is authorized; the mandatory S3 gates are in §12. Merges, signing and release stay
separate owner decisions.**
- Revision 1 was accepted as a direction, not approved.
- Revision 2 answers the owner's review:
  - trust anchor for the verification key (§4);
  - fail-closed handling of security settings (§5);
  - K_cv lifecycle without raw-key exposure (§1.1);
  - targeted tests (§9);
  - the consequences of the preferred directions (§10).
- S3, the implementation, starts only after the owner approves §11 (PLAN-1.2-1.3 §2.2).
- It builds on `PROPOSAL-BIOMETRIC-UNLOCK.md` (§3, §4a, §7a) and `PROPOSAL-WEBAUTHN-RP-ID.md`,
  and does not repeat their research.

Invariants that stay as they are:
- vault format v1 (format, version, header, AAD, PBKDF2-SHA-256 with 600,000 iterations);
- the password unlock path;
- no plaintext secret at rest;
- biometrics never authorize administration (owner decision 2026-12-03).

**Prototype evidence.** `spikes/s2-keys/s2-keys.test.mjs` (7 tests, run by `npm test`) proves the
WebCrypto properties used below, with synthetic data.

## 1. Key hierarchy (D-B1)

| Key | How it is made | Usages | Lives | Never used for |
|---|---|---|---|---|
| **K_pw** | PBKDF2 from the master password, unchanged derivation, non-extractable | `encrypt`, `decrypt` (vault, as today) **plus `wrapKey`, `unwrapKey`** | password session only | anything in a biometric session |
| **K_cv** | `generateKey` AES-256-GCM, at enrolment and rotation only | password session: `encrypt`, `decrypt`. Biometric session: **`decrypt` only** | wrapped under K_pw (`cv_wrap_pw`) and under K_bio (`cv_wrap_bio`); in a session always non-extractable | the vault, exports, sync |
| **K_bio** | HKDF-SHA-256 of the PRF output (salt = per-enrolment `hkdfSalt`, info `"CTA 1.2 code-view wrap v1"`), non-extractable | `unwrapKey` (`wrapKey` at enrolment only) | derived per biometric unlock, discarded right after the unwrap | anything else |
| **K_sign** | ECDSA P-256, at enrolment and rotation only | private key: `sign`, password session only. Public key: `verify` | private key wrapped under K_pw (`cv_sign`); public key in clear, **anchored** (§4) | anything in a biometric session |

- **Compatibility.** Adding `wrapKey`/`unwrapKey` to K_pw changes neither the derivation nor the key
  bits. Keys derived with the 1.1 usages and with the 1.2 usages decrypt each other's ciphertexts
  (prototype test 6).
- **Domain separation for K_pw.**
  - The vault uses the header AAD (`vault.js` `aad()`). The wraps use labelled AADs (§1.1).
  - A wrap cannot be passed off as a vault ciphertext, nor the other way round (test 7).
  - A separate PBKDF2 run with its own salt would double the unlock time, so it is rejected.
- **Future purposes,** such as sync in 1.3, each get their own random key and HKDF label. K_bio and
  the PRF output are never reused.

### 1.1 K_cv and K_sign lifecycle: no raw key bytes in JavaScript

| Step | WebCrypto operations | Exposure |
|---|---|---|
| **Enrolment** (`bioEnrol`, password session, inside `exclusive()`) | `generateKey(AES-GCM, extractable: true)` → `wrapKey("raw", K_cv, K_pw, AES-GCM + AAD_pw)` and `wrapKey(…, K_bio, AAD_bio)` → `unwrapKey(…, extractable: false)` for the session. K_sign likewise: `generateKey(ECDSA, true)` → `wrapKey("pkcs8", priv, K_pw, AAD_sign)`, `exportKey("spki", pub)` | the raw bytes never appear as an `ArrayBuffer` in JavaScript. The extractable `CryptoKey` exists only inside this one function and is dropped before it returns |
| **Biometric unlock** (`bioUnlock`) | PRF output → `importKey("raw", prf, "HKDF", false)` → `deriveKey(…, false, ["unwrapKey"])` = K_bio → `unwrapKey("raw", cv_wrap_bio, K_bio, AAD_bio, "AES-GCM", false, ["decrypt"])` | the PRF output (32 bytes) passes once from the unlock tab to the background (extension messaging only) and is overwritten after import. JavaScript cannot guarantee that no other copy exists, which is documented as residual risk |
| **Password unlock with enrolment** | `unwrapKey(cv_wrap_pw, K_pw, AAD_pw, false, ["encrypt","decrypt"])`; `unwrapKey("pkcs8", cv_sign, K_pw, AAD_sign, ECDSA, false, ["sign"])` | none |
| **Password change, rotation** | `unwrapKey(…, extractable: true)` with the old key → `wrapKey` with the new key → drop; in the same commit as the vault re-encryption | a transient extractable `CryptoKey`, never raw bytes |
| **Session storage** | the non-extractable K_cv and K_sign are kept exactly like today's session key (`storage.session` / platform session store) | as today |

Wrap AADs (`generation` = K_pw generation, i.e. the KDF salt; `spki` = SHA-256 of the K_sign public
key):
- `AAD_pw = "cv_wrap_pw|v1|" + generation + "|" + spki`
- `AAD_bio = "cv_wrap_bio|v1|" + credentialId + "|" + spki`
- `AAD_sign = "cv_sign|v1|" + generation + "|" + spki`

## 2. Storage

**Device-local `storage.local` records.** Derived data: never exported, backed up or synced.
"Delete all data" removes them.

| Record | Content |
|---|---|
| `cv_store` | `{ v: 1, vaultRevision, createdAt, iv, ct, sig }`. `ct` = AES-GCM(K_cv) of `{ accounts: [{ id, name, url, secret, algorithm, digits, period, favorite }], security: {…} }`. `sig` = ECDSA(K_sign) over the canonical `{ v, vaultRevision, createdAt, iv, ct }` |
| `cv_wrap_pw` | `{ v: 1, iv, ct }`: K_cv wrapped under K_pw, AAD_pw |
| `cv_wrap_bio` | `{ v: 1, credentialId, prfSalt, hkdfSalt, iv, ct, backupEligible, backedUp, createdAt }`: K_cv wrapped under K_bio, AAD_bio |
| `cv_sign` | `{ v: 1, publicKey (SPKI, base64), iv, ct }`: K_sign private key wrapped under K_pw, AAD_sign |

**Inside the vault payload (format v1 unchanged, new optional fields):**
- `accounts[].favorite`: boolean (D-U1, §10).
- `security`: `{ autoLockMinutes, idleLock, idleLockMinutes, biometric: { credentialId, spki } | null }`.
  This is the **authoritative** copy of the security settings and the trust anchor (§4, §5).

`validatePayload` already accepts unknown fields. **Every 1.2 write path must preserve them.**
Today `commitAccounts` seals only `{ accounts }`, `replaceApply` rebuilds `{ accounts }`
(service.js:548), and `updateAccount` rebuilds the edited account from known fields
(accounts.js:82). Consequences for a downgrade to 1.1: §10.

Revision 1 had a separate `settings_sig` record. It is **dropped**: the vault authenticates the
security settings, and `cv_store` carries a signed copy for the biometric session.

## 3. Session levels and command classification (D-B3)

Session `level`:
- `"password"`: K_pw, plus K_cv and K_sign when enrolled;
- `"biometric"`: K_cv (decrypt only).

The background refuses any command above the current level with `locked` / `reason:
"password-required"`. The default for any new or unlisted command is **password**.

| Command | Level | Note |
|---|---|---|
| `status` | none | adds `level`, `biometricAvailable` |
| `setup`, `unlock`, `restore` (damaged vault) | none → password | the password is the authentication; never reads any `cv_*` record |
| `lock`, `activity` | any session | |
| `getCodes` | **biometric** or password | biometric: from `cv_store`, after the anchor and signature checks (§4) |
| `listAccounts`, `findAccount` | password | administration (options page, QR duplicate check) |
| `addAccount`, `updateAccount`, `deleteAccount`, `moveAccount`, `setFavorite` (new) | password | |
| `changePassword`, `exportVault`, `restorePrevious`, `discardPrevious` | password + fresh password | as today (`authorizeSensitive`) |
| `importPreview`, `importApply`, `importCancel`, `importExport` | password | |
| `replacePreview`, `replaceApply`, `replaceCancel`, `previousStatus` | password | |
| `bioEnrol` (new) | password + fresh password | §1.1. The page requests the host permission first |
| `bioUnlock` (new) | none → biometric | |
| `bioDisable` (new) | password + fresh password | removes `cv_wrap_bio`, rotates K_cv and K_sign |
| `getSecuritySettings` (new) | biometric (read) or password | the options page reads the **effective** values from the background, not from `storage.local` |
| `setSecuritySettings` (new) | password | the only writer of `security` (§5) |
| step-up | biometric → password | `unlock` with the password inside a biometric session |

## 4. Trust anchor for the verification key

**Threat.** Someone who can write `storage.local` replaces the public key in `cv_sign` **and**
`cv_store` with their own key pair and their own signed data. This can be local malware with
access to the profile, or a manipulated profile copy that is put back.

**Anchor.**

| Session | How the public key is authenticated |
|---|---|
| Biometric | The SHA-256 of the public key is part of the **AAD of `cv_wrap_bio`**. A swapped key gives another AAD, so the AES-GCM unwrap of K_cv fails and no code is shown. Creating a matching wrap needs K_bio, i.e. the passkey and user verification (tests 2, 3) |
| Password | `vault.security.biometric.spki` must equal the hash of the stored public key, and the hash is also in AAD_pw and AAD_sign. The vault is authenticated by K_pw |

A swapped key, signature, `cv_store` or wrap is therefore **detected and fail-closed** (§5, §7). It
never yields attacker-chosen codes or settings.

**Residual risk, documented.** Rolling back *all* records together to an older, genuinely signed
state shows older codes and older settings in a biometric session. A vault rollback is already out
of scope in 1.1 (`SECURITY.md` §7). Restored values are ones the user had set themselves.

## 5. Security settings: authoritative in the vault, fail-closed

**Today** the options page writes all settings straight into `storage.local` (`options.js` lines
428, 450), including `autoLockMinutes`, `idleLock` and `idleLockMinutes`.

**1.2:**
1. **Authoritative copy:** `vault.security`, written only by `setSecuritySettings` in a password
   session, inside the normal write protocol (backup, read-back, rollback).
2. **Biometric session:** uses the copy inside `cv_store`, which is anchored and signed (§4). It
   cannot change it.
3. **Plain mirror:** `settings` in `storage.local` keeps a copy **for display only**. The background
   ignores it for enforcement once `vault.security` exists. The options page reads the effective
   values through `getSecuritySettings`.
4. **Migration:** at the first 1.2 password unlock, the current plain values are copied into
   `vault.security`. Until then the 1.1 behaviour applies. Enrolment is only possible after
   migration, so a biometric session never runs on unmigrated settings.

**Fail-closed.** Revision 1's "safe defaults" could weaken a user's stricter settings and is
replaced:

| Situation | Effect |
|---|---|
| Plain mirror differs from `vault.security` | the vault wins. Nothing is weakened. The mirror is rewritten at the next password session |
| `cv_store`, its anchor or its signature does not verify | **no biometric session**: "Biometric unlock is unavailable; unlock with your password." No settings fallback is needed, because only a password session can start, and it has the authenticated values |
| `vault.security` missing (1.1 rewrote the vault after a downgrade) | password session with the plain values: exactly the 1.1 behaviour, so no weaker than 1.1. Biometrics stay **disabled** until the user re-enables them, which re-anchors |
| Vault damaged | the existing recovery path (restore, previous state), unchanged; `cv_*` records are not consulted |

**Password recovery stays independent.** The password path never reads `cv_*` records and never
depends on settings verification, so no biometric or settings fault can lock the user out.

## 6. Write protocol, rotation and freshness (D-B6, A-B6)

All of this runs in the password session, inside `exclusive()`, with the backup, read-back and
rollback protocol (`SECURITY.md` §7).

| Event | Effect |
|---|---|
| Every vault commit (account changes, favorites, import, replace, restore previous, `setSecuritySettings`) | rebuild and sign `cv_store`, then verify it by reading it back. If that fails, the vault commit stands and the store is marked stale and rebuilt at the next password session. A stale store makes biometrics unavailable and never blocks the password path |
| `changePassword` | re-wrap `cv_wrap_pw` and `cv_sign` under the new K_pw in the same commit (§1.1). `cv_wrap_bio` stays valid |
| `bioDisable`, passkey removed, suspected compromise | delete `cv_wrap_bio`. New K_cv and K_sign, new `cv_store`, new wraps, new `vault.security.biometric` |
| Replace from backup, restore of a damaged vault | rebuild `cv_store`; `vault.security` is **kept from the current device**, because backups carry accounts only |
| "Delete all data" | remove all `cv_*` records |
| Freshness | a biometric session cannot compare `cv_store.vaultRevision` with the vault, so the biometric view always shows "as of <createdAt>" and never writes |

## 7. Permission boundaries and password fallback (A-B1, A-B5)

**Host permission:**
- `https://compact-totp-auth.github.io/*` is an **optional** host permission, requested only on the
  user's enrolment click. No other new permission.
- When the user revokes it (`permissions.onRemoved`), biometrics are unavailable. CTA never
  re-requests silently; re-enabling it needs a password session.

**Fallback.** Each of the following leads to the password prompt with a specific message; nothing
is retried silently:
- cancel or timeout;
- no PRF result;
- `SecurityError`;
- missing permission;
- removed passkey;
- unwrap, anchor or signature failure;
- a missing, stale or corrupt `cv_*` record.

## 8. Threat model delta (for `SECURITY.md`)

| Attacker or failure | 1.1 | 1.2 with biometrics enrolled |
|---|---|---|
| Copy of the profile, no password, no passkey | cannot read secrets | unchanged: needs K_pw or K_bio |
| Copy of the profile plus user verification on **any** device holding the (synced) passkey | — | **can read codes**, not administer. The inherent price, stated in the D-B5 texts |
| Code running inside a biometric session | — | K_cv is decrypt-only and non-extractable. Cannot sign, cannot write `vault.security`, cannot export. Can delete records (availability), as any extension code can today |
| `storage.local` write: key or signature swap | — | detected (§4); biometrics off, password works |
| `storage.local` write: laxer plain settings | applied (settings are policy only) | ignored for enforcement (§5) |
| Rollback of all records together | vault rollback out of scope | same, plus older codes in the biometric view (§4) |
| Control of `compact-totp-auth.github.io` | — | can phish assertions; without this profile's `cv_wrap_bio` that yields no codes; D-B7 rules |
| Memory disclosure in the background during `bioUnlock` | — | the PRF output exists briefly in JavaScript memory; residual risk |

## 9. Targeted tests

**Already running (prototype, `spikes/s2-keys/s2-keys.test.mjs`):**

| # | Test | Shows |
|---|---|---|
| 1 | K_cv in a biometric session is non-extractable and decrypt-only | §1.1, §8 |
| 2 | Replacing the stored public key breaks the K_cv unwrap (both wraps) | §4 |
| 3 | An attacker-signed store fails against the anchored key | §4 |
| 4 | Another PRF output or HKDF salt does not unwrap K_cv | §1 |
| 5 | Password change re-wraps K_cv without raw bytes; the biometric wrap stays valid | §1.1, §6 |
| 6 | Extra wrap usages on K_pw do not change the key (vault v1 compatibility) | §1 |
| 7 | A wrap cannot be passed off as a vault ciphertext | §1, domain separation |

**Required regression tests in S3** (unit tests against `service.js` with a storage double, then
browser tests):
- **R-1:** every command in §3 is refused one level below its classification. Generated from the
  table; a new command without a classification fails the test.
- **R-2:** swapping each of `cv_store`, `cv_sign.publicKey`, `cv_store.sig` and `cv_wrap_bio` gives
  "biometric unavailable", and the password unlock still succeeds.
- **R-3:** laxer plain `settings` (auto-lock 240, idle lock off) do not change the enforced values
  when `vault.security` is stricter. Alarms are checked.
- **R-4:** with `vault.security` missing, 1.1 behaviour applies and biometrics are disabled.
- **R-5:** every write path (account edit, `replaceApply`, import, restore previous, change
  password) preserves `security` and `favorite`.
- **R-6:** a 1.1-sealed vault opens in 1.2, and a 1.2 vault with the new fields opens in 1.1. The
  signed-update test is extended both ways.
- **R-7:** a biometric session calling `setSecuritySettings`, `setFavorite`, `exportVault` or
  `listAccounts` gets `password-required`.
- **R-8:** revoking the host permission mid-session gives the password fallback and no silent
  re-request.
- **R-9:** after `bioUnlock`, no PRF bytes appear in any storage area or log (storage scan).
- **R-10:** after `changePassword` in a 1.2 vault with biometrics enrolled, the old password no
  longer unlocks, the new one does, and a following `bioUnlock` still shows the same codes (S3
  counterpart of prototype test 5, against `service.js`).

## 10. Consequences of the preferred directions

| Direction | Consequences |
|---|---|
| **Session-level table, default password** (§3) | Every existing command gets an explicit level. In a biometric session the options page shows "unlock with your password to manage accounts". The QR import also needs a password session, because it uses `findAccount` for the duplicate check. The popup works at both levels. More password prompts for administration are the intended price |
| **Favorites in the vault** (D-U1) | Marking favorites needs a password session; the biometric view shows them read-only. They travel with export and backup, as an account field. Every 1.2 write path must keep the field (R-5). After a downgrade to 1.1, editing an account drops its favorite flag (accounts.js:82). The loss is cosmetic |
| **Security settings in the vault** (§5) | The payload gets a `security` block. After a downgrade, 1.1 drops it at the first account change (`commitAccounts` seals `{ accounts }`). The result is 1.1 behaviour and biometrics disabled until they are re-enabled (R-4). The options page reads the security values from the background instead of `storage.local`, a small UI change |
| **Biometric unlock in a separate tab** (D-B4) | Firefox may close the popup during WebAuthn (bug 2026687). The popup shows "Unlock with biometrics" and opens a small CTA tab, which closes after success; the user then reopens the popup, so desktop has one extra step. On Android the tab is a normal page change. The tab is the only page that touches WebAuthn and the PRF output |

## 11. Owner decisions that block S3

1. Key hierarchy and K_cv lifecycle (§1, §1.1), including the wrap usages on K_pw.
2. Storage (§2): four device-local records, plus the optional `security` and `favorite` fields in
   the vault payload. `settings_sig` is dropped.
3. Trust anchor (§4) and fail-closed rules (§5), including the documented residual risks.
4. Session-level table (§3) with the consequences in §10.
5. D-U1: favorites in the vault.
6. D-B4: biometric unlock in a separate tab.

Decided earlier and only confirmed here:
- RP ID and optional host permission (2026-12-03/04);
- synced passkeys accepted (D-B5);
- D-B7 operations rules.

Waiting for the S1 measurements; not blocking S3 design work:
- D-B8 platform scope;
- D-B9 Chromium RP ID.

## 12. Mandatory S3 release gates (review 2026-12-10)

The review of revision 2 made these conditions binding for S3. S3 is not done, and no 1.2 candidate
with biometrics is built, until every gate has evidence. Architecture approval (§11), S3
implementation authorization and each PR merge stay separate owner decisions.

| Gate | Requirement | Where specified | Evidence S3 must deliver |
|---|---|---|---|
| G-S3-1 | Vault format v1 and the independent master-password unlock and recovery path stay unchanged | Invariants, §5, §7 | R-4, R-6 (both directions, signed-update test extended), unchanged password-path tests |
| G-S3-2 | Cryptographic separation: a biometric session is read-only, administration needs a password session | §1.1, §3 | prototype test 1, R-1, R-7 |
| G-S3-3 | Security settings are authenticated; invalid biometric data fails closed without weakening the password path | §4, §5 | prototype tests 2, 3, R-2, R-3 |
| G-S3-4 | All regression tests R-1 to R-10 implemented and passing in CI, including account updates (R-5), downgrade and upgrade (R-6), key tampering (R-2), permission revocation (R-8) and password changes (R-5, R-10) | §9 | CI run on the S3 PR; a missing test is a failed gate, not `not_tested` |
| G-S3-5 | User-facing and security documentation covers synced-passkey risk (§8, D-B5), the stale code view ("as of", §6) and the limits of rollback detection (§4) | §4, §6, §8 | updated `SECURITY.md`, `PRIVACY.md`, `USER-GUIDE.md` and the enrolment texts in all 8 locales, in the S3 PR |
| G-S3-6 | Biometrics are offered on a browser only when the runtime probe gets a working PRF result **and** that browser and platform passed real-device validation | §7, D-B8 | the S1 matrix plus S4 device acceptance per browser; the enrolment option stays hidden on every browser without both. A browser without evidence keeps password-only unlock |

## 13. S3 implementation notes

Recorded during S3 part A (PR #108). Each note keeps or tightens the approved design.

| Topic | Approved text | Implementation | Why it is equivalent or stricter |
|---|---|---|---|
| Migration (§5 item 4) | copy the plain values into `vault.security` at the first 1.2 password unlock | written at the first `setSecuritySettings` or `bioEnrol` | a password unlock never writes the vault; until migration the 1.1 behaviour applies, as §5 requires; enrolment still migrates first |
| `bioDisable` (§6) | delete `cv_wrap_bio`, rotate K_cv and K_sign | delete all `cv_*` records and set `biometric` to `null`; re-enabling enrols new keys | no key material for a disabled feature stays on the device |
| Lock settings in the options page (§10) | read through `getSecuritySettings` | additionally, changing them needs a password session, also before migration | a locked or biometric session can never weaken the lock |

