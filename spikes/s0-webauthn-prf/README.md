# S0 – WebAuthn PRF feasibility spike (disposable, test only)

Owner authorization of 2026-12-03 for the isolated feasibility phase S0 of biometric access
(`docs/PROPOSAL-BIOMETRIC-UNLOCK.md`). **Not part of CTA.**

**Isolation:**
- Own test add-on ID `{c8e7268e-0c5a-447e-ba45-66d2b2d290f0}` (signed 0.0.1, RP ID of the first S0 run).
- RP-ID migration test (2026-12-03): `--test-id {171f5d65-cd47-42c5-a947-336715b2470e}` with
  `--rp-id compact-totp-auth.github.io`, so it never collides with the signed 0.0.1
  (`docs/acceptance/S0-RPID-MIGRATION.md`).
- Own `storage.local` key `s0`.
- Synthetic payload only. No access to CTA vaults, accounts or TOTP secrets.
- `spikes/` is excluded from every CTA package (`scripts/check-package.mjs`,
  `scripts/check-release.mjs`).

**The only host permission** is `https://<RP ID>/*` for the owner-controlled test domain. It is
given at build time and never committed. Firefox accepts WebAuthn from extension pages only for
an RP ID covered by `host_permissions` (bug 1956484).

**What it tests**, in a tab-opened extension page (`spike.html`):

| Step | Test |
|---|---|
| Environment | `isUserVerifyingPlatformAuthenticatorAvailable`, `getClientCapabilities`, host permission |
| Scope | `create()` without an RP ID and with an uncovered RP ID; both must give SecurityError |
| Enrol | A resident platform credential with `userVerification: "required"` and PRF; a random salt |
| Unlock | `get()` with PRF → HKDF-SHA-256 → AES-256-GCM key → opens a sealed synthetic payload; short SHA-256 fingerprint of the PRF output to compare runs |
| Other salt | Must give another fingerprint and must not open the payload |
| Report | Non-secret JSON (no salt, no PRF output, no credential id) |

**Build:** `node spikes/s0-webauthn-prf/build.mjs --rp-id <host>` writes
`dist/spikes/s0-webauthn-prf/`. Device procedure (German):
`docs/acceptance/S0-BIOMETRIE-SPIKE.md`.

**Local check** (desktop Firefox 161, temporary install, no prompt), 2026-12-03:
- the environment reports `extension:prf: true` and a platform authenticator;
- both scope tests give `SecurityError`.

## S1 extension (2026-12-10)

The same spike now also covers phase S1, the desktop and Chromium PRF matrix:
- `--target chromium` builds a Chrome/Edge manifest;
- `--optional-host` requests the RP domain at run time;
- step 2b revokes the permission;
- steps 4b/5b enrol with the extension's own origin (Chromium only).

Evidence: `docs/evidence/s1-prf/S1-SMOKE.md`. Owner procedure (German):
`docs/acceptance/S1-BIOMETRIE-MATRIX.md`.
