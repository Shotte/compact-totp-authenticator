# 1.1-B3 – Android unlock timing investigation

Question (owner, 2026-11-30): why does a successful unlock take 8–44 ms on the Android emulator
while a direct PBKDF2-SHA-256 with 600,000 iterations takes about 0.9–1.6 s? Does the unlock run
the real derivation?

Run: GitHub Actions 46520395892 (Android 14 emulator, Firefox for Android 160.0.1), gate PASS.

## Method (non-secret instrumentation, test only)

- **K-derive:**
  - The background's `crypto.subtle.deriveKey` and `deriveBits` are wrapped through Firefox's
    remote debugging protocol (test harness only; the shipped code is unchanged).
  - Each PBKDF2 call is logged with function, hash, iteration count and salt length only. The
    password, salt and keys are never logged.
- **Fresh vault:**
  - A vault is sealed in Node with its own random salt and its own password, so this password
    and salt pair has never been derived in the browser process.
  - It is stored in place of the run's vault, unlocked twice, and then the run's vault is put
    back.
- **K-cache:** in an extension page, the same PBKDF2 runs twice with non-secret inputs, then once
  with another salt.
- **K-store:** after a lock, the extension's storage is inspected: `storage.session`,
  `storage.local`, IndexedDB, `localStorage` and Cache API.

## Results

| Case | PBKDF2 calls seen in the background | Time |
|---|---|---|
| Right password (derived before in this process) | 1 × `deriveKey`, SHA-256, 600,000 iterations, 16-byte salt | 20 ms |
| Wrong password (the same wrong password was tried earlier in the run) | 1 × the same | 6 ms |
| Fresh vault, first unlock (pair never derived before) | 1 × the same | **626 ms** |
| Fresh vault, second unlock | 1 × the same | 10 ms |
| Direct PBKDF2 in a page: first, same inputs again, other salt | – | 1034 ms, **0 ms**, 741 ms |

**After a lock (K-store, PASS):**
- `storage.session` is empty, and there is no session key.
- `storage.local` holds only `vault` and `vault_backup`, both as ciphertext, with no plaintext
  account names.
- IndexedDB, `localStorage` and the Cache API are empty.

## Findings

1. **Every unlock attempt runs the real derivation**, right or wrong password: exactly one
   PBKDF2-SHA-256 with the vault's 600,000 iterations and a 16-byte salt.
   - This matches the existing unit test `test/auth-invariant.test.mjs`, which counts one PBKDF2
     derivation per attempt in Node.
2. **The short times are a result cache in Firefox's crypto layer**, not a skipped derivation.
   - A repeated derivation with identical inputs (password, salt, iterations) returns in
     0–20 ms.
   - Any new input pays the full cost: the first unlock of the fresh vault took 626 ms, a new salt
     in the page 741 ms.
   - The cache holds more than the last result: a wrong password tried earlier in the same
     process was also fast.
   - The behaviour matches the PBKDF2 result cache in NSS, Firefox's crypto library. This is
     inferred from the measurements; the NSS source was not checked.
3. **Nothing decrypted or key-like is stored persistently** by CTA (K-store). The cache is
   in-process memory of the browser and ends with the process.

## Assessment

| Aspect | Effect |
|---|---|
| Guessing passwords through the UI or messages | Not accelerated: each new guess pays the full PBKDF2 cost. Only a repeated identical guess is fast, and it gives no new information |
| Offline attack on the stored vault | Unchanged (600,000 iterations, the vault holds only ciphertext) |
| CTA's lock rule ("lock wipes the session key") | Fulfilled for CTA's own state (K-store). **But after a lock, the browser process may still hold the derived key material of recently used passwords in its crypto cache until the process ends.** An attacker who can read the memory of the running browser could recover it. Such an attacker could usually also capture the password while it is typed |
| Desktop Firefox | Probably the same, because the crypto library is shared. Not measured here |

**Not verified on the emulator:**
- A real Firefox restart: a temporarily installed extension disappears on restart.
- The fresh vault is the equivalent test for the cache: a pair of inputs never derived in the
  process.
- The real restart is part of the device checklist (`docs/acceptance/ANDROID-GERAETETEST.md`,
  G-15 to G-18) with the signed test build.

## Options (owner decision, nothing changed)

1. **Accept and document** it as a browser platform property in SECURITY.md and the threat model.
   It concerns process memory only and does not weaken guessing or offline resistance.
2. **Re-salt on every unlock:** after a successful unlock, re-encrypt the vault under a new salt.
   The next unlock then always derives anew. The old cache entry stays in memory until the process
   ends, so the gain is small. It costs one more full derivation per unlock and an extra write.
   Not recommended without further analysis.
3. **Measure desktop Firefox** with the same probe before deciding, to confirm the same NSS
   behaviour there.
