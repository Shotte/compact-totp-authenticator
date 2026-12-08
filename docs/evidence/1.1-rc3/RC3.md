# RC3: release candidate 1.0.92 for CTA 1.1.0 (2026-12-08)

**State (2026-12-08): signed unlisted and verified (§8), NOT published. The product change (PR #79) is
merged (`5eac7af`).** Unlisted signing of 1.0.92 was approved on 2026-12-08, conditional on the
merge and on the C4-3 investigation (§4.1). Procedure:
[PLAN-WP8-RC-1.1.0.md](../../PLAN-WP8-RC-1.1.0.md) §3–§8.

**Why RC3.** RC2 `1.0.91` is signed and verified ([RC2.md](../1.1-rc2/RC2.md) §8). The Chromium
package ships the same `_locales` as Firefox, so Chrome and Edge showed three messages that name
Firefox (the export messages were seen in the local Chrome and Edge suites). On 2026-12-08 the
release coordinator approved RC3 to correct this wording only. RC2 stays unchanged as historical
evidence.

## 1. Source

| Item | Value |
|---|---|
| Commit | `bf236292c75794da7952ddd68f5102b97fac06db` (head of PR #79) on top of `main` `1051a83`; PR #79 merged into `main` as `5eac7af2abeac082dce96ed9ee2c386df762986a` (merge commit) |
| `origin/main:src` after the merge | `0a7c7b21de24263b6890c78a527353636cb20a68` = this candidate; no rebuild |
| `src/` tree | `0a7c7b21de24263b6890c78a527353636cb20a68` |
| Worktree | `C:\Workspace\_cta-rc3`, detached, clean (`srcHasUncommittedChanges: false`) |
| Version | `1.0.92`, unlisted channel, no `update_url`, production ID `{f587432b-b553-483e-b08d-4feac6378113}` |

The `src/` tree hash depends only on content. If #79 is merged with a merge commit and `main`
changes nothing else under `src/` before that, `origin/main:src` becomes `0a7c7b2` and this
candidate stays valid. `sign-candidate.ps1 -Mode Preflight` checks exactly that; it fails until
#79 is merged. If anything else changes `src/`, RC3 is rebuilt.

## 2. RC2 → RC3 source difference

`diff -r` of `_cta-rc2/dist/signing/1.0.91/source` and `_cta-rc3/dist/signing/1.0.92/source`,
and `git diff` of the two `src/` trees (`0c451f8` → `0a7c7b2`): **8 files, 24 lines changed**
(3 messages × 8 locales), plus the candidate version in the prepared manifest. The Chromium
candidates differ in the same 8 files.

| File | Change |
|---|---|
| `_locales/{de,en,es,fr,it,nl,pl,pt_BR}/messages.json` | `message` of `exportDone`, `exportPlainDone`, `idleLockNote`; keys, placeholders and descriptions unchanged |
| `manifest.json` (prepared candidate only) | `version` 1.0.91 → 1.0.92. `src/manifest.json` is byte-identical |

Unchanged, byte for byte: every JavaScript, HTML and CSS file, the vendored decoder, the icons,
LICENSE, the manifest permissions (`storage`, `alarms`, `activeTab`; optional `idle`). Encryption,
key derivation, TOTP, storage and vault format, QR parsing, permissions and export behaviour are
therefore unchanged from RC2.

English wording (the other seven languages say the same; machine-translated, see G-L10N):

| Key | RC2 | RC3 |
|---|---|---|
| `exportDone` | … handed to Firefox for saving. Check Firefox's downloads … | … handed to the browser for saving. Check the browser's downloads … |
| `exportPlainDone` | same | same |
| `idleLockNote` | Uses Firefox's system idle detection … A locked screen alone is not detected; … | Uses the browser's system idle detection … Whether a locked screen alone is detected depends on the browser and system; … |

`idleLockNote`: CTA locks on `idle` and `locked` (`src/lib/service.js`). Firefox has no `locked`
state (SECURITY.md §12.4). The Chrome/Edge behaviour on a locked screen is not tested, so the text
makes no claim either way.

Kept on purpose: `scanUsePhotoSub` ("Opens the camera app (Firefox first asks: camera or media)").
It is shown only on the "Take a photo" card, which is hidden by default and offered only on
Android, that is in Firefox for Android. A new test enforces this (§4). No other message in any
locale names Firefox.

## 3. Artifacts and SHA-256

| Artifact | For | SHA-256 |
|---|---|---|
| `dist/signing/1.0.92/source/` (49 files, version 1.0.92, no `update_url`) | AMO unlisted signing (after approval) | file list: [candidate-1.0.92.SHA256SUMS](candidate-1.0.92.SHA256SUMS); the list itself `2fd411d2c21daa2fd58279f6ee1b063033c173b774eeb2efb084f6786eefde63` |
| `dist/signing/1.0.92/release-source.json` | channel `unlisted`, commit, tree | [copy](candidate-1.0.92.release-source.json) |
| `dist/candidate/1.0.92-chromium.zip` (53 files, 951,391 bytes) | Chrome and Edge acceptance; manifest version 1.0.0 = `src/` | `0eacf3a297b74ffb59f89d4eac59c103e5e270b73b6825af78aa4f0907b5c01f`; file list [chromium.SHA256SUMS](chromium.SHA256SUMS) |
| `dist/targets/firefox.zip` (940,203 bytes) | unsigned Firefox package, version 1.0.0 | `f1e5b0951642e4d22345fdc10daaf4d486e834def9227099666a84dad741080e` |
| `dist/targets/android.zip` (940,397 bytes) | unsigned Android package, version 1.0.0 | `c1384a90d729ecabb986968ce5f9cd3480d29a2ed755dd188833c29da15787b8` |
| `dist/targets/android-test.zip` (940,451 bytes) | Android-Test ID (not part of the release) | `78fabd7437af47076235e14ea055a93ae3ac0a2f1ad797121b4fd2c388ef61ff` |

**Reproducibility:** `release:source` and `build-targets all --zip` each ran twice. The
`SHA256SUMS` list and all four ZIP hashes were identical. `sha256sum -c`: 49/49.

**Comparisons** (`scripts/compare-release.mjs`):

| Pair | Result |
|---|---|
| `dist/targets/firefox` ↔ candidate source | EQUIVALENT: 49 files identical, only the version differs (1.0.0 → 1.0.92) |
| `dist/targets/android` ↔ candidate source | EQUIVALENT, same |
| RC2 source ↔ RC3 source | 8 locale files + manifest version (§2) |
| RC2 Chromium ↔ RC3 Chromium | the same 8 locale files |

## 4. Tests

| Check | Result | Evidence |
|---|---|---|
| New i18n check: no message names Firefox except `scanUsePhotoSub`; that key only on the hidden `data-method="photo"` card; desktop never offers the photo method | PASS; against the RC2 texts it fails (`de/idleLockNote`) | `test/i18n.test.mjs`, PR #79 |
| `npm test` in `_cta-rc3` | 354/354 | local run, 2026-12-08 |
| `lint.mjs src` | errors 0, warnings 0, notices 0 | local |
| `check-release` candidate source / Chromium | 29/29 / 32/32 | local |
| Unsigned Chromium suite, Chrome 158.0.8127.108, RC3 package | gate PASS: 44 PASS, 0 FAIL, 1 NOT_TESTED (B3-real-2, manual), 2 PLATFORM_DIFFERENCE. C4-1 shows the new text ("… an den Browser zum Speichern übergeben …") | local, `_cta-rc3/dist/rc3-smoke/chrome` |
| Unsigned Chromium suite, Edge 158.0.4370.61, RC3 package, run 1 | gate FAIL: C4-3 FAIL. In all three races (20/80/200 ms) the export finished before the lock took effect. The check failed as designed; it did not pass silently | local, `_cta-rc3/dist/rc3-smoke/edge` |
| Same, run 2 | gate PASS: 44 PASS, 0 FAIL; C4-3 PASS (all three races `locked`) | local, `_cta-rc3/dist/rc3-smoke/edge-run2` |
| CI matrix on PR #79 (`bf23629`), including Windows Firefox/Chrome/Edge and Firefox for Android (emulator) | 15/15 green | CI run 48027323611 (13/13), Android run 48027323430 |

### 4.1 C4-3 investigation (2026-12-08, before signing)

**Result: harness timing, not a product defect.** The lock always took effect within 1–2 ms of
being sent. An export returned a file only when the lock was sent after the export had already
finished.

How the product handles the race (`src/lib/service.js`). `lock` does not queue behind the export
(`exclusive`). `wipe()` increments `epoch` before its first `await`. The export ends with
`recheck()`, which throws `locked` if the epoch changed. An export can therefore return a file
only if its final `recheck()` ran before the lock handler.

The suite times the lock with `setTimeout(delay)` in the options page. Run 1 recorded only the
outcome. The diagnostic [c43-diag.mjs](c43-diag.mjs) repeats the race with timestamps on one
clock:

- page: export sent, timer fired = lock sent, lock reply, export reply;
- service worker: `storage.session` removal of the session = lock in effect.

It ran on the RC3 `src` tree (`_cta-c43` at `5eac7af`), Edge 158.0.4370.61, in a visible window
with a throwaway profile and 3 synthetic accounts. There were 4 conditions × 10 rounds × 3 delays
(20/80/200 ms) = 120 races. Raw data: [c43-diag-edge.json](c43-diag-edge.json).

| Condition | Locked inside the export | Export returned | of those: lock sent before the export reply | Timer late by up to |
|---|---|---|---|---|
| options tab as opened by the harness | 0 | 30 | 0 | 874 ms |
| after a toolbar popup opened and closed | 0 | 30 | 0 | 744 ms |
| options tab in the background | 19 | 11 | 0 | 998 ms |
| window minimized | 6 | 24 | 0 | 368 ms |

- An export alone takes about 340 ms.
- In all 120 races the session was removed 0–2 ms after the page sent `lock`.
- In each of the 74 returned exports the page sent the lock after the export reply.
- In each of the 46 races where the lock was sent before the reply, the export answered `locked`
  without a result.
- The page reported `visibilityState: hidden` and/or no focus. Its 20 ms timer fired 170–1200 ms
  late: Chromium throttles timers in pages that are not in front.

When the options page is not in front, the 20/80/200 ms delay is therefore not the delay that
actually happens. The suite's C4-3 then has no valid race. It fails correctly, because no race
locked inside an export, and it does not pass silently.

Not changed: the assertion and the timeouts.

Open in #75: a harness change so that the race is valid regardless of timer throttling. For
example, record the timestamps, and do not count a race whose lock was sent after the export reply
as a measurement.

Not run: the Firefox desktop suite locally (CI ran it on #79), signed checks (need the signed
1.0.92).

## 5. RC1 and RC2 unchanged

Checked after building RC3: `_cta-rc2/dist/signing/1.0.91/` still holds `SHA256SUMS` `4117bcb4…`,
the signed XPI `1e139461fccc68322a7bb878c630e36d4d680dffcd081aad9c5a17b33b946b85` and
`dist/candidate/1.0.91-chromium.zip` `8f6cf84f…`; `_cta-rc/dist/signing/1.0.90/` holds
`SHA256SUMS` `0e3e86cb…`, the signed XPI `7b7f569d…` and `1.0.90-chromium.zip` `1bed53fa…`.

## 6. What RC3 repeats

The RC2 signed results do not carry over to a new version number.

| Check | RC3 | Why |
|---|---|---|
| AMO unlisted signing 1.0.92, `verify-signed` 6/6 | repeat (after approval) | new package |
| Signed update AMO 1.0.0 → 1.0.92: U-1…U-8, U-signed | repeat (Claude, automatic) | release-blocking for the candidate that becomes 1.1.0 |
| E desktop update by hand | on 1.0.92 | signed candidate |
| A2, D (S24 Ultra) | on signed 1.0.92 | Android shows the changed export and idle texts |
| B, C (desktop, unsigned) | on the RC3 builds | final candidate; C covers the changed texts in Chrome and Edge |
| G-L10N | the three changed messages added to the review | new translations |
| RC2 results (`verify-signed`, U-tests) | historical | RC2.md §8 |

## 7. Next: signing authorization boundary

With #79 merged and the signing approval of 2026-12-08, in a normal Windows PowerShell 5.1
window:

```powershell
Set-Location C:\Workspace\_cta-rc3
git fetch origin
git checkout --detach origin/main
$S = "C:\Workspace\_cta-rc3\scripts\sign-candidate.ps1"
$H = "2fd411d2c21daa2fd58279f6ee1b063033c173b774eeb2efb084f6786eefde63"
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.92 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc3 -Mode Preflight
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.92 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc3 -Mode CheckAmo
# ONLY with the signing approval:
powershell -NoProfile -ExecutionPolicy Bypass -File $S -Version 1.0.92 -Channel unlisted -ExpectedSumsSha256 $H -WorkTree C:\Workspace\_cta-rc3 -Mode Sign
```

## 8. Signed XPI and signed update test (2026-12-08)

**Signing** (owner, approved unlisted process): `sign-candidate.ps1 -Mode Sign`. web-ext reported
`SIGNED 1.0.92 (unlisted)`. The credentials were removed from the environment afterwards. The
signed file is in `dist/signing/1.0.92/signed/`; nothing was uploaded or signed again. After
signing, `-Mode Preflight` stops with "`signed` exists: 1.0.92 was already signed or attempted",
as designed (no second upload).

| File | Bytes | SHA-256 | Entries |
|---|---|---|---|
| `compact_totp_authenticator-1.0.92.xpi` | 301,406 | `b92566e0e508fe70a7ec741886812f94668fcef6dc506e0fe4dfca62cd02f2a1` | 54: the 49 prepared files + `META-INF/cose.manifest`, `cose.sig`, `manifest.mf`, `mozilla.sf`, `mozilla.rsa` |

Source list after signing: `source/` against `SHA256SUMS` (`2fd411d2…de63`): 49/49 OK.
`origin/main:src` is `0a7c7b2`.

**`node scripts/verify-signed.mjs <xpi> dist/signing/1.0.92`** (from `C:\Workspace\_cta-rc3`), exit 0:

```text
OK    every prepared file present and byte-identical
OK    no extra files besides the AMO signature
OK    AMO signature files present (META-INF/mozilla.rsa, META-INF/cose.sig)
OK    extension ID unchanged – {f587432b-b553-483e-b08d-4feac6378113}
OK    version 1.0.92 – 1.0.92
OK    update_url as prepared – absent

6/6 checks OK
SHA-256 b92566e0e508fe70a7ec741886812f94668fcef6dc506e0fe4dfca62cd02f2a1
source commit bf236292c75794da7952ddd68f5102b97fac06db, purpose: release candidate (AMO unlisted, distributed to nobody)
```

An independent extraction confirms the result:

- 48 files are byte-identical.
- `manifest.json` is 1,379 instead of 1,380 bytes, because signing strips its trailing newline.
  RC1 and RC2 show the same, and `verify-signed` therefore compares the manifest as parsed JSON.
- The signed manifest has ID `{f587432b-b553-483e-b08d-4feac6378113}`, version `1.0.92`,
  permissions `storage`, `alarms`, `activeTab`, optional `idle`, and no `update_url`. This equals
  RC2 apart from the version.

The package therefore differs from the approved source only by the Mozilla signature files.

**Signed update test AMO 1.0.0 → 1.0.92.**

| Setting | Value |
|---|---|
| Command | `test/browser/update-test.mjs --via-file`, run from `_cta-rc3` at `5eac7af` in Git Bash |
| Browser | visible Firefox release 161.0.1 on Windows |
| Profile and data | throwaway profile, synthetic accounts, signature checks on |
| Base | AMO 1.0.0, SHA-256 `9e966e68…5178`, checked before the run |
| Evidence | [update-results-1.0.0-1.0.92-via-file.json](update-results-1.0.0-1.0.92-via-file.json) |

Firefox reports `signedState` 2 (signed) for both versions.

| ID | Result |
|---|---|
| U-1 | PASS: 1.0.0 installed permanently, signed, active |
| U-2 | PASS: 1.0.92 installed from the file over 1.0.0 by AddonManager |
| U-3 | PASS: extension ID and moz-extension UUID unchanged, still permanent |
| U-4 | PASS: `storage.local` byte-identical (encrypted vault, backup, settings) |
| U-5 | PASS: wrong password refused, master password unlocks; accounts, order and revision unchanged |
| U-6 | PASS: TOTP codes equal RFC 6238 codes computed outside Firefox |
| U-7 | PASS: after a browser restart still installed and active, locked, no key in `storage.session`, unlock works |
| U-8 | PASS: replace from an encrypted backup on the updated install, previous vault kept and restorable |
| U-signed | PASS: signed update with signature checks on, U-1…U-7 all PASS |
| U-S1 / U-S2 | PASS: Ctrl+Shift+2 kept across update and restart; real key event opens the popup |
| U-S3 | NOT_TESTED: old and new default shortcut are the same (expected) |
