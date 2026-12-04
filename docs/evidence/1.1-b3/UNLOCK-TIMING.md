# 1.1-B3 – Android unlock timing investigation

**Status: closed (owner decision 2026-12-01).** The behaviour is documented in SECURITY.md §11.5 and
§11.7. There are no changes to crypto, salt handling or the vault format. The investigation
reopens only on new evidence.

**Note:** SECURITY.md §11.7 already analysed the same cache for desktop Firefox in the 1.0 review
(C2-9, C2-10, `test/auth-invariant.test.mjs`, NSS `PBECache` source references). This
investigation repeats it for Firefox for Android and Firefox ESR and agrees with it.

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

## Desktop cross-check (run 46524359985, Firefox ESR 153.8.0, Linux)

Same instrumentation over RDP (`test/browser/kdf-cache-desktop.mjs`). CTA is installed
permanently (unsigned, throwaway ESR profile only) so that a real browser restart can be measured.

| Case | PBKDF2 calls | Time |
|---|---|---|
| Right password (derived at setup) | 1 × 600,000 | 6 ms |
| Same wrong password, attempt 1 / 2 / 3 | 1 × 600,000 each | 106 / 4 / 4 ms |
| Three different wrong passwords | 1 × 600,000 each | 104 / 102 / 103 ms |
| **After a real browser restart:** first unlock / second unlock | 1 × 600,000 each | **105** / 4 ms |
| After the restart: the wrong password tried before the restart | 1 × 600,000 | 101 ms (refused) |
| Page probe: salt A, then n = 1, 2, 4, 8, 16, 32 other salts, then salt A again | – | "again" stays at 0–1 ms for every n |
| Page probe: salt A, wait 60 s, salt A again | – | 96 ms, then 0 ms |
| Page probe after the restart: a salt derived before the restart | – | 101 ms, then 0 ms |

Desktop CI derives about 10 times faster than the emulator; the ratios are the same.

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

### Confirmed by measurement (Android emulator and desktop ESR)
- Every attempt runs exactly one PBKDF2-SHA-256 with 600,000 iterations and a 16-byte salt.
- A repeated derivation with identical inputs returns in 0–20 ms. New inputs always cost the
  full time.
- Desktop: **after a real browser restart nothing is served from the cache** (invalidation observed; no claim about memory being overwritten). The first unlock after a restart pays the
  full cost, and so does any input derived before the restart.
- Desktop: no entry was lost after 32 other derivations or after 60 s. The capacity is therefore
  above 32, and no time limit shows within 60 s.
- Repeated identical wrong passwords: only the first costs the full time; each new wrong
  password costs it again.
- Nothing decrypted or key-like is stored by CTA after a lock.

### Inferred, not verified
- The cache is the PBKDF2 result cache of NSS (`PBECache` in `lib/softoken/lowpbe.c`). This is
  strong evidence from the source references in SECURITY.md §11.7, not executed or verified here.
- Its exact capacity and eviction rule are unknown beyond the measurements above.
- A real restart on Android is not measured. It is expected to behave like desktop (shared
  crypto library) and is part of the device checklist (G-15 to G-18).

### Repeated wrong passwords
- **Guessing gains nothing:** every new candidate pays the full PBKDF2 cost. A repeated
  identical candidate is fast, but it returns the same refusal.
- **Timing side channel:**
  - In principle, a short unlock time tells whether a candidate was derived before in this
    process. That applies to the correct password or to an earlier wrong attempt.
  - Only code that can send messages to CTA can measure this. That is CTA's own pages; there are
    no content scripts and no externally connectable pages.
  - For the correct password the unlock succeeds anyway. The channel therefore reveals nothing
    an attacker with that access would not learn directly.
- **Rate limiting:** CTA has none. Each attempt costs one full derivation (100 ms to 1.6 s
  depending on the device). That is the intended brake against guessing and is unchanged.

## Assessment

| Aspect | Effect |
|---|---|
| Guessing passwords through the UI or messages | Not accelerated: each new guess pays the full PBKDF2 cost. Only a repeated identical guess is fast, and it gives no new information |
| Offline attack on the stored vault | Unchanged (600,000 iterations, the vault holds only ciphertext) |
| CTA's lock rule ("lock wipes the session key") | Fulfilled for CTA's own state (K-store). **But after a lock, the browser process may still hold the derived key material of recently used passwords in its crypto cache until the process ends.** An attacker who can read the memory of the running browser could recover it. Such an attacker could usually also capture the password while it is typed |
| Desktop Firefox | Measured: the same behaviour (ESR 153.8.0). After a real restart nothing is served from the cache (invalidation observed); whether the old process memory was overwritten is not known and not claimed |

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
3. ~~Measure desktop Firefox first~~: done (run 46524359985). Same behaviour; after a restart nothing is served from
   the cache.
