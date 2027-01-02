# Security

Status: design, amended by B0 (CTA-001-B0). Product code is not implemented yet; the lock
policy and the CryptoKey storage behaviour are verified by the B0 spike
([spikes/b0-cryptokey/RESULTS.md](../spikes/b0-cryptokey/RESULTS.md)).

## 1. Upstream weaknesses (commit `fd07df3`)

| # | Weakness | Location | Impact |
|---|---|---|---|
| U1 | "Encryption" is a Vigenère cipher over a 65-character alphabet with the password as repeating key; no IV, no integrity | `crypt.js` | Base32 plaintext uses only 32 of 65 symbols, so each ciphertext character narrows the password character; with several keys the password and all secrets are recoverable in seconds. Effectively obfuscation. |
| U2 | Password verifier is a single SHA-256 of `password + extension UUID`, stored in `storage.local` | `loader.js`, `options.js` | Fast offline brute force; UUID is readable from the profile. |
| U3 | Encryption optional; default is no password | `options.js` | Secrets stored in plaintext in the Firefox profile. |
| U4 | Decrypted secrets logged: `console.log(item, tab)` per row, `console.log(res.otp_list)` | `loader.js:57`, `options.js:279` | Secrets in browser console / logs. |
| U5 | Plaintext export kept permanently in a `data:` URL on the options page | `exportSettings()` | Secrets sit in the DOM whenever options are open. |
| U6 | Import clears storage and writes the raw file | `importSettings()` | Silent data loss; arbitrary storage keys (e.g. `hash`) can be injected. |
| U7 | "Forgot password" resets the hash but leaves encrypted keys | `reset.js` | Silent corruption of all secrets. |
| U8 | Characters outside the alphabet map to index −1 → wrap | `crypt.js` | Some passwords silently weaken or break encryption. |
| U9 | `tabs` permission for a cosmetic feature | `manifest.json` | Unnecessary broad permission. |
| U10 | Secrets stored in the popup DOM (`data-key` attribute per row) | `loader.js` | Secrets readable from the DOM for the popup's lifetime. |

Good parts: no network access, no remote code, DOM built with `innerText`.

## 2. Threat model

Protected assets: TOTP secrets and account names (the account list reveals which services
use 2FA).

| Threat | In scope | Mitigation |
|---|---|---|
| Profile files copied (backup, theft, sync, malware reading disk while locked) | yes | AES-256-GCM vault, PBKDF2 key, no plaintext persistence (§3, §6) |
| Encrypted export leaked | yes | Same crypto as the vault; plaintext export only after explicit confirmation (§8) |
| Tampering with stored vault/export (incl. lowering KDF parameters) | yes | GCM tag; all security-relevant metadata authenticated as AAD (§6) |
| Secrets in console, logs, telemetry, network | yes | No logging of account data, no network, no telemetry; grep gate |
| Unlocked session left alone, missed or delayed alarm | yes | Fail-closed deadline gate on every sensitive operation (§5) |
| System clock moved backwards to extend a session | yes | Gate rejects `now < lastActivity` (§5) |
| Data loss through failed import, password change or write | yes | Commit protocol with verification and rollback (§7) |
| Web pages / content scripts reading extension state | yes | No content scripts; `storage.session` not exposed to content scripts by default |
| Malware running as the user while unlocked, keyloggers, compromised Firefox, memory dumps | **no** | Out of scope for any browser extension; documented |
| Clipboard history after copying a code | partial | Codes expire after the period; no clipboard clearing (needs read permission) |

Keeping TOTP secrets in the same browser as passwords reduces the independence of the
second factor. This is a conscious user choice and is documented in the README.

## 3. Cryptographic parameters

Verified 2026-11-18 against the sources in §10.

| Parameter | Value | Basis |
|---|---|---|
| Cipher | AES-256-GCM (Web Crypto), 128-bit tag | NIST SP 800-38D; the 2026 Rev. 1 draft removes tags < 96 bits, we use 128 |
| Nonce | Fresh 96-bit value from `crypto.getRandomValues` for **every** encryption; never derived, never a counter, never reused | SP 800-38D: random 96-bit IVs allowed up to 2^32 encryptions per key. CTA performs one encryption per save (orders of magnitude below). |
| KDF | PBKDF2-HMAC-SHA-256, 600,000 iterations, 16-byte random salt | OWASP Password Storage Cheat Sheet: "600,000 iterations (recommended)" |
| Key | `deriveKey(..., extractable=false, ["encrypt","decrypt"])` | B0-1: non-extractable key survives `storage.session` |
| Password check | Successful GCM decryption; no separate verifier stored | Avoids a fast offline oracle |
| Master password | Mandatory, at least 12 code points (C2, §11.1), confirmation, no character-class rules, no recovery | Loss of password = loss of vault; encrypted export is the backup |

Argon2id (OWASP minimum m=19 MiB, t=2, p=1) is stronger against GPUs but not in Web Crypto;
it would need third-party WASM and `wasm-unsafe-eval`. Kept as a future option: `kdf.name`
in the authenticated header allows migration on the next unlock.

No home-made primitives. TOTP itself (RFC 6238) is HMAC via Web Crypto.

## 4. Key handling during an unlocked session

The popup is destroyed whenever it loses focus, so the key must outlive it.

**Decision (B0-1 PASS):** after unlock the non-extractable AES `CryptoKey` is stored inside
the session record in `browser.storage.session`. The B0 spike showed on Firefox 160.0.1
that this key:

- survives popup close/reopen and event page suspension/restart,
- stays non-extractable in every context (`exportKey`/`wrapKey` → `InvalidAccessError`),
- is gone from every context after `storage.session.remove()`.

Rules derived from the spike observations:

1. **Only the background event page reads the key.** Popup and options page never receive
   the key, the decrypted vault or any secret (§9). Reason: a copy already deserialized into a
   page realm stays usable after the lock (spike observation 1).
2. **No caching.** The background obtains the key through the gate (§5) for each operation
   and keeps no module-level reference to the key or decrypted data. Event pages restart
   often; state lives only in `storage.session`.
3. **No exportable key material anywhere.** The password is never stored; raw key bytes
   never exist outside Web Crypto.
4. **Locking never relies on `runtime.onSuspend`** (async work there does not complete).
5. **Browser restart:** `storage.session` is memory-only and cleared when the browser stops
   (MDN). Additionally `runtime.onStartup` calls `storage.session.clear()`.

Rejected alternatives: password on every popup open (unusable); MV2 persistent background
(no longer needed); raw key bytes in `storage.session` (exportable material, explicitly
excluded); IndexedDB (persists to disk).

Residual risk: while unlocked, key material is in Firefox process memory (possibly swap or
crash dumps). Accepted and documented.

## 5. Lock deadlines (B0-2)

Implemented and unit-tested in
[spikes/b0-cryptokey/extension/session-policy.js](../spikes/b0-cryptokey/extension/session-policy.js),
browser-verified in the spike (checks B0-2a/b).

Session record in `storage.session`:
`{ key: CryptoKey, timeoutMs, lastActivity, deadline }` with
`deadline = lastActivity + timeoutMs`.

- **Validity:** `lastActivity <= now < deadline`, and `deadline === lastActivity + timeoutMs`.
  Anything else (`none`, `expired`, `clock`, `invalid`) fails closed.
- **Gate:** every sensitive operation (account access, code generation, vault modification,
  export) first calls `requireSession()`. If the check fails, the gate removes the session
  and throws `locked`. The alarm is only a cleanup accelerator; correctness does not depend
  on it firing.
- **Non-extendable deadline:** the deadline moves only via `touch()` on a still-valid
  session, triggered by qualifying user activity. An expired session cannot be revived.
- **Qualifying activity:** successful unlock, user opening the popup, copying a code, user
  edits in the options page. Automatic code refresh and background events do **not**
  qualify.
- **Alarm:** `alarms.create("autolock", { when: deadline })` after every touch; on firing
  the background re-checks and wipes or re-arms.
- **Defaults:** 15 minutes (operator decision), configurable; always lock on browser
  restart (§4 rule 5). A changed setting applies to the running session as described in
  §12.1; the optional system-idle lock is in §12.4.
- **Clock:** wall-clock time (`Date.now()`) is required because the deadline must survive
  event page restarts. A backwards jump locks; a forward jump locks early (safe direction).

### 5.1 Implementation (Phase B, `src/lib/service.js`)

- `requireSession()` at the start of every sensitive command; `recheck()` after async work
  (decryption, code generation, encryption) and before any result is returned or written.
- An in-memory **epoch** is incremented synchronously by lock and unlock. An operation that
  started under an older epoch is rejected even if storage looks valid, and the epoch is
  checked again immediately before `storage.session.set` with no `await` in between.
  Storage calls from one context are assumed to execute in call order.
- The session record carries a random `id`; a re-unlock during an operation is detected.
- Regression tests: [test/service.test.mjs](../test/service.test.mjs) (expiry and lock
  during reads and writes, re-unlock, restart, clock rollback, alarm handler) and browser
  tests B6-1…B6-5 ([evidence](evidence/phase-b/README.md)).

### 5.2 Concurrent writes

- Read-modify-write sequences are serialized in the event page (promise chain).
- Every mutation carries the revision the UI last saw; a different current revision is
  rejected with `conflict` (the options page reloads and asks the user to retry).
- `writeVault` re-reads the stored revision right before writing (compare-and-set), so a
  write that happened in between is never overwritten silently.
- The revision is part of the AES-GCM AAD; a manipulated revision fails decryption.
- Phase C applies the same rules to the persistent vault in `storage.local`.
- Write outcomes (C4 review, decision 1): see §7.6.

## 6. Vault format (version 1)

`storage.local` keys: `vault` (current), `vault_backup` (previous revision, see §7),
`settings` (plaintext, no secrets), `backupInfo` (backup reminder metadata, §17).

```json
{
  "format": "cta-vault",
  "version": 1,
  "revision": 42,
  "kdf": { "name": "PBKDF2", "hash": "SHA-256", "iterations": 600000, "salt": "<b64, 16 bytes>" },
  "cipher": { "name": "AES-GCM", "iv": "<b64, 12 bytes>", "tagLength": 128 },
  "ciphertext": "<b64>"
}
```

Implemented in C1: [`src/lib/vault.js`](../src/lib/vault.js), tests in
[`test/vault.test.mjs`](../test/vault.test.mjs).

- **AAD:** UTF-8 of `JSON.stringify([format, version, revision, kdf.name, kdf.hash,
  kdf.iterations, kdf.salt, cipher.name, cipher.tagLength])`. A fixed array, not object
  serialization, so the encoding is unambiguous. Any change to these fields makes
  decryption fail (tested per field). The IV is not repeated in the AAD: AES-GCM already
  authenticates it, and a changed IV fails the tag check (tested).
- **Reader rules (`validateVault`, before any decryption):** exact key sets at every level
  (unknown or missing keys rejected), `format === "cta-vault"`, `version === 1`, revision a
  safe integer ≥ 1, PBKDF2/SHA-256, iterations in [600,000, 10,000,000], salt exactly 16
  and IV exactly 12 bytes of valid base64, `AES-GCM` with a 128-bit tag, non-empty
  ciphertext. Errors are `VaultError` with a reason (`format`, `version`, `header`,
  `decrypt`, `payload`, `conflict`, `write`, `corrupt`); no error carries data.
- **Nonce:** `sealVault` draws a fresh 96-bit IV from `crypto.getRandomValues` on every
  call (via `crypto.js`). 10,000 seals of the same payload produce 10,000 distinct IVs and
  ciphertexts (tested). Expected volume is a few thousand saves per key over its lifetime,
  far below the SP 800-38D limit of 2^32 random-IV encryptions; the key changes with every
  password change (C2).
- **Plaintext payload:** `{ "accounts": [ { id, name, secret, url, algorithm, digits, period, favorite? } ] }`.
  `favorite: true` (1.2, U1) marks a favorite; favorites form a block at the start of the list,
  and moves never cross its border. Changing it is a vault write (password session only, S2 §3).
  Names and URLs are encrypted too.
- **Encrypted export** (`format: "cta-export"`): same cipher and KDF rules with its own salt
  and IV and its own header and AAD; specified in §13.

## 7. Writes, backup and rollback

Goal: no failed write, password change or import may destroy the vault, lock the user out,
or let a wrong or old password change storage. Implemented in C1 as
`createVaultStore(area)` in [`src/lib/vault.js`](../src/lib/vault.js) (background only; wired
to `storage.local` together with the master password in C2, B0-3).

Storage keys: `vault` (current), `vault_backup` (a verified earlier copy, normally the
previous revision of the same key generation), `vault_next` (staged new-generation vault,
only while a rotation is in progress). Every step is a single-key write; operations are
serialized by an in-memory promise chain.

### 7.1 Key generations

The KDF salt identifies a **key generation**: every password (`create`, `rotate`) gets a new
salt, and the salt is authenticated in the header. The salt is only an identifier; a key
counts as verified solely after it has authenticated a ciphertext of that generation. An
AES-GCM failure alone never distinguishes "wrong key" from "damaged ciphertext", so a
failure alone never changes storage.

### 7.2 Operations

| Operation | Guarantee |
|---|---|
| `create(key, payload, {kdf})` | First vault only (revision 1); refused (`exists`) if any vault copy exists. |
| `commit(key, payload, {expectedRevision})` | Compare-and-set on the revision (`conflict`), then the key must **open the current vault** (`auth`) – an unrelated key or a damaged vault is never overwritten. The new vault reuses the current KDF parameters, so a commit can never change the key. Steps: backup = current → vault = new → read-back verify → rollback on failure. A leftover `vault_next` is removed. |
| `rotate(oldKey, newKey, {expectedRevision, kdf})` | Password change. Old key must open the current vault; the new generation needs a new salt (`generation`). Steps below (7.3). |
| `load(key)` | **Read-only.** `ok` if the current vault opens. `recoverable` (with `source`, `revision`, `damage`, `generationVerified`) if the current vault does not open but a copy of the **same generation** does – the key is thereby verified, so the current copy is damaged. Otherwise `decrypt` (current header intact) or `corrupt` (header unreadable); nothing is written. |
| `restoreBackup(key, {allowUnverifiedGeneration})` | Explicit recovery after user confirmation. All checks are repeated at write time: refused while the current vault opens (`current-valid`, so a valid newer vault is never rolled back), never from a copy of another generation, and the newest verified same-generation copy wins. If the current vault's header is unreadable, its generation is unknown; recovery then additionally requires `allowUnverifiedGeneration: true` (separate, explicitly authorized confirmation). |

### 7.3 Password rotation and interruption

1. `vault_next` = new vault (new key, new salt), read-back verified – *stage*
2. `vault_backup` = current vault (old generation) – *rollback copy*
3. `vault` = new vault, read-back verified – *switch; completion point*
4. `vault_backup` = new vault – *old generation dropped*
5. remove `vault_next`

Which password opens the vault after an interruption (tested, "restart" = fresh store over
the remaining storage):

| Interruption | Old password | New password |
|---|---|---|
| before/while staging (step 1 fails or crashes) | opens | – |
| after staging, before the rollback copy | opens | – |
| after the rollback copy, before the switch | opens | – |
| switch write fails, storage usable (rolled back) | opens | – |
| switch write damaged, then crash (rollback impossible) | – | recoverable from `vault_next` (explicit restore) |
| crash after the switch write, before verification | – | opens |
| crash after verification, before the backup update | – | opens |
| backup update fails or is damaged | – | opens (`backupRefreshed: false`) |
| after successful rotation | – | opens |

In every case at least one password reaches the intact data. Once the switch (step 3) has
written the new vault, the old password can no longer restore anything: the remaining
old-generation backup belongs to another generation than the current vault, so recovery
refuses it even with `allowUnverifiedGeneration`. A leftover old-generation backup
(`backupRefreshed: false`) is replaced by the next regular commit.

### 7.4 Fault-injection and negative tests

[`test/vault.test.mjs`](../test/vault.test.mjs): wrong keys (intact and damaged vault),
different salts, valid primary with stale backup, damaged primary with valid same-generation
backup, damaged backup, both copies unreadable, structurally destroyed primary,
concurrent commit/rotate on one revision (exactly one wins), storage failures at every
step of commit and rotation (`set` throws, value lands damaged, storage dies before or after
a write). Mutation checks: removing the generation check fails 8 tests; removing the
"current vault still valid" check fails 1; ignoring the staged copy fails 1 (lock-out case).

### 7.5 Trade-offs and assumptions

- No automatic recovery: a damaged vault needs an explicit, confirmed restore. This costs a
  dialog but guarantees that no password attempt or decryption failure writes storage.
- A structurally destroyed current vault (header unreadable) cannot prove its generation.
  The store supports recovery only with the separate `allowUnverifiedGeneration` consent.
  **The service does not use it** (issue #8). `unlock` reports such a vault, and stored
  copies without a single readable header, as `damaged`. The answer is the same for every
  password, because a structurally unreadable header is a storage fact that does not depend
  on the password, so no password oracle arises. `restore` stays refused. The UI explains
  that only the last encrypted export can restore the accounts (USER-GUIDE §5).

  A failing ciphertext under an intact header still reports `unlock`: there, a wrong
  password and damage cannot be told apart.

  Tests: `issue #8` in `test/service.test.mjs`; browser check C2-5b. Residual edge, once enabled: if that happens exactly after a rotation whose backup update
  failed, the confirmed restore could use the old-generation backup; it requires a storage
  failure at step 4, later structural destruction of the vault, and a double confirmation.
- Not provable in Node, to verify in the browser (C2/C6): a single `storage.local.set` of
  one key is atomic; a resolved `set` is visible to the next `get`; one event page instance
  writes at a time (compare-and-set limits a violation to `conflict`).
- Import (C5) and export recovery (C4) build on these operations.

## 8. Import and export

- Import of a legacy `totp.json` or a `cta-plain` v1 file (C5): preview, then apply.
  Rules and flow in MIGRATION.md §2; security properties in §14.
- Export (C4): encrypted by default; unencrypted CTA format and legacy `totp.json` only
  after a warning and confirmation, legacy only when lossless. Specified in §13.

## 9. Separation of codes and secrets

- The background is the only context that decrypts the vault or generates codes.
- Popup message `getCodes` returns `[{ id, name, url, code, validUntil }]`, never secrets.
- Options page receives the account list without secrets. Secret fields are write-only
  (enter a new secret to replace it); no "show secret" in the first release.
- The DOM never contains secrets except transiently in an input while the user enters one. A refused
  key stays there, masked, for correcting; saving, cancelling, a tab switch or a lock clears it.

## 10. Permissions, CSP, development rules, sources

- Permissions: `storage`, `alarms`, `activeTab`; optional `idle`. No host permissions, no
  `tabs`, `downloads` or `clipboardWrite`. `data_collection_permissions: { "required": ["none"] }`.
- Default MV3 CSP, no inline scripts, no `eval`, no remote code, no content scripts.
- Synthetic secrets only. Never log accounts, secrets, codes, keys or passwords. Gate before
  each phase: `console.` grep reviewed, fixtures checked.
- **B0-3:** satisfied by C2. Persistence is enabled only together with authenticated
  encryption and the master password; the Phase B `devUnlock` and its fixtures are removed
  from the product (fixtures live in `test/helpers/`; static test and package check). The
  import apply step arrives with C5 (§14).

Sources (checked 2026-11-18):

- OWASP Password Storage Cheat Sheet – https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- NIST SP 800-38D and Rev. 1 drafts – https://csrc.nist.gov/pubs/sp/800/38/d/r1/2prd
- MDN `storage.session` – https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/storage/session
- Mozilla bug 1724754 (`setAccessLevel`) – https://bugzilla.mozilla.org/show_bug.cgi?id=1724754

## 11. Master password, key derivation and key lifetimes (C2)

Since 1.3 the user interface calls this password the **local CTA password**. This document keeps "master password" for it;
the password of a shared vault is a second, independent one (section 18).

Implemented in [`src/lib/kdf.js`](../src/lib/kdf.js) and
[`src/lib/service.js`](../src/lib/service.js); evidence in
[evidence/phase-c2](evidence/phase-c2/README.md).

### 11.1 Password rules

- At least 12 Unicode code points, at most 1024; long passphrases welcome; no
  character-class rules. Setup and change require confirmation.
- NFC normalization is applied identically for setup, unlock and change (tested with
  composed/decomposed input; the password-based portability fixture opens with both forms
  on Windows, Linux and macOS in CI).
- The UI warns that there is no recovery without the password. Encrypted export (C4) is
  the planned backup path; until then a forgotten password means data loss.

### 11.2 Unlock sequence (untrusted header)

1. Strict header validation (`validateVault`): exact fields, base64 lengths checked before
   decoding, salt 16 bytes, iterations in [600,000, 10,000,000], ciphertext ≤ 8 MB.
2. `deriveKey` re-validates the KDF parameters (`isValidKdf`) before PBKDF2.
3. PBKDF2-HMAC-SHA-256 → non-extractable AES-256-GCM key.
4. AES-GCM decryption with the header as AAD. Only a successful decryption makes the vault
   – including its KDF parameters – trusted. A wrong password and a damaged or manipulated
   vault are indistinguishable and never write storage (`storage.local` compared
   byte-for-byte in the browser tests).

If the current header is unreadable, the KDF parameters of a structurally valid backup or
staged copy are used; recovery then follows §7 (explicit confirmation).

### 11.3 Measurements (Firefox 160.0.1, Windows 11, AMD Ryzen 7 3700X)

| Case | Time |
|---|---|
| Cold unlock (fresh browser process), 600,000 iterations | 126 ms |
| Wrong password, new guess (full PBKDF2) | 116 ms |
| Repeated attempt with byte-identical input (password, salt, iterations) in the same process | 3–5 ms; PBKDF2 is still called, Firefox's crypto library returns a cached result (11.7) |
| Forged, structurally valid header with 10,000,000 iterations | 1.87 s, then fails at AES-GCM; UI stayed responsive (max 2 ms ping) |
| Out-of-bounds iterations (1e12) | rejected in 2 ms, no PBKDF2 |
| Node 24 reference (same machine): 600k / 2M / 10M | 105 ms / 348 ms / 1.74 s |

Denial of service: a forged header costs at most about 2 s per unlock attempt on this
machine (perhaps 5–10 s on slow hardware) and then fails without writing. Web Crypto
runs asynchronously and the UI shows progress, so nothing freezes. An attacker able to
write `storage.local` can delete the vault anyway, so the header bound does not create a
new capability. Recommendation: keep the current reader bound; if slow target hardware
shows unacceptable times, lower `MAX_ITERATIONS` (e.g. to 2,000,000) as an explicit,
documented reader-rule change – legitimate vaults use 600,000 and stay compatible.

### 11.4 Session invalidation on password change (C2-A3)

`changePassword` re-derives the current key from the password (re-authentication), locks
the session **before** any key work, rotates the vault (§7.3) and leaves the session
locked; the user unlocks with the new password. Every operation reads the key through the
deadline gate and compares the session's key generation (salt) with the vault's; a stale
session record is rejected and wiped. Tested in Node and in Firefox: the old session key
cannot decrypt the new vault; operations during the change are rejected; the old password
neither unlocks nor restores; hard kills at 100/350/800 ms into a change always leave
exactly one working password and intact data.

### 11.5 Lifetimes of the password and keys

| Item | Where | Lifetime |
|---|---|---|
| Password string | page input → message → background | until the request ends; inputs are cleared after every attempt; JavaScript strings cannot be zeroed, they are garbage-collected |
| PBKDF2 base key | Web Crypto, non-extractable | inside one `deriveKey` call |
| Vault key (`CryptoKey`) | `storage.session` (memory), non-extractable | until lock, expiry, password change or browser exit; never in page realms (static test) |
| Decrypted payload | background, per operation | transient JS objects |
| PBKDF2 output cached by NSS | Firefox's crypto library, process memory | measured: byte-identical input returns in 0–1 ms after lock and expiry, so the material outlives the session until the browser process exits (11.7); never persisted. Observed: after a browser restart the new process serves nothing from it (the first derivation costs the full time). This is a statement about cache invalidation, not about memory sanitization: whether the old process memory is overwritten is not known and not claimed |

Nothing password-derived is persisted except the encrypted vault (verified by scanning
`storage.local`/`storage.session` for passwords and synthetic secrets).

### 11.6 Remaining assumptions

- Single-key `storage.local.set` atomicity and read-after-write visibility: consistent with
  the kill/restart tests (no torn vault observed in 5 crash scenarios), not proven (11.8).
- The NSS PBKDF2 cache is measured behaviour, not documented Web Crypto behaviour; its size
  and eviction policy in current Firefox are not verified (11.7).
- Malware with access to the running browser process remains out of scope (§2).

### 11.7 Why a repeated unlock takes 3–5 ms (C2 review)

Question: is the fast repeated unlock caused by application caching, a reused session or
`CryptoKey`, an authentication bypass, or Firefox itself?

**Proven by tests in the repository:**

- **The application derives on every attempt.** A test-only spy on
  `crypto.subtle.deriveKey` counts exactly one PBKDF2 derivation per unlock attempt in
  every scenario of [`test/auth-invariant.test.mjs`](../test/auth-invariant.test.mjs).
  The scenarios cover:
  - after setup and after a successful unlock,
  - after lock, expiry, event-page restart and browser restart,
  - after rotation,
  - distinct string instances, and NFC/NFD input.

  `unlock` never reads the session key. It derives from the supplied password and must
  decrypt the **current** vault with AES-GCM (§11.2).
- **The speedup sits inside Firefox Web Crypto, below the application.** Browser check
  C2-10 runs the same spy in an extension page. These inputs each take about 110–170 ms:
  - the first derivation,
  - a different password,
  - a different salt,
  - 600,001 iterations.

  Byte-identical input takes 0–1 ms, while the spy still counts one PBKDF2 call. This also
  holds for a new string instance and for NFD input that normalizes to the same bytes. Raw
  `importKey` + `deriveBits`, without any application code, shows the same pattern: about
  110 ms the first time, 0 ms on repeat. In an exploratory probe outside the suite, keys
  from repeated derivations interoperated, so the cached output is the correct one.
- **No authentication bypass.** Browser check C2-9 runs scenarios 2–10 on real storage.
  Every wrong password fails and leaves `storage.local` byte-identical, and every correct
  password opens. This holds after lock, expiry, event-page restart, browser restart and
  rotation. A byte-identical wrong guess repeated three times is also served from the
  cache in a few ms and still fails: the cached value is the PBKDF2 output of that wrong
  input, so it cannot decrypt the vault.
- **The cache is per process.** After a browser restart, the first attempts (correct and
  wrong) take the full time again. The old password after a rotation also takes the full
  time, because the new vault has a new salt.

**Strong evidence from source code, not run:** NSS softoken keeps a PBKDF2 result cache,
`PBECache` in `lib/softoken/lowpbe.c`. It was introduced for Firefox's own repeated
password-based derivations and later enlarged:

- [Bug 1606927 commit](https://source-hub.etos-pro.ru/mozilla/gecko-dev/commit/c70fa24ea8d55927f8b5fef9c8ba607b7053bf0b)
- [nss-3.79 "increase pbe cache" patch (RHEL)](https://git.almalinux.org/rpms/nss/src/branch/c8-beta/SOURCES/nss-3.79-increase-pbe-cache.patch)
- [Bug 1726022](https://bugzilla.mozilla.org/show_bug.cgi?id=1726022)
- [lowpbe.h](https://searchfox.org/firefox-main/source/security/nss/lib/softoken/lowpbe.h)

Firefox implements Web Crypto PBKDF2 on NSS softoken, which matches the measurements.

**Not verified (hypotheses):**

- the exact cache size and eviction policy in Firefox 160;
- whether other builds or future NSS versions keep the cache.

**Security assessment:**

- **Brute force is not accelerated.** Each new guess is a new input and costs the full
  PBKDF2 time. Re-trying an identical guess gains no information.
- **The invariant holds.** A locked vault never opens because derived material exists in
  memory: every attempt re-derives and must authenticate the current vault generation.
- **Residual exposure.** PBKDF2 output for recently used passwords stays in Firefox process
  memory after lock and expiry, until the browser exits. Reading it requires access to the
  running browser process, which is out of scope (§2).
- **No correction possible or needed in CTA.** Web Crypto offers no way to clear the NSS
  cache.

**Re-check on Firefox for Android and Firefox ESR (1.1-B3, 2026-11-30/12-01):**

`docs/evidence/1.1-b3/UNLOCK-TIMING.md` repeats the measurements with non-secret instrumentation. A wrapper on the background's `deriveKey`/`deriveBits` is attached over the remote debugging protocol, test only.

- **Firefox for Android 160.0.1** (Android 14 emulator):
  - one PBKDF2-SHA-256 with 600,000 iterations per attempt;
  - a vault sealed outside the browser took 626 ms on its first unlock and 10 ms on the second;
  - a direct repeat took 0 ms.
- **Firefox ESR 153.8.0 with a real restart and a permanent install:**
  - the same pattern;
  - the first unlock after the restart took the full time;
  - no entry was evicted after 32 other derivations or after 60 s.

The assessment above is unchanged. Owner decision of 2026-12-01: document the behaviour and change nothing in the crypto, the salt handling or the vault format. The investigation is closed unless new evidence appears.

### 11.8 Storage atomicity (C2 review)

The implementation does not depend on atomic multi-key writes:

- Every step of `commit` and `rotate` writes exactly one key and is followed by a read-back
  check (§7.2, §7.3).
- The interruption table in §7.3 covers a stop between any two steps.

The remaining assumptions are per key (§7.5): one `storage.local.set` of one key is
all-or-nothing, and a resolved `set` is visible to the next `get`.

Evidence:

- **Node fault injection** at every write step of commit and rotation: `set` throws, the
  value lands damaged, or storage dies before or after a write (§7.4,
  [`test/vault.test.mjs`](../test/vault.test.mjs)).
- **Firefox hard kills** (C2-7, C2-8, [evidence](evidence/phase-c2/README.md)): five crash
  scenarios in total, during a write burst and at 100/350/800 ms into a password change,
  run on Windows, Linux and macOS in CI. After each restart exactly one password opened
  intact data, and no torn value was observed.
- **Not proven:** single-key atomicity is Firefox behaviour that a kill can only sample.

## 12. Session security (C3)

C3 completes the session lifecycle on the persistent vault. It keeps the B0/B6 rules
(§4, §5) and adds the parts below. Evidence: [evidence/phase-c3](evidence/phase-c3/README.md),
[`test/session-c3.test.mjs`](../test/session-c3.test.mjs).

### 12.1 Session expiration

| Requirement | Implementation |
|---|---|
| Default 15 minutes, configurable | `autoLockMinutes` (1–240) on the options page; default 15 |
| Checked before every sensitive operation | `requireSession()` at the start, `recheck()` after async work and before any result or write (§5.1) |
| No revival by delayed activity | `touch()` only accepts a valid session; validity is checked with the session's own values before a new timeout is applied |
| Changed setting | A **shorter** time applies at once, measured from the last activity, and locks immediately if already exceeded. A **longer** time applies from the next qualifying activity, so a settings write never extends a session by itself |
| TOTP refresh is not activity | `getCodes` and `listAccounts` never touch the session (unit test and browser check C3-3) |
| Alarms are cleanup only | The gate decides; the `autolock` alarm only wipes earlier (B6-5) |
| Clock changes | Backwards → `clock`, locked; forwards → early lock (safe direction) |
| Event-page restarts | All state is in `storage.session`; a new instance applies the same deadline (unit test, B6-4) |

Settings changes reach the background through `storage.onChanged`
(`onSettingsChanged`), serialized with all other session updates.

### 12.2 Browser restart

`storage.session` is memory-only, and `runtime.onStartup` clears it (§4 rule 5). Pages
never hold the key or secrets, so no page state can stand in for a session. Tested:

- C3-1, graceful quit and restart: no session record, every sensitive command returns
  `locked`, the popup asks for the password, the vault is byte-identical and opens with
  the password.
- C2-6/C2-7/C2-8, hard kill, including during writes and password changes (§11.8).

### 12.3 Fresh password verification for sensitive operations

| Operation | Verification |
|---|---|
| Change master password | Valid session **and** the current password, re-derived; the session is locked before any key work (§11.4) |
| Restore from a backup copy | Password + explicit confirmation; same key generation only; never replaces a current vault that still opens (§7.2) |
| Future export (C4) | `authorizeSensitive(password)`, below |

`authorizeSensitive(password)` is the reusable gate for C4 and later sensitive features:

1. `requireSession()`: a locked or expired session fails before PBKDF2.
2. Reads the **current** vault header; its key generation must equal the session's,
   else the session is wiped (`generation`).
3. Derives a new key from the supplied password and must open the current vault.
4. `recheck()`: a lock, expiry or re-unlock during PBKDF2 aborts the operation.
5. Returns the freshly verified key, revision and payload to the calling background code.

The session key is never consulted, so possessing an unlocked session is not enough
(unit test: the session's own `CryptoKey`, offered as a password, is rejected before any
crypto). A wrong password does not write and does not lock. The function is not
reachable through messages; C4 calls it inside its own `exclusive()` section.

Not implemented: a retry limit for wrong passwords during an unlocked session. Each
attempt costs a full PBKDF2, and an attacker with an unlocked session already sees the
codes. A limit is a C4 design question (§12.6).

### 12.4 Optional system-idle lock

Firefox facts, read from the Firefox 160 implementation (`ext-idle.js`, `idle.json` in
`omni.ja`):

- States are only `active` and `idle`. **Firefox has no `locked` state**, so a locked
  screen alone is not detected.
- Idle time comes from `nsIUserIdleService`, the platform idle time.
- The minimum detection interval is 15 s.
- `onStateChanged` is a persistent event: it wakes the event page. The interval is
  stored in the extension's startup data.

Implementation:

- Off by default. The options checkbox requests the optional `idle` permission inside
  the click handler; Firefox grants it without a prompt. Unchecking removes the
  permission. A revoked permission switches the setting off on the next options load.
- Idle time 1–60 minutes (`idleLockMinutes`, default 5), applied with
  `setDetectionInterval`.
- On `idle`, the background wipes the session if the setting is on. It only ever
  shortens a session; the deadline gate stays the security boundary.
- No host permissions; the manifest gains only `optional_permissions: ["idle"]`.

Limitations:

- No screen-lock detection in Firefox.
- What counts as input depends on the platform idle service: system-wide on Windows and
  macOS (expected, not verified here), and display-server dependent on Linux.
- Browser check C3-4 verifies the real permission flow and a real idle transition in the
  test environment (no input for 60 s), where the platform reports idle. Real desktop
  behaviour with a user away from the keyboard is MANUAL_REVIEW.

### 12.5 Recovery with an unverifiable vault generation (issue #8): proposal only

Current state: `restoreBackup(key, { allowUnverifiedGeneration: true })` exists in the
store (§7.2) but the service never passes it. If the current header is unreadable,
recovery is refused. No unsafe fallback exists, and a current vault that still opens is
never replaced (unit test C3.5, §7.2 `current-valid`).

Proposed design (needs an architecture decision before implementation):

1. Offered only when the current vault header is unreadable **and** a backup or staged
   copy opens with the entered password.
2. A separate dialog explains that the current vault's generation cannot be verified,
   that an older generation may be restored, and that newer changes may be lost. It
   names the revision of the copy that would be restored.
3. Two confirmations: the existing checkbox plus typing a fixed word (or a second,
   separate button). The password is entered again in the dialog.
4. Before the write, the unreadable current value is preserved under a separate
   `vault_damaged` key, so the step can be undone by hand. This is a new storage key and
   a format decision.
5. Never automatic, never from a copy of another generation than the password opens.

Open decisions: points 3 and 4 (confirmation form, keeping the damaged copy), and
whether this lands in C3 or together with export in C4, which gives a safer recovery
path (restore from an export file).

### 12.6 Open questions for review

- Retry limit or delay for `authorizeSensitive` and unlock (currently PBKDF2 cost only).
- Whether the idle lock should become the default once desktop behaviour is reviewed.
- Issue #8 decisions (§12.5).

## 13. Export and restore (C4)

Implemented in [`src/lib/export.js`](../src/lib/export.js) (formats) and
[`src/lib/service.js`](../src/lib/service.js) (`exportVault`, `importExport`); evidence in
[evidence/phase-c4](evidence/phase-c4/README.md), tests in
[`test/export.test.mjs`](../test/export.test.mjs).

### 13.1 Encrypted export `cta-export` v1

```json
{
  "format": "cta-export",
  "version": 1,
  "kdf": { "name": "PBKDF2", "hash": "SHA-256", "iterations": 600000, "salt": "<b64, 16 bytes>" },
  "cipher": { "name": "AES-GCM", "iv": "<b64, 12 bytes>", "tagLength": 128 },
  "ciphertext": "<b64>"
}
```

- **Key:** PBKDF2-HMAC-SHA-256 over the NFC-normalized export password, a fresh 16-byte
  salt per export, 600,000 iterations → AES-256-GCM, fresh 96-bit IV per export.
- **AAD:** `JSON.stringify([format, version, kdf.name, kdf.hash, kdf.iterations, kdf.salt,
  cipher.name, cipher.tagLength])`. The format string is authenticated, so a vault can
  never be read as an export or the reverse (tested both ways).
- **Reader (`parseExport`):** text length ≤ 8 MB + 4 KB before `JSON.parse`; exact key
  sets; bounded KDF (same rules as the vault, §6); salt 16 and IV 12 bytes; ciphertext ≤ 8 MB.
  Checked before any key derivation.
- **Payload** (inside the ciphertext only):
  `{ type: "cta-accounts", version: 1, exportedAt, accounts: [ { name, secret, url,
  algorithm, digits, period } ] }`. Array order is the account order. The vault-internal
  `id` is not exported; restore assigns new ids. **1.2 (U1):** a favorite account also carries
  `favorite: true`; the key is absent otherwise, so an export without favorites keeps the 1.1
  shape. CTA 1.1.x rejects a file with a favorite as malformed (exact shape); restore it with
  1.2 or later. On restore, favorites are listed first. Plaintext exports never carry it. No account count, names or dates appear in
  the clear.
- **Payload validation:** exact shape, and every account must pass the same validation as
  manual entry. A file with one invalid account is rejected as a whole.
- **Independent decryption:** the file plus its password are enough. Nothing from the
  Firefox profile is needed (tested: the browser's downloaded file is decrypted in Node
  with the format code alone, and a committed fixture opens on Windows, Linux and macOS).

### 13.2 Export flow

1. The options page sends `exportVault` with the kind and passwords. Input checks run
   first: a short or unconfirmed export password, an export password equal to the master
   password (after NFC), or a missing confirmation for unencrypted kinds fail **before**
   any PBKDF2.
2. `authorizeSensitive(password)` (§12.3): a valid session and a fresh master-password
   derivation against the current vault.
3. Encrypted: a new KDF and key from the export password; seal; **self-check**: the text
   is parsed and decrypted again with a fresh derivation and compared with the vault
   accounts. A mismatch returns `export-verify` and no file.
4. `recheck()`: a lock or expiry during any of this returns nothing.
5. The page receives `{ fileName, text, count }` once, downloads it through a Blob URL
   and an `<a download>` element (no `downloads` permission), removes the element and
   revokes the URL right after the click. Password fields are cleared after every
   attempt. The export writes nothing to storage; the backup reminder metadata is written
   only when the user confirms the save of an encrypted export (§17).

Export password: separate from the master password by default (approved decision). The
option "use my master password" is explicit and not recommended in the UI.

### 13.3 Unencrypted exports

- **`cta-plain` v1:** `{ format: "cta-plain", version: 1, exportedAt, notice, accounts }`
  with the same account fields as the encrypted payload. Complete, so no parameter is
  converted or dropped.
- **Legacy `totp.json`:** `{ otp_list: [ { name, key, url } ] }`. The original extension
  supports only SHA-1, 6 digits and 30 s (ARCHITECTURE.md §1.3). The options page lists every
  incompatible account with the parameter that cannot be expressed and disables the
  button; the background refuses again (`legacy-incompatible`). A lossy legacy file is
  never produced.
- **otpauth link list (1.2, F2, #105, owner approval 2026-12-14):** `cta-otpauth-links-<date>.txt`,
  one `otpauth://totp/<label>?secret=…[&issuer=…]&algorithm=…&digits=…&period=…` per line, for
  moving to another authenticator app (D-F4: the only additional format; no QR export). Not a
  backup: the site URL, favorites and order are lost, and the page says so. The label is chosen
  so that CTA's own import returns the same name ("Issuer (account)" → `Issuer:account` plus
  `issuer`; another name with ":" gets an empty issuer). It never counts as a backup (§17).
  Compatibility with other apps is claimed only where `docs/acceptance/F2-LINKLISTE-1.2.md` B
  records a PASS.
- All three need the fresh master password, a separate warning and the explicit confirmation
  checkbox. The text exists only in the message response and the Blob; no copy is kept.

### 7.6 Write outcomes (C4 review, decision 1)

Adding, editing, deleting and moving accounts and the restore (§13.4) share one write path
(`commitAccounts` in [`service.js`](../src/lib/service.js)). Every answer matches the
stored state:

| Outcome | When | Answer |
|---|---|---|
| Rejected, nothing written | gate, revision, `recheck()` or the epoch check right before the write fails; the store refuses before writing (`conflict`, wrong key); a write fails and storage still shows the old revision | `locked`, `conflict`, `invalid` or `internal` |
| Committed | the commit returned, or a failed write whose new revision with exactly the intended accounts is in storage | `{ revision, locked }`; `locked: true` when the session was locked or expired during or right after the write. The session then stays locked |
| Unknown | a write failed and storage cannot show either state (for example, storage became unreadable) | `unknown`; never a success |

The epoch check sits immediately before the commit with no `await` in between, so no write
starts after a lock or re-unlock. A lock that arrives while the write is already running
cannot stop it; it is reported as `locked: true` next to the result. Committed changes are
never rolled back or repeated by this path, and the revision compare-and-set stays the
store's own second line (§5.2). Tests: `test/write-outcome.test.mjs` (each mutation with a
lock before, during and right after the write; failed writes in all three outcomes) and
`test/export.test.mjs` (restore).

### 7.7 Undelivered messages (C4 review, decision 3)

A message sent while the event page restarts can fail with "Receiving end does not exist".
`call()` in [`ui.js`](../src/lib/ui.js) sends it again only for commands that change
nothing (`status`, `getCodes`, `listAccounts`, `importPreview`, `lock`), at most twice,
with a short delay. Every other command (account changes, restore, export, unlock, setup,
recovery, password change, activity) is sent exactly once. If it fails to arrive, the page
reports `unknown` ("unknown whether the change was saved") and reloads the account list
from the background, which shows the real state and current revision; the user decides
whether to try again. A second attempt carries the reloaded revision, so it can never apply
a change twice. Automatic retries of mutations with operation identifiers are not
implemented; the reload makes them unnecessary for C4.

**Confirmed (#31, 2026-12-04):** Firefox sends a message that arrives while the event page is
suspending to the context being unloaded. In a forced-suspension probe, 19 of 70 writes that
reported "Receiving end does not exist" had been stored. The "unknown" outcome above is
therefore required, not just cautious. See `docs/evidence/ci-31/README.md`.

### 13.4 Restore (C4.4, revised after the C4 review)

`importExport({ text, password, masterPassword })` restores a `cta-export` into an **empty**
vault. Restoring is a persistent, security-sensitive write, so the order is:

1. Export password shape and file header are checked (bounded, before any PBKDF2).
2. `authorizeSensitive(masterPassword)` (§12.3): a valid session and a fresh derivation of
   the **destination's** master password that must open the current vault.
3. The destination must be empty (`vault-not-empty`).
4. The **export password** derives the file key; the file must authenticate and every
   account must pass the shared validation. Wrong export password and modified file both
   report `import-decrypt`.
5. `recheck()`: a lock, expiry or re-unlock during the PBKDF2 work aborts.
6. The vault is read again right before writing: it must still be empty and at the
   revision that was verified in step 2 (`conflict` otherwise), and the single `commit`
   uses that revision for compare-and-set (§7).
7. Immediately before the commit, with no `await` in between, the session epoch is
   checked: a lock or re-unlock that arrived during the reads of step 6 aborts without
   writing. A lock that arrives while the commit is already writing cannot stop it; the
   restore is then reported as completed with `locked: true` and the session stays locked
   (found by CI on macOS, fixed and tested). Restore uses the shared write path and
   outcome rules of §7.6.

The two passwords stay separate: the master password never opens an export, and the
export password is never accepted as the master password (tested both ways). Nothing is
written on any failure. The import into existing accounts (legacy `totp.json`, `cta-plain`)
is C5 (§14); merging an encrypted export stays out of scope.

### 13.4a Restore or replace from an encrypted backup (#25, in the 1.0 scope)

Operator decision (CTA-RECOVERY-REPLACE): restoring an encrypted backup also works when the
vault already holds entries. The user never has to empty the vault by hand. Merging stays a
separate, post-1.0 feature (issue #17). Nothing is replaced automatically or as a side
effect of a failed unlock or restore.

**Flow, version 2** (operator acceptance of 0.9.4 failed on usability; architecture
approved as [PLAN-25-REPLACE-V2.md](PLAN-25-REPLACE-V2.md); service `replacePreview` →
`replaceApply`; options page "Restore: replace the vault with an encrypted backup"):

1. **Check (one request).**
   - The user chooses the file and enters the export password and the master password once.
   - The current vault's master password is verified fresh (`authorizeSensitive`); a wrong
     one is `current-password` and is checked first.
   - The backup is parsed (bounded, before any PBKDF2) and opened with the export password.
     A wrong password and a damaged file give the same answer, `import-decrypt`, because
     AES-GCM cannot tell them apart.
   - The preview returns counts and names only, never secrets: entries in the backup, in the
     current vault, in both (identity = normalized secret and parameters), only in the
     current vault, only in the backup; and whether a kept previous vault would be
     overwritten.
   - **Pending replacement.** The backup's accounts are sealed (AES-GCM) with a fresh random
     non-extractable key. That key is stored only in the session record (`replaceKey`), so
     every lock or session end destroys it together with the session key, whether or not
     the pending data itself was removed yet. `storage.session` keeps `pendingReplace`:
     session id, key generation, revision, SHA-256 of a 128-bit single-use token, creation
     and expiry time (creation + 180 s), entry count and the sealed accounts. All of these
     bindings are the AES-GCM additional data, so a changed field makes the copy unusable.
     A sealed copy larger than a stored vault can be (8 MB of ciphertext) is refused
     (`replace-too-large`). There is no entry limit: every backup CTA creates can be restored (#166).
   - The page receives the token and keeps it only in a script variable. Both password
     fields are cleared after a successful check. After a refusal they keep the entry,
     masked, so it can be corrected (#175); a tab switch, a lock or closing the page
     clears them. No derived key or plaintext entry outlives the request.
   - The check is not an activity and never extends the session.
2. **Replace (one request, only the token).**
   - The pending replacement is consumed first: single use, whatever happens next.
   - It must be unexpired (checked on every read: `createdAt ≤ now < expiresAt`; an expired
     one never becomes valid again, also if the clock goes back) → otherwise
     `replace-expired`.
   - Same session id and key generation, matching token hash, the key present in the
     session record, and the sealed copy must open with its bindings, with the expected
     count → otherwise `conflict`.
   - The vault is re-read with the session key right before the write; another revision is
     a `conflict`.
   - The page asks for one explicit confirmation in a modal dialog for a populated vault
     (initial focus on Cancel). Security does not depend on the dialog: without the token
     and a valid pending replacement nothing is written.
   - Cancel, choosing another file or editing the form, leaving the page (`pagehide`, best
     effort; the token dies with the page anyway) and the expiry drop the pending
     replacement. The alarm `replace-expiry` removes expired data; validity never depends on
     that alarm.
3. **Keep the previous vault, then write.**
   - For a populated vault, the store first writes the current vault, exactly as stored, as
     `vault_previous` (`keepPrevious`) and reads it back. The copy must equal what was
     written and must open with the key.
   - Only then does `commitAccounts` run, the one write path: `vault_backup` = current,
     `vault` = new, read-back verify, rollback on failure, `reconcile` decides the outcome
     (§7.6).
   - The new contents are sealed with the destination vault's own key and KDF header, so
     the master password and the key generation stay the same. The backup's export password
     never opens the vault.

**Outcomes.**

| Situation | Answer | Vault |
|---|---|---|
| success | `{ replaced, previous, keptPrevious, locked }` | new contents; previous kept |
| wrong master password (check) | `current-password` | unchanged; nothing pending |
| wrong export password or damaged file (check) | `import-decrypt` | unchanged; nothing pending |
| sealed copy above the vault limit of 8 MB (check) | `replace-too-large` | unchanged; nothing pending |
| pending replacement expired (180 s) | `replace-expired` | unchanged; consumed |
| writing the copy failed, or the commit was rolled back | `replace-failed` | unchanged ("failed without data loss"); a new check is needed |
| vault changed, other session, wrong, missing or reused token, cancelled, tampered pending data | `conflict` | unchanged |
| session expired or locked | `locked` | unchanged; pending data and key wiped |
| store cannot tell whether the commit happened | `unknown` | the page reloads what storage holds |
| locked during or after a committed write | `locked: true` next to the result | new contents |

A success is reported only for a commit the store verified or reconciled. A failure is
reported only when storage still holds the old revision.

**Kept copy: exactly one previous vault state** (architecture review, condition B).
- `vault_previous` stays until the user restores it (`restorePrevious`) or discards it
  (`discardPrevious`). Both need the fresh master password and an explicit confirmation,
  checked by the service in the request that writes (no pending state, no token).
  The UI (#25 V2 §7) asks for the master password once and then shows one modal dialog per
  action (focus on Cancel); only its confirm button sends `confirmed: true`. The checkbox
  is gone. A double confirmation sends one request.
- Restoring is itself a replacement: the replaced contents become the kept copy, so nothing
  is lost.
- **Never discarded silently.** It is dropped only in two cases:
  - **The next replacement.** The preview warns about it, and that replacement needs the
    destructive confirmation.
  - **A password change.** The kept copy belongs to the old password. The options page
    explains the loss before the change and asks for a required confirmation.
    `changePassword` refuses with `previous-exists` unless `discardPrevious: true` is sent,
    and nothing changes. `rotate` removes it only after the switch to the new password is
    complete.
- The copy is never used by the damage recovery (`load`/`restoreBackup`), which only
  considers `vault_backup` and `vault_next`.

**Termination at every write boundary.** The writes, in order, are:
1. `vault_previous`;
2. `vault_backup`;
3. `vault`;
4. the read-back.

A termination at any point leaves either the old vault (directly or via the confirmed
same-generation restore) or the new vault together with the kept copy. Both open with the
destination master password.

Evidence:
- **Unit test.** `replace.test.mjs` simulates a termination at every boundary.
- **Real Firefox, browser check R-2** (architecture review, condition C):
  - A `storage.onChanged` listener in the options page freezes the shared extension
    process right after the target key is written.
  - Firefox is then killed hard and restarted with the same throwaway profile.
  - Killed after `vault_previous` and after `vault_backup`: the old entries. Killed after
    `vault`, and in the uninterrupted control: the backup's entries plus the kept copy.
  - Never a mix; the destination master password always opens it, the export password
    never.

**Session expiry.** With a short automatic lock, the session can expire while the user reads
the preview. The replacement then answers `locked`, nothing is written, the pending data and
its key are wiped, and nothing extends or revives the session. The page switches to the
locked view: "the session expired or was locked; the action was not carried out" (feedback
02).

**Trade-off of version 2.** The master password is verified at the check, at most 180 s before
the write, not at the moment of writing. Within that time a person at the unlocked computer
with that options tab open could confirm the replacement. Mitigations: the short lifetime,
the token exists only in that tab, single use, any lock ends it, and the previous vault stays
recoverable. In the same tab that person could already change entries without a password.

The old command `importExport` (restore into an empty vault only, C4) stays unchanged for
compatibility; the options page uses the new flow for both cases.

Tests:
- `test/replace.test.mjs` (22 tests): empty and populated vault; wrong, missing or both wrong
  passwords; damaged, malformed and oversized backups (2 MB); expiry at 180 s, never valid
  again (also with the clock set back), checked again right before the write; the expiry alarm only cleans up; lock, auto-lock,
  idle lock, password change and a new unlock invalidate it; leftover pending data stays
  unusable after a lock even without cleanup; wrong, missing and replayed tokens; cancel and
  a new check; concurrent modification; two replace requests at once; an event-page restart
  in between; tampered contents, bindings or expiry; the check is not an activity; storage
  failures; termination at every write boundary; restore, discard, password change only with
  consent; no password, token, secret or entry name in plain text;
- browser checks R-1, R-2 (real hard termination), R-3 (real event-page suspension, lock,
  cancel, another file, leaving the page, expiry, another tab), F2-2, F3-3, C4-4, and N4
  (native Open dialog).

### 13.4b Selective add from an encrypted backup (BR1 + BR3, #17, 1.2)

Owner decisions D-I1, D-I2 and BR3-a (docs/PLAN-1.2-1.3.md §2.4, docs/UI-PROPOSAL-1.2-LOCAL.md §3).

- **One entry point.** The options page has one section "Import and restore" with one file
  field. An encrypted `cta-export` file shows the check form (export password and master
  password); any other file goes to the import preview of §14. The page only reads the
  `format` field to choose the path; it never decrypts.
- **The check is unchanged** (`replacePreview`, §13.4a): fresh master password, bounded parsing,
  sealed copy under `replaceKey`, single-use token, 180 s, dropped by every lock or session end.
  It now also returns the import plan of the backup (`planEntries`): name, site and status per
  row, no secrets.
- **Default: add selected (`replaceAdd`).** Same token rules as `replaceApply` (single use, same
  session and key generation, not expired, the sealed copy opens, vault still at the checked
  revision, expiry checked again right before the write). The plan is computed again in the
  background from the sealed copy and the current vault; the page sends only row indexes
  (`selected`, non-negative integers) and names for unnamed rows. Append-only:
  existing accounts are never changed. Rows with the same normalized secret and the same
  parameters are `duplicate`; the same secret with a different algorithm, digits or period is
  `conflict`; neither can be selected or imported. The 1,000-entry limit of files from other
  sources does not apply to CTA's own backups (#166).
  Favorites from the backup are kept and appended at the end of the favorites block.
- **Full replacement** stays the §13.4a flow. It is reached only through the secondary link
  under the selection and only for a populated vault; its preview starts with a warning that
  every current entry is replaced and that entries only in the vault remain only in the one
  kept copy. An empty vault has no replacement path: adding every entry is the restore.
- **Plaintext imports** (§14) get the same per-row selection; `importApply` takes the optional
  `selected` list (absent = every importable row, the 1.1 behaviour).
- **Authorization:** `replaceAdd` is password level (S2 §3); a biometric session cannot reach it.

Tests: `test/br1-import.test.mjs` (statuses, partial selection with favorites, duplicates and
conflicts never importable, malformed selection, wrong passwords, concurrent write, expiry and
lock, password level, 1,000 limit, plaintext selection); `test/s3-biometric.test.mjs` R-1 and R-5;
browser checks C4-4, R-1, R-3, F2-2, F3-3 and the Chromium R-1 go through the new section.

### 13.5 Download status with the current permissions

Measured on Windows with Firefox 160.0.1 (`test/browser/native-dialogs.mjs`, evidence
N1–N4): with "Always ask where to save files", Firefox shows its native Save dialog for the
extension's Blob download; saving completes; cancelling writes nothing; a target folder
without write permission makes Firefox report the download as failed in its download
panel; the native Open dialog selects the saved file for restore.

The extension page cannot observe any of this without the `downloads` permission: an
`<a download>` click gives no completion, cancellation or failure signal. The UI therefore
never claims that a file was saved. After an export it says that the file was created and
handed to the browser for saving, and asks the user to check the browser's downloads; a cancelled
dialog means no file. Adding the optional `downloads` permission would allow a real
status; the C4 review decided against it (decision 2): the permission model stays
minimal. Native dialogs and download failures on Linux and macOS remain manual release
checks (RELEASE.md).

### 13.6 Shared secret policy (prepared for C5)

`checkSecret` in [`accounts.js`](../src/lib/accounts.js) is used by manual entry, the legacy
preview and restore:

- **Malformed, rejected** (`secret-format`): not RFC 4648 Base32 (invalid characters or an
  impossible length) or no key bytes.
- **Weak but usable, accepted with a warning** (`short-secret`): valid Base32 with fewer
  than 16 characters (80 bits). HMAC accepts any non-empty key, so codes are generated.
- Manual entry shows the warning while typing and after saving; `addAccount` and
  `updateAccount` return `warnings`; the legacy preview marks the row.

Before C4 review, manual entry rejected short secrets; it now follows the same policy as
the import (approved C5 rule). TOTP test vectors are unchanged.

### 13.7 Limitations

- Download completion, cancellation and failure are visible only in Firefox's download
  UI (§13.5).
- The plaintext of an unencrypted export exists in the extension page's memory until
  garbage collection. JavaScript cannot zero strings.
- A downloaded file is outside CTA's control: an unencrypted file stays readable on disk
  until the user deletes it (the UI says so).
- The export password has the same rules as the master password (12+ code points), no
  strength meter.

## 14. Import (C5)

Implementation: `planImport` in [`legacy.js`](../src/lib/legacy.js) and `importPreview`,
`importApply`, `importCancel` in [`service.js`](../src/lib/service.js).

- **Gate (C5 review).** The preview needs a valid session. The apply is a sensitive
  persistent change and runs, in this order:
  1. a valid session and the current master password, verified fresh through
     `authorizeSensitive` (§12.3);
  2. a preview bound to this session id;
  3. the same file hash;
  4. the preview's vault revision, equal to the verified one;
  5. `recheck()`, then the vault is re-read right before the write;
  6. the epoch check and compare-and-set inside `commitAccounts`.

  A wrong or missing password (`current-password`), an expired or locked session, another
  file or a changed vault aborts without writing.
- **File text and its lifetime (revised after operator feedback 01, proposed for review).**
  - **Old design.** The background kept the file text in event-page memory between preview
    and apply. Firefox suspends an idle event page after about 30 s, and an open options page
    does not prevent that (B6-4). A user who read the preview and typed the master password
    for longer then got a false `conflict`, and a repeated import worked.
  - **Binding in storage.session.** The binding of the preview is now stored in
    `storage.session` as `pendingImport`: session id, vault revision and SHA-256 of the
    file text. It holds **no file text and no secret**, and survives an event-page restart
    like the session itself.
  - **The page keeps a File reference.** The page keeps the chosen `File`, not its text,
    and reads it again for `importApply`. The background checks the SHA-256 of that text
    against the binding; another text is a `conflict` and writes nothing.
  - **Where the text exists.** The file text travels page → background twice, with
    `importPreview` and with `importApply`, and is never echoed back or written to
    storage. The background holds it only during these two calls; it is no longer cached
    between them.

  The binding is dropped:
  - on apply, cancel and the next preview;
  - on every failed apply except a fixable input error (wrong password, missing name, missing
    text);
  - on every session end through `wipe()`: explicit lock, expiry (gate or auto-lock alarm),
    system idle lock, password change, changed key generation, unreadable vault;
  - on a new session (`startSession`).

  A preview that ends after a lock stores nothing (epoch check before storing).

  Tests:
  - `test/import-auth.test.mjs`: every session end, through a hook that messages cannot
    reach (`hasPendingImport`); an event-page restart between preview and apply; a real
    change after a restart is still a `conflict`; a changed file is a `conflict`; the
    binding holds no text.
  - Browser check C5-5: the event page is really suspended between preview and apply.
- **Apply exactly what was shown (I1).** `importApply` carries the preview's revision and
  file hash, and the file text again. A different revision, hash, text, session or a missing
  preview answers `conflict` and writes nothing. The plan is recomputed from that text, which
  must hash to the preview's value, against the current vault. The vault is identical to the
  preview's because the revision is unchanged.
- **Validation.** Every row goes through `addAccount`, the same validation as manual entry,
  including the shared secret policy (§13.6). Empty names are `needs-name` rows that need a
  replacement name (validated like a typed name) before apply. Legacy rows use the legacy
  extension's fixed SHA-1, 6 digits, 30 s; `cta-plain` rows must carry all three
  parameters, missing ones make the row invalid (never defaulted).
- **Duplicates and names.** Same normalized secret as an existing account or an earlier row
  → `duplicate`, skipped. Same name with another secret → `name-conflict`, imported. Existing
  accounts are never changed or reordered; imports are appended in file order.
- **One write.** All rows are appended in one `commitAccounts` call (§7.6): a failure writes
  nothing, a lock during the write reports the import with `locked: true`, an unresolved
  failure reports `unknown`. At most 1,000 accounts in total (`import-too-many`); nothing
  importable answers `import-nothing`.
- **After success** the page tells the user to delete the unencrypted file.
- **Generated names.** Unnamed rows get an editable placeholder ("Ohne Namen 1", "Unnamed
  1", …) marked as a generated name in the preview; importing without editing it is allowed.
- **Text formats (F1, 1.2, #105).** A text file whose first non-blank line is an `otpauth://` or
  `otpauth-migration://` URI is parsed by `src/lib/import-formats.js` into the same rows: one URI
  per line, each `otpauth://` line through `parseOtpauth` (limits of §15.1), each Google
  Authenticator migration line through a hand-written, bounded protobuf decoder (migration URI ≤
  4096 characters, at most 100 accounts, secret ≤ 128 bytes, name and issuer ≤ 512 bytes each,
  varints ≤ 10 bytes, lengths checked, two message levels only, unknown fields skipped, malformed
  input refused as one `invalid` row). Ordinary `otpauth://` URIs keep the 2048-character limit. HOTP, unknown OTP types, MD5 and unknown
  digit counts are `invalid` rows with a reason; no parameter is guessed. Gate, binding, limits and
  the post-import notice are unchanged. Assessment: [F0-IMPORT-FORMATS-1.2.md](F0-IMPORT-FORMATS-1.2.md).
- **Scanned Google Authenticator export (1.2, #105).** A QR code that decodes to an
  `otpauth-migration://` URI, from any existing scan route (live camera, screen region, photo,
  image file, pasted link, or the Android popup's held link), opens this import preview instead of
  the single-account preview. The page keeps the decoded text as a `Blob` in place of the `File`
  reference, under the same lifetime as a scanned account (§15): it is dropped on apply, cancel,
  the next preview, a lock (`showLocked`) and with the page. Gate, binding, hash check and the
  fresh master password are unchanged. The popup's one-time held link (`scanHold`) accepts a
  migration URI up to 4096 characters, an ordinary one up to 2048.
- **Not in C5:** merging an encrypted `cta-export` into a non-empty vault (approved in
  principle, issue #17; restore stays "empty vault only", §13.4); importing the legacy
  colour settings.

## 15. Additions in 1.1 (QR import, screen capture, duplicates, platforms, language)

The vault format (§6), key handling (§4, §11) and write protocol (§7) are unchanged in 1.1.
Firefox for Android and Chromium use the same vault record and the same PBKDF2 parameters.

### 15.1 QR import

- **Offline decoding** with the vendored, hash-pinned ZXing 0.23.0 (`docs/THIRD-PARTY.md`). The
  package makes no network calls; `check-release` and the static tests enforce this.
- **Input limits before decoding** (`src/lib/qr.js`):
  - picked files at most 10 MB;
  - at most 50 megapixels;
  - at most 1600 px on the long edge per attempt.
- **Preview before any write.**
  - A decoded `otpauth://` URI is parsed and validated (`src/lib/otpauth.js`).
  - The secret is shown masked.
  - Only "Add account" writes, through the same `addAccount` validation as manual entry.
- **Nothing persisted or logged.** Decoded text, images and secrets are not persisted, logged or
  sent. The page clears its inputs after adding or cancelling. Android checks `Q-storage`,
  `Q-nolog` and `Q-confirm` cover this.
- **Camera:**
  - The live camera (`getUserMedia`) is used only after the user starts it, and only where the
    browser allows it in an extension page.
  - On Firefox for Android, CTA offers the system camera through a file input. Firefox shows its
    own Camera/Files chooser there.
  - No camera permission is declared in the manifest.

### 15.2 Screen-region capture and recapture

- **Capture** uses `tabs.captureVisibleTab` under the existing `activeTab` grant. That grant
  exists only after the user opens CTA from the browser UI on that tab. No `<all_urls>`, no
  `tabs` and no scripting permission is used.
- **The capture stays in the page's memory.** The selected region is decoded and then
  discarded.
- **Recapture (Android):** CTA records the source tab as a **tab id plus the SHA-256 fingerprint
  of its address** in `storage.session` (`src/lib/scan-source.js`). Before switching tabs, before
  the capture and after it, the current address must still match the fingerprint.
  - A navigated or closed source tab is refused with an explanation.
  - CTA never captures an unrelated tab.
  - Device check G-6j A/B passed on 1.0.0.5.
- **Plain addresses are never stored.** The record holds no page content and is memory-only
  (§4 rule 5).

### 15.3 Duplicate accounts

- The identity of an account is its **effective TOTP configuration**: normalized secret,
  algorithm, digits and period. It is never the name.
- `addAccount` refuses a duplicate with `InputError("duplicate")` **for every creation path**:
  manual entry, QR, pasted link and import. The check sits at the persistence boundary.
- `findAccount` answers only the stored name, never the secret.

### 15.4 Platforms

- **Chromium (Chrome, Edge):** the session key lives in the service worker
  (`docs/PLATFORMS.md`). Same vault, same commands.
- **Firefox for Android:**
  - The same code and vault.
  - The browser-side PBKDF2 result cache and the unlock timing are described in §11.5 and §11.7.
  - The Android package declares `gecko_android` and no extra permission.

### 15.5 Language setting (R1.9)

- `settings.language` is a plaintext UI preference in `storage.local`: `auto` or one of the 8
  bundled locales. It is validated by `validateSettings`, and anything else becomes `auto`.
- A manual choice loads the locale's `messages.json` **from the package** as a JSON module with
  a literal path per locale. There is no network access, no dynamic code and no HTML injection;
  messages are set as text.
- The setting never touches the vault, keys or accounts.
- The extension name in browser menus always follows the browser language. This is a WebExtension
  limit.

## 16. Biometric code view (1.2)

Design and decisions: `docs/S2-ARCHITECTURE-1.2.md` (approved 2026-12-10). Implementation:
`src/lib/codeview.js`, `src/lib/service.js`, `src/lib/biometric.js`, `src/unlock/`. Tests:
`test/s3-biometric.test.mjs` (R-1 to R-10 and the upgrade gate).

- **Read-only by construction.**
  - A biometric session holds only K_cv, which is non-extractable and decrypt-only. It has no
    vault key and no signing key.
  - Every administrative command is refused (`password-required`). The default for any new
    command is the password level.
- **Trust anchor.** The SHA-256 of the code-view signing key is bound into the AAD of every
  wrapped key and stored in the password-protected vault. A swapped key, signature, store or wrap
  fails closed: biometrics become unavailable and the password path is unaffected.
- **Security settings** (auto-lock, idle lock) are authoritative inside the vault once written.
  The plain copy in `storage.local` is display-only and cannot weaken them. A vault without
  them (1.1 rewrote it after a downgrade) gives exactly the 1.1 behaviour, with biometrics off.
- **Synced passkeys (D-B5).** If the passkey provider syncs the passkey (Google, Samsung, Apple),
  anyone who passes user verification on another device holding it, **and** has a copy of this
  browser profile's code-view records, can read codes, though not administer. Without the profile
  copy the passkey alone yields nothing. The enrolment text states this.
- **Enrolment order.** The settings page checks the master password (`bioCheck`, no state
  change) before it asks the provider to create a passkey, so a mistyped password creates
  none. A passkey can still be left unused at the provider when enrolment fails *after* the
  passkey exists (the session locks during the dialog, a storage write fails). CTA then stores
  nothing and the vault keeps no anchor; the next enrolment creates and anchors a new passkey.
  An extension cannot delete passkeys at the provider; the user removes unused ones in the
  provider's passkey manager.
- **Host permission (UX-S3-01).** Firefox lets an extension use an RP ID only while it holds a
  host permission for it (`ExtensionCanClaimRpId`, a local check; confirmed on the device by
  S0-3/R-4). CTA never uses the permission for requests: `src/` contains no network call and no
  content script. The enrolment form explains the prompt before it appears. A failed or
  cancelled attempt removes the permission only if that attempt granted it
  (`enrolBiometric`). Whether a passkey provider contacts the RP domain is not verified.
- **Automatic prompt on Android (UX-S3-02).** On a fresh, visible open, the unlock page starts
  `credentials.get()` without a click. Firefox requires a focused document for this, not user
  activation, and every unlock still needs the user's verification. A reload, a restored tab,
  locking in place (`#manual`) or a cancel never starts it again. Only the popup's opening call
  (`showLocked(..., { onOpen: true })`) may start it. A defect found with 1.1.0.7 let the lock
  icon start it after an unlocked open. It never skipped user verification, but it broke
  the rule, so it is fixed and covered by a regression test.
- **Two prompts at enrolment on Android.** Samsung Pass returns no PRF result from `create()`
  (S0, `prfOnCreate=false`), so `createPasskey` asks once more with `get()`. Providers that
  return PRF on creation need one prompt.
- **Settings in a biometric session (D-10a).** The settings page disables the lock settings
  (auto-lock, idle lock and its minutes), with a note, whenever no password session is open. The
  background still refuses `setSecuritySettings` below level "password". Sorting, language and
  appearance are display preferences in `storage.local`, never in the vault, and stay usable.
  Manual ordering changes the vault (`moveAccount`) and needs the password.
- **Stale code view.** The biometric view shows the copy made at the last password-session
  change. It cannot know whether the vault changed since, so it always shows "as of <time>" and
  never writes.
- **Rollback limit.** Restoring *all* storage records together to an older, genuinely signed state
  shows older codes and settings in a biometric session. This is not detected, just as a vault
  rollback is out of scope since 1.1 (§7). Restored values are ones the user had set themselves.
- **PRF output.** The 32 bytes pass once from the unlock or settings page to the background over
  extension messaging and are overwritten after use. JavaScript cannot guarantee that no other
  copy exists in memory (residual risk). They are never stored (R-9).
- **Permission.** The optional host permission `https://compact-totp-auth.github.io/*` exists
  only because Firefox accepts a WebAuthn RP ID from an extension page only when a host permission
  covers it. It is requested on the user's enrolment click and never silently. Revoking it ends a
  biometric session; password unlock is unaffected. CTA makes no network request to that domain.
- **Platforms (G-S3-6).** The option is offered only where real-device validation passed:
  currently Firefox for Android. Desktop Firefox waits for the S1 matrix. The Chromium package
  carries no host permission until decision D-B9.

## 17. Backup reminder (1.2; R4.4, #106; owner decisions D-K1, D-K2, D-P1)

- **State:** `storage.local` `backupInfo = { exportedAt, revision }`: the time (ms since the
  epoch) and the vault revision of the last **verified encrypted** export **whose save the user
  confirmed**. No secret, no entry name, no count, no file name, no password-derived value.
- **A started download is no proof** (owner correction 2026-12-10). `exportVault` writes
  nothing; after the self-check (§13.2 step 3) and the final `recheck()` it returns, only for
  `kind: "encrypted"`, the mark `backup = { exportedAt, revision }` of that export next to the
  file. Plain and legacy exports, rejected inputs, a wrong master password, a failed self-check
  and a lock during the export return no mark.
- **Confirmation:** after handing the file to the browser the options page shows one line in
  the same section, "Did you save the backup file in a safe place?" with a single "Yes, saved"
  button (wording approved by the owner 2026-12-12); the feedback is "Backup recorded". Only that
  click writes the mark (`recordBackup`, [`backup-reminder.js`](../src/lib/backup-reminder.js)).
  The line belongs to exactly one export: the next export attempt (any kind, also a failed one)
  and a lock drop it, so it can never acknowledge another file.
  Ignoring it, reloading or closing the page records nothing and leaves the reminder as it was.
  The mark keeps the revision of the exported state, so a late confirmation after a vault change
  never covers the newer state, and an older mark never replaces a newer record. The page writes
  the record directly: it is non-sensitive metadata (D-K1), the page can only obtain a mark from
  a password-authorized export, and the authorization model of `exportVault` is unchanged.
- **Why no automatic detection (D-P1: no new permission, no network):** the `<a download>`
  Blob URL download (§13.5) has no completion or cancel event. `browser.downloads` would report
  completion but needs the `downloads` permission, which is not declared and is not added.
  `showSaveFilePicker` (File System Access API) would report a written file through
  `writable.close()`, but it does not exist in Firefox (the supported platform), needs a
  transient user activation that has expired after the PBKDF2 export work in the Chromium
  builds, and choosing the file before the export would leave an empty file when the export
  fails. One confirmation path for all browsers is used instead.
- **Reader:** the options page reads `backupInfo` directly and compares it with the vault
  revision it already has from `listAccounts`. No new command and no new message type.
- **Due rule** (`backupReminderDue`, [`backup-reminder.js`](../src/lib/backup-reminder.js)):
  setting on, at least one entry, and either no valid `backupInfo` or (a different revision
  AND at least 30 days old). Every commit increments the revision, including a password change,
  a restore and a replacement, so these count as changes.
- **Unauthenticated on purpose (D-K1):** anyone who can write `storage.local` can also delete
  the vault, so authenticating the record would add nothing. Changing or deleting it can only
  **hide** the reminder (for example a future time or the current revision) or **show** it
  (malformed or missing). It is never used for any vault, key or session decision. Unit tests:
  `test/backup-reminder.test.mjs`.
- **Presentation (D-K2):** one advisory line in the existing "Export and backup" section of the
  options page and one checkbox there (`settings.backupReminder`, default on). Nothing in the
  popup, no system notification, no badge.
- **Permissions (D-P1):** none added; no network access.

## 18. Shared vault (#24, since 1.3.0, Firefox only)

Published with 1.3.0. Model: one encrypted file, a local copy on every device, merged entry by
entry as in KeePass 2. **Two independent passwords** (owner decision of 2026-12-27, #24): the *local CTA
password* opens the copy of one installation, the *shared vault password* opens the file. Code: `src/lib/merge.js` (rules), `order.js` (order), `shared-file.js` (format), `webdav.js`
(transport), `sync.js` (flows); tests: `test/merge.test.mjs`, `test/sync.test.mjs`,
`test/browser/shared-vault.mjs`.

- **Protection of the file:** AES-256-GCM with the key derived from the shared vault password
  (PBKDF2-SHA-256, 600,000 iterations), authenticated format and KDF header. **Whoever obtains the file,
  the server operator included, can guess passwords offline.** Older versions on the server stay
  readable with the password they were written with.
- **Server access** (address, user name, app password) is stored only inside the encrypted vault. It is
  never part of an export, a status record or a message to a page.
- **Levels:** every sync command needs a password session. A biometric session shows entries already
  committed on the device; it holds no key to apply or upload anything. A sync never extends a session.
- **When a sync runs:** after unlocking and after every change; when the popup or Settings is opened, comes
  back to the front or the device is online again, and every 15 seconds while one of them is visible;
  otherwise by alarm every 15 minutes, and one minute after a run that did not finish. Always only with a
  password session. After a refused login or a question to the user, only "Sync now" tries again. While the
  browser is suspended (Firefox for Android in the background) nothing runs; it catches up on returning.
- **Conflicts:** the losing version waits inside the shared file, so every device can decide. The popup
  shows how many are open; the count is part of the encrypted code view. Pages receive names and addresses
  of the versions, never a secret, only the fact that it differs. Which edits were made on this device
  (for the wording "from this device") is noted in the local encrypted vault only.
- **Order:** the manual order is part of the shared file (`src/lib/order.js`). Every entry carries its own
  position, so moves of different entries on two devices both apply; for the same entry one move wins
  without a question. New entries go to the end. A device that connects takes the shared order; its own
  entries follow. Positions say nothing beyond the order and are only stored encrypted. Files without
  them stay readable; the first sync adds them.
- **Network:** one `fetch()` in `background.js`, used by `webdav.js` for the configured file and a
  short-lived test file beside it. HTTPS only, no cookies, no redirects, 20 s timeout, bounded size. The
  host permission is requested for the one host when the user sets it up, and removed on disconnecting.
  A setup that fails or is cancelled (button, leaving the page, locking) gives back what was granted for
  it; permissions held before and those of an existing connection stay. If the browser is ended during a
  setup, they remain until the user removes them in the add-on settings.
- **No silent overwrite:** every upload carries `If-Match` or `If-None-Match: *`. Setup proves on the
  server that both are honored and refuses it otherwise. A missing, damaged, newer or re-keyed file is
  reported and never replaced.
  Nextcloud 35.0.4 keeps the version tag of a file that is written twice within one second, whatever the
  content. CTA therefore uploads only over a version that is at least two seconds old by the server's own
  clock, and otherwise waits and reads again; every later write then has another tag.
- **Rollback:** an older file changes nothing that the device already knows; the device writes the newer
  state back. A device connecting for the first time cannot detect an older file.
- **Deletions** are markers with a SHA-256 hash of the TOTP configuration, inside the encrypted file. A
  sync that would delete more than half of the entries, and at least five, asks first.
- **What is stored where:** neither password is stored. The local vault holds, encrypted, the server access and
  the key derived from the shared password (`payload.sync.shared`: KDF header and key). It is imported
  non-extractable for each use, and is never part of an export, a status record or a message to a page.
  Consequence: whoever opens a local copy can also read and write the shared file as far as the server allows it. So **the
  weakest local password also protects the shared vault** once an attacker has that device's profile.
- **Creating and connecting:** creating asks for a new shared password with confirmation, connecting for the
  existing one; both need the local password as authorization. Connecting is one ordinary vault write after a
  preview bound to session, vault revision and a 180-second token; the preview's access data and key are sealed with the
  session key. The local password, its key and the session stay as they are.
- **Changing the local password** (section 7) concerns this installation only. The connection moves along
  inside the vault; nothing is sent.
- **Changing the shared password** (`rekey` in `sync.js`) is authorized by the current shared password, inside an open
  password session. CTA reads the file and compares the entry with the key it holds for exactly that file, so after an
  unconfirmed change the password the file really has counts. A wrong entry changes nothing, neither the file nor the local
  vault with its waiting edits, and does not lock. Then CTA stores the new key as pending, syncs, and uploads
  the same state under a new salt and key with `If-Match`. Success is reported only after the new
  file was read back from the server and opened. If that is not possible, CTA says that the outcome is uncertain; the
  next sync finds the file under the old or the pending key and settles it without another entry. After a certain refusal
  (login, permission, storage full, another device faster) the pending key is dropped. Local
  passwords and local access are not touched at any point.
- **On the other devices** (`adopt`): a file under an unknown salt is `sync-password-changed`. The device uploads
  nothing, keeps its entries, its server access and offline changes, and asks for the new shared password in the Vault
  tab. A wrong entry changes nothing and does not lock. The right one only replaces the stored key; the normal sync then merges.
  Two changes at once: the second device is asked for the password of the first. The salts of up to 20 former
  passwords are kept in the encrypted vault: a file under one of them is an old copy, contributes nothing and is replaced.
- **Migration:** a vault without a connection (every published version up to 1.2.2) is not touched. The signed test
  builds 1.2.2.13 to 1.2.2.90 used one password for both; `upgrade` derives the shared key from the password
  entered at the first unlock and stores it. The password that opened the device goes on opening it, and pending edits stay. If that
  write fails, the vault is unchanged and the next unlock tries again. The file format is unchanged.
- **A notice that stays:** `sync_status` holds times, an error code and whether only the user can solve it
  (`action`). The popup shows that until a sync succeeds. It is not secret and names no server.
- **Consent and withdrawn access (#193):** CTA asks for a server only from its own dialog, which names the server
  and what is sent (`consent` in `options/sync.js`, the only `permissions.request()` for a server). Nothing is sent
  before the user agrees. The browser's own prompt, and in Firefox its data consent, follow; Chromium may give
  a permission back without a prompt, so CTA does not rely on one. Access is checked before every
  request. If it is missing, or the check itself fails, nothing is sent and automatic sync pauses. "Sync now" never asks
  for access; "Allow server access again" shows the dialog. Access given back in the browser's own settings also counts, if it includes this server.
  CTA remembers a withdrawal (`sync_withdrawn`), because Chrome and Edge 159 bring access that was withdrawn in their
  settings back at the next start: until the user agrees again or gives access to this server back in the browser, sync stays paused.
  Access to another server does not end the pause. What the browser reports as given is kept in `storage.session` (`sync_regranted`, memory only)
  and compared with the server's address at the next check, because that address is in the vault, which may be locked.
  What a setup is granted is noted in `storage.local` (`sync_setup`: the host and the data type, no login) until it is
  connected or given back. If the browser ends in between, the next password unlock gives it back.
- **Limits:** there is no device list and no revocation (#192; revoke the app password on the server).
  A new shared password does not lock out someone who holds the old password and an older version of the file,
  nor a device that still has the app password from writing to the server. If a local password is forgotten, that
  device has to be reset and connected again. If the shared password is forgotten, connected devices
  go on, but it cannot be changed and no device can join. Recovery never starts with the server file: it stays
  untouched while the local copies and waiting edits are checked and a verified encrypted backup is made; then a replacement
  shared vault is created in a separate folder ([USER-GUIDE.md](USER-GUIDE.md), section 5). Disconnecting drops the key and the versions
  waiting for a decision, so conflicts are decided and backups made first.
