# S1 PRF matrix: automated smoke evidence (2026-12-10)

Phase S1 of `PLAN-1.2-1.3.md` §2.2, a desktop and Chromium compatibility spike for decision D-B8.
- It reuses the disposable S0 spike (`spikes/s0-webauthn-prf/`), extended with:
  - `--target chromium`;
  - `--optional-host`, where the RP domain becomes an optional host permission requested at run
    time;
  - a revocation step (2b);
  - Chrome/Edge enrolment with the extension's own origin as RP (4b/5b).
- **It is not part of CTA**: test add-on ID, own storage key, synthetic payload, and `spikes/` is
  excluded from every package.

## Builds (all four variants, RP ID `compact-totp-auth.github.io`)

```
node spikes/s0-webauthn-prf/build.mjs --rp-id compact-totp-auth.github.io                                  # S0 default (unchanged manifest text)
node spikes/s0-webauthn-prf/build.mjs --rp-id compact-totp-auth.github.io --test-id {171f5d65-cd47-42c5-a947-336715b2470e} --optional-host
node spikes/s0-webauthn-prf/build.mjs --rp-id compact-totp-auth.github.io --target chromium
node spikes/s0-webauthn-prf/build.mjs --rp-id compact-totp-auth.github.io --target chromium --optional-host
```

- `node --test spikes/s0-webauthn-prf/s0-core.test.mjs`: 5/5 pass.
- The S0 default build keeps the template manifest text. The recorded S0 file fingerprints belong
  to the S0 source commit `027df07`, because S1 adds `compat.js`.

## Automated smoke: no biometric prompt, steps 1, 2b and 3 only

| Browser | Build | Environment (step 1) | Scope (step 3) | Revocation (step 2b) |
|---|---|---|---|---|
| Chrome 158, Windows 11 | chromium, optional | `uvpaa: true`, `extension:prf: true`, `hmacCreateSecret: true`, host permission `false` (optional, not granted) | `create()` with uncovered RP `example.com`: **SecurityError** (the "no rp.id" case is skipped on Chromium: there the extension origin is a valid RP) | `removed: true`, `stillGranted: false` |
| Firefox 162 desktop, Windows 11 | firefox, optional | `uvpaa: true`, `extension:prf: true`, host permission `false`, optional `true` | no rp.id and uncovered RP: both **SecurityError** "The operation is insecure." | `removed: true`, `stillGranted: false` |
| Edge, Windows 11 | chromium, optional | **not run.** `Extensions.loadUnpacked` timed out in pipe mode; blank page in port mode (known runner issue #75) | not run | not run |

## What this does and does not establish

**Established:**
- Both builds load.
- Both browsers report a platform authenticator and the PRF capability.
- The optional host permission starts ungranted and can be revoked programmatically.
- WebAuthn outside the covered RP stays refused.

**Not established (needs the owner's biometrics; procedure `docs/acceptance/S1-BIOMETRIE-MATRIX.md`):**
- Whether Windows Hello actually returns a PRF result: `extension:prf: true` only says the
  browser supports the extension.
- Stable PRF output across unlocks and restarts.
- Behaviour after revoking the permission mid-session.
- Chrome/Edge with the github.io RP versus the extension origin (D-B9).
- Security keys.
- macOS.
