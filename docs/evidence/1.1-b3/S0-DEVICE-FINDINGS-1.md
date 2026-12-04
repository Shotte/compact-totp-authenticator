# S0 on the physical device: unlock fails with "no passkeys" (2026-12-03)

Device: Samsung Galaxy S24 Ultra, Android 17, Firefox Beta 162, Samsung Pass as the passkey
provider. Signed S0 test extension 0.0.1 (`027df07`), RP ID `cta.shotte.de`. Owner report.

## 1. Device results

| Step | Result |
|---|---|
| S0-1 environment | PASS: `PublicKeyCredential`, UVPAA true, PRF capability true, host permission true |
| S0-2 host permission | PASS |
| S0-3 scope tests | PASS: `SecurityError` without an RP ID and with an RP ID outside `host_permissions` |
| S0-4 enrol | PASS: Samsung Pass fingerprint; `ok=true`, `prfEnabled=true`, `prfOnCreate=false`, UV, UP, BE and BS set; origin `moz-extension://…`, RP ID `cta.shotte.de` |
| S0-5 unlock | **FAIL:** Samsung Pass shows "Keine Passkeys verfügbar. Für cta.shotte.de gibt es auf diesem Gerät keine Passkeys." The owner cancelled; the extension got `NotAllowedError`. No PRF output |

`NotAllowedError` is how WebAuthn reports a cancelled or refused prompt. It is the result of the
cancel, not the cause.

## 2. Code review of the spike (`extension/spike.js`)

| Check | Finding |
|---|---|
| `create()` | `rp.id = RP_ID`, `residentKey: "required"`, `userVerification: "required"`, `authenticatorAttachment: "platform"`, ES256 and RS256, PRF `eval` |
| `get()` | `rpId = RP_ID`, `allowCredentials: [{ type: "public-key", id }]` with no `transports`, `userVerification: "required"`, PRF `eval` |
| RP ID consistency | Both calls use the same build-time constant `RP_ID`. Samsung Pass's message names `cta.shotte.de`, so the correct RP ID reached the provider |
| Credential ID | `b64u.encode(cred.rawId)` is stored in `storage.local` and decoded for `get()`. Round trip checked for lengths 1 to 300, 20 random IDs each: **0 failures**. The unlock reached `get()`, so the stored ID existed (otherwise the page says "Erst Schritt 4") |
| `transports` | Omitted. This is allowed: the client then must not restrict the transport |

**No defect found in the extension.** One extension-side cause is not excluded yet: whether
the provider identifies the credential by the same bytes Firefox returned as `rawId`. The
current report cannot show this, because it never records the ID, not even as a fingerprint.

## 3. What the provider's message tells us

- The request **did reach Samsung Pass** through Android's Credential Manager, with the right RP ID.
- Samsung Pass found **no matching credential** for this request. Its wording does not separate
  these cases:
  1. no passkey for the RP ID;
  2. a passkey exists, but none of the IDs in `allowCredentials` matches it;
  3. a passkey exists, but the provider refuses it to this caller or origin.
- BE and BS were set at registration, so the passkey is synchronized with the Samsung account.
  That does **not** make it unavailable on the registering device. The message "auf diesem Gerät"
  is about the provider's lookup result, not about where the key is stored.

## 4. Firefox for Android background (public bug reports)

- **Bug 1862132** (fixed in 128): on Android 14+, Firefox creates resident-key credentials
  through Credential Manager. For `get()` it first tries Credential Manager without UI, then
  Google's FIDO2 library.
- **Bug 2093295** (fixed in 163, uplifted to Beta 162): a Play Services FIDO call never
  settled. The fix adds a timeout that falls back to Credential Manager. The comments describe
  the order differently from 1862132.
- **Bug 1893366** (open, since 127): a passkey created in Firefox for Android is not listed
  ("No passkeys available"). Mozilla: "it's true that we do not have full Passkey support on
  Android".
- **Bug 1862132 comment 4:** "Google's FIDO library that we use doesn't seem to support 3rd party
  credential manager."
- **No public report** covers a `moz-extension://` origin with an RP ID granted through host
  permissions on Android.

Reading these together: `create()` and `get()` may take **different paths**. `create()` with a
required resident key goes to Credential Manager, and so to Samsung Pass. `get()` with
`allowCredentials` may be routed differently, or passed to the provider in a different form.

## 5. Root-cause assessment

| Hypothesis | Evidence for | Evidence against | Status |
|---|---|---|---|
| H1 Extension defect (RP ID, ID encoding, persistence) | none | Same RP ID constant, verified round trip, stored ID present, provider names the right RP ID | **Unlikely**; one gap (§2) |
| H2 `allowCredentials` mismatch between Firefox and Samsung Pass (the ID Firefox reports or passes differs from the provider's) | Message 2 above fits; bugs 1893366 and 1862132 c4 | none yet | **Open** |
| H3 Samsung Pass refuses the credential to the `moz-extension://` caller on `get()` (origin not under the RP ID), but not on `create()` | Only `get()` failed; no public evidence for extension origins | `create()` accepted the same origin | **Open** |
| H4 The PRF extension on `get()` makes the provider filter the credential | `prfOnCreate=false` shows the PRF path differs between create and get | Samsung Pass reported `prfEnabled=true` | **Open, less likely** |
| H5 Passkey not stored locally | none | Registration returned `ok=true` | **Check on the device** (step D-0) |

**Conclusion:** the failure is on the Firefox and Samsung Pass side of `get()` for this caller.
It is not caused by the extension's RP ID or credential-ID handling, as far as code review and
the round-trip check show. Which of H2 to H4 applies cannot be decided from the S0 report.
That needs one targeted experiment.

## 6. State after "Testdaten löschen" (owner update, 2026-12-03)

The owner pressed "Testdaten löschen" after the failed unlock. The S0-1 to S0-5 results are kept
in the owner's report.

**What the function removes** (`spike.js`, `reset()`): only `browser.storage.local.remove("s0")`.
That one key holds:
- the stored credential ID;
- the PRF salt;
- the sealed synthetic payload;
- the enrolment fingerprint;
- the step log.

Nothing else is stored, and `background.js` only opens the page.

**What it does not remove:** the passkey itself. The extension has no API to delete a credential
at the provider, and `reset()` does not try. The confirmation text and the status line say so:
"Der Passkey bleibt im Passwortmanager und muss dort gelöscht werden."

**Consequences:**
- The passkey "CTA S0 (synthetic)" for `cta.shotte.de` **most likely still exists in Samsung Pass**,
  possibly synchronized to the Samsung account (BE/BS set). This is not certain: Samsung Pass said
  it had none for this request, which is exactly the open question.
- The old credential ID and salt are **gone**. The old registration can only be addressed by a
  discoverable `get()` (no `allowCredentials`). Its PRF output can no longer be checked against
  an enrolment.
- The test page's own "Entsperren" now stops at "Erst Schritt 4 (Registrieren)." without calling
  `get()`.

**Handling the old synthetic passkey:**
- Samsung Pass → Passkeys → `cta.shotte.de` / "CTA S0 (synthetic)" → note how many entries exist
  → delete all of them.
  - The menu path on Android 17 / One UI is not verified. Usually it is Settings → Security and
    privacy → Samsung Pass, or the Samsung Pass app.
- After deleting, check the list again: no `cta.shotte.de` entry may remain.
  - If the entry comes back after a while, Samsung account sync restored it. Note that, and delete
    it again.
- The passkey is synthetic and belongs only to the owner's test domain. It cannot sign in anywhere
  else, so deleting it carries no risk.

## 7. Minimal diagnostic experiment (proposal; not run)

**Approach:**
- Use the **existing signed S0 0.0.1** with a **fresh registration** made by its own "Registrieren"
  button. Nothing is rebuilt or signed.
- The test does not depend on deleted data, and it starts from a known state: no S0 passkey and no
  S0 data.
- Then run three variants of `get()` from the remote-debugging console of the S0 page.
- The output contains no credential ID, PRF output or salt: only an 8-byte SHA-256 fingerprint
  of the credential ID, its length, and the origin scheme.

**Repeatable sequence:**

| Step | Action | Record |
|---|---|---|
| D-0 | Samsung Pass → Passkeys: entries for `cta.shotte.de`? Delete all (§6) | Count before deleting (answers H5 for the first run); list empty afterwards |
| D-1 | S0 page → "Testdaten löschen" (empty state, even if already done) | Log empty |
| D-2 | "Umgebung prüfen" | Same as S0-1 |
| D-3 | "Registrieren", fingerprint | Same as S0-4 (`ok`, flags, `prfOnCreate`) |
| D-4 | Samsung Pass → Passkeys | **Exactly one** `cta.shotte.de` entry? (H5) |
| D-5 | S0 page → "Entsperren" | Reproduces S0-5? What did Samsung Pass show? Cancel if "keine Passkeys" |
| D-6 | Console snippet below: variants A, B, C | JSON line, plus Samsung Pass's display for each variant |
| D-7 | "Bericht kopieren"; then clean up: "Testdaten löschen", delete the passkey in Samsung Pass, check the list is empty | Report text (no secrets) |

**Setup for D-6:**
- Phone:
  - USB debugging on;
  - Firefox Beta → Settings → "Remote debugging via USB" on;
  - open the S0 test page.
- Desktop Firefox: `about:debugging` → Setup → enable USB devices → connect the phone.
- Under the phone's tabs, choose the S0 page (`spike.html`) and click "Inspect".
- If the page is not listed under Tabs, use Extensions → S0 → Inspect and select `spike.html` in
  the frame picker. *Not verified on Firefox Beta 162.*

**Console snippet:** paste it, then confirm the fingerprint prompt.

```js
(async () => {
  const fp = async (b) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].slice(0, 8).map((x) => x.toString(16).padStart(2, "0")).join("");
  const dec = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
  const s = (await browser.storage.local.get("s0")).s0 ?? {};
  const id = s.credentialId ? dec(s.credentialId) : null;
  const rpId = document.getElementById("rpId").textContent;
  const variants = {
    A_discoverable_noPrf: {},
    B_allowCredentials_noPrf: id ? { allowCredentials: [{ type: "public-key", id }] } : null,
    C_discoverable_prf: { extensions: { prf: { eval: { first: crypto.getRandomValues(new Uint8Array(32)) } } } },
  };
  const out = { rpId, storedIdFp: id ? await fp(id) : null, storedIdLen: id?.length ?? null };
  for (const [name, extra] of Object.entries(variants)) {
    if (!extra) { out[name] = { skipped: "no stored credential: run D-3 first" }; continue; }
    if (!confirm(`Variante ${name} starten?`)) continue;
    const r = (out[name] = {});
    try {
      const a = await navigator.credentials.get({ publicKey: { rpId, challenge: crypto.getRandomValues(new Uint8Array(32)), userVerification: "required", timeout: 120000, ...extra } });
      r.ok = true;
      r.idFp = await fp(a.rawId);
      r.sameIdAsStored = r.idFp === out.storedIdFp;
      r.originScheme = JSON.parse(new TextDecoder().decode(a.response.clientDataJSON)).origin.split(":")[0];
      r.prfResult = !!a.getClientExtensionResults().prf?.results?.first;
    } catch (e) { r.ok = false; r.errorName = e.name; r.error = String(e.message).slice(0, 160); }
  }
  console.log(JSON.stringify(out));
})();
```

For each variant, the owner also notes what Samsung Pass showed: the passkey offered, "keine
Passkeys", or another prompt.

**Interpretation:**

| A (discoverable, no PRF) | B (allowCredentials, no PRF) | C (discoverable, PRF) | Conclusion | Next |
|---|---|---|---|---|
| OK | OK | no PRF result or fails | **H4:** PRF on `get()` is the trigger | Firefox or Samsung PRF support on `get()` |
| OK, `sameIdAsStored=true` | "keine Passkeys" | — | **H2:** `allowCredentials` handling | For CTA, a discoverable `get()` is acceptable. Report to Mozilla with this table |
| OK, `sameIdAsStored=false` | "keine Passkeys" | — | **H2:** Firefox reports a different ID than the provider uses | Report to Mozilla |
| "keine Passkeys" | "keine Passkeys" | "keine Passkeys" | **H3 or H5:** the provider does not offer the passkey to this caller | D-4 decides H5. If the passkey exists, the next isolation step is the same `get()` from a conventional HTTPS page on `https://cta.shotte.de`, or with Google Password Manager as the provider. Both need owner approval: a hosted test page or a new registration |

The steps in the last row change one variable each. They are the follow-up only if row 4
applies. They are not part of this experiment.

**Limits:**
- The console path is not verified on Firefox Beta 162. Firefox may require a user gesture for
  `get()` from the console; the `confirm()` before each variant provides one.
- A variant that succeeds without PRF gives no evidence about PRF. Only C or the spike's own
  "Entsperren" does.

## Sources

- [Bug 1862132](https://bugzilla.mozilla.org/show_bug.cgi?id=1862132), Credential Manager on Android 14+
- [Bug 2093295](https://bugzilla.mozilla.org/show_bug.cgi?id=2093295), passkey hang, GMS timeout and Credential Manager fallback
- [Bug 1893366](https://bugzilla.mozilla.org/show_bug.cgi?id=1893366), "No passkeys available" for a passkey created in Firefox
- [Bug 1693562](https://bugzilla.mozilla.org/show_bug.cgi?id=1693562), extension origins as an RP ID

## 8. Clean-state rerun: S0 feasibility PASS (owner, 2026-12-03)

The owner deleted the old passkey and repeated S0 from a clean state on the same device:
S24 Ultra, Android 17, Firefox Beta 162, Samsung Pass. The signed S0 0.0.1 was **unchanged**:
no rebuild, no new signing. The console experiment of §7 was **not run**, because the failure
did not recur.

| Step | Result |
|---|---|
| S0-1, S0-2 environment and host permission | PASS |
| S0-3 RP ID outside `host_permissions`, and no RP ID | PASS (`SecurityError`) |
| S0-4 registration with Samsung Pass | PASS, `prfEnabled=true` |
| S0-5 first unlock: PRF on `get()`, synthetic payload sealed | PASS |
| Next unlock | PASS: `prfOnGet=true`, `sameAsEnrolled=true`, `decryptOk=true` |
| S0-9 other salt | PASS: different fingerprint, decryption refused |
| S0-10 Firefox Beta force-stopped and restarted | PASS: same fingerprint, payload decrypted |

**PRF fingerprint, stable before and after the restart:** `980d04b9071dab9c`.
- It is the first 8 bytes of the SHA-256 of the PRF output.
- It is a comparison value, not key material.

**What this establishes (technical feasibility on the primary target):**
- WebAuthn works from a Firefox for Android extension page, with an RP ID covered by
  `host_permissions`.
- PRF is returned on `get()`, contrary to MDN's compatibility data (`get()` unsupported).
- With the same salt, the PRF output is stable across unlocks and a browser restart. The derived
  key opens the payload sealed at enrolment.
- A different salt gives a different output, which does not open the payload.
- Firefox refuses an RP ID outside `host_permissions`.

**Not reported, so not counted as PASS** (`not_tested`):

| Step | Content |
|---|---|
| S0-6 | Three unlocks in a row; two are reported |
| S0-7 | Cancel |
| S0-8 | Wrong finger |
| S0-11 | **Phone reboot** (part of the go criteria) |
| S0-12 | Additional fingerprint |
| S0-13 | Google Password Manager as the provider (this run used Samsung Pass) |
| S0-14 | Firefox 160 release |

**Unresolved reliability risk:** the first attempt failed. Samsung Pass said "Keine Passkeys
verfügbar" for a passkey registered moments before (§1 to §5). After a clean re-registration, the
failure **did not recur**.
- Its root cause is **not known**, and it is **not fixed**.
- H2 to H5 remain possible.
- Possible triggers: the first registration on this device and provider, provider sync state, or
  Firefox's GMS and Credential Manager routing (bug 2093295 was uplifted to Beta 162 in the same
  period).
- A production design must treat "the provider does not offer the passkey" as an expected state:
  fall back to the password, then re-enrol. It must not be treated as an exceptional error.

**Feasibility vs. production readiness:**
- S0 shows the mechanism **can** work on the primary target.
- It does **not** show it is reliable or ready for production. It is one device, one provider and
  one Firefox channel, and the first attempt failed for an unknown reason.
- It does not cover the reboot, other providers, the Firefox release channel, Chromium or desktop.
- The prerequisites are in `docs/PROPOSAL-BIOMETRIC-UNLOCK.md` §10.

## 9. RP-ID migration test: `compact-totp-auth.github.io` PASS (owner, reported 2026-12-04)

**Setup:**
- Device: S24 Ultra, Android 17, Firefox Beta 162, Samsung Pass.
- Package: S0 test extension with its own test ID `{171f5d65-cd47-42c5-a947-336715b2470e}`, built
  from `891cda4` by `docs/acceptance/S0-RPID-MIGRATION.md`, and signed by the owner.
- RP ID `compact-totp-auth.github.io`, whose only host permission is
  `https://compact-totp-auth.github.io/*`.
- The static GitHub Pages site of the organization `compact-totp-auth` exists, without scripts.

**Confirmed from the device logs:**

| Step | Result |
|---|---|
| R-2, R-3 environment, PRF capability, host permission | PASS |
| R-4 RP ID outside `host_permissions`, and no RP ID | PASS (`SecurityError`) |
| R-5 passkey registration (Samsung Pass) | PASS |
| R-7 PRF on `get()`, synthetic payload sealed | PASS |
| R-9 other salt | PASS: different PRF fingerprint, decryption refused |

**Reported by the owner, not itemized in the logs:** "repeated unlocking and subsequent tests
without problems". The repeated unlock (R-8) is recorded as an owner report. The other steps are
not individually confirmed and are not counted as PASS:
- R-6, the provider entry count;
- R-10, cancel;
- R-11, the PIN fallback;
- R-12, Firefox restart;
- R-14 and R-15, the unavailable-passkey handling;
- R-16, Google Password Manager;
- R-17, Firefox 160 Release.

**R-13, a full phone reboot:** marked "not confirmed" in `a8613a4`. **Corrected to PASS in §9.1**
(owner-confirmed full phone reboot).

**Results:**
- `compact-totp-auth.github.io` is the **preferred candidate RP ID**, tested successfully on the
  physical Android device. It needs no paid domain, no personal domain and no home network.
- The browser-side RP-ID rules hold on Android as analysed: the PSL entry `github.io` and the host
  permission.
- Samsung Pass accepted a `github.io` RP ID with a static site.
- **Not tested:** an RP ID *without* any published site, because the site existed. This is no
  longer needed: the owner decided to keep the static site.
- **Reliability observation, unchanged:** the first S0 attempt with `cta.shotte.de` failed with
  "Keine Passkeys verfügbar" (§1–§5). Its cause is **unknown** and it is **not fixed**. It did not
  occur in the clean rerun (§8) or in this migration test.

**Unchanged:**
- Production CTA, the vault formats, Android-Test 1.0.0.5, production 1.0.0 and the signed S0
  0.0.1.
- Biometric access stays outside CTA 1.1.0.

### 9.1 R-13 phone reboot: PASS, physical device, owner-confirmed full phone reboot (correction of `a8613a4`)

**What was tested:** the S24 Ultra was fully restarted, with the same environment (Android 17,
Firefox Beta 162, Samsung Pass, RP ID `compact-totp-auth.github.io`, isolated S0 test extension).
Passkey unlock succeeded afterwards.

**Unlock records after the restart** (owner-supplied): `2026-12-03T23:23:50.422Z` and
`2026-12-03T23:26:49.113Z`. Both have `ok: true`, `prfOnGet: true`, `fp: c6e99c8564cd4d8c`,
`sameAsEnrolled: true`, `decryptOk: true`, `uv: true` and `up: true`.

**Evidence basis:**
- The full phone reboot rests on the owner's explicit confirmation.
- The log shows successful unlocks with the enrolled fingerprint.
- The log alone does **not** prove that a reboot happened.
- `fp` is a SHA-256 prefix used for comparison, not key material.

**Owner report:** repeated unlocks returned the same fingerprint and decrypted the synthetic
payload.

**Consolidated status of the migration test (`compact-totp-auth.github.io`):**

| Step | Status |
|---|---|
| R-2 to R-5, R-7, R-9 | PASS (logs, §9) |
| R-8 repeated unlock | PASS (owner report plus the post-restart log) |
| **R-13 phone reboot** | **PASS**: physical device, owner-confirmed full phone reboot, plus the two unlock records above |
| R-6 provider entry count | Not itemized |
| R-10 cancel | Open |
| R-11 PIN fallback | Open |
| R-12 Firefox restart on the new RP ID | Not itemized. It passed with the old RP ID in §8 |
| R-14, R-15 unavailable passkey | Open |
| R-16 Google Password Manager and other providers | Open |
| R-17 Firefox Release | Open |

**Result:**
- `compact-totp-auth.github.io` is the **successfully device-tested candidate RP ID**.
- The PRF output survives a full phone restart. All go criteria of the S0 procedure are now met on
  one device with one provider: WebAuthn from the extension page, PRF on `get()`, stability across
  unlocks, the browser restart (§8) and the reboot, and refusal of another salt.

**Technical feasibility, not production readiness:**
- It is one device, one provider (Samsung Pass) and the Beta channel.
- Cancel, PIN fallback, the unavailable passkey, other providers and Firefox Release are open.
- The first-attempt "Keine Passkeys verfügbar" incident (§1–§5) stays **unexplained**.
- No CTA design element (S2) is implemented or reviewed.
