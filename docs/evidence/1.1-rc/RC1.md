# RC1: release candidate 1.0.90 for CTA 1.1.0 (2026-12-05)

**State: built and checked; NOT signed, NOT uploaded, NOT published.** Procedure:
[PLAN-WP8-RC-1.1.0.md](../../PLAN-WP8-RC-1.1.0.md).

## 1. Source

| Item | Value |
|---|---|
| Mainline before the candidate | `d1c2380` (merge of #59), `main` CI 13/13 green, run 47538682575 |
| Candidate commit | `7ddd3b889a4960ea2a7873da5a8f3658812f9513` (branch `rc/1.1.0`: A-3 plus RC tooling) |
| `src/` tree | `8a30e4def050a3814ff262a134d3a277e8cd64d7`. After merging the A-3 PR, `git rev-parse origin/main:src` must give the same value (step 4 checks it) |
| The only `src/` change against `main` | `src/manifest.json`: `gecko_android.strict_min_version "142.0"` |
| Build place | clean worktree `C:\Workspace\_cta-rc`, `npm ci --ignore-scripts`, Windows, Node from PATH |

## 2. Artifacts and SHA-256

| Artifact | For | SHA-256 |
|---|---|---|
| `dist/signing/1.0.90/source/` (49 files, version 1.0.90, no `update_url`) | AMO unlisted signing (Firefox desktop and Android, one package) | file list: [candidate-1.0.90.SHA256SUMS](candidate-1.0.90.SHA256SUMS); the list itself `0e3e86cba544def3538ad02b53c50912359a8b52ae50f08151177d7769ad4af5` |
| `dist/signing/1.0.90/release-source.json` | channel `unlisted`, commit, tree | [copy](candidate-1.0.90.release-source.json) |
| `dist/candidate/1.0.90-chromium.zip` (53 files) | Chrome and Edge acceptance (unpacked or ZIP); manifest version 1.0.0 = `src/` | `1bed53fa717cb658e7d948639f4bf38a80ae9fbebbae23b8870c007659f94813`; file list [chromium.SHA256SUMS](chromium.SHA256SUMS) |
| `dist/targets/firefox.zip` | unsigned Firefox package, version 1.0.0 (reference) | `3adba3627852c25080eb006e118b283268b313ab97ace36ed53752d45d062503` |
| `dist/targets/android.zip` | unsigned Android package, version 1.0.0; same files as the Firefox one | `fb7227068748e4b8506bcb3921df833fe4fe9c2acb1b8e370b0ec1c5fcfb444f` |
| `dist/targets/android-test.zip` | Android-Test ID (not part of the release) | `7cb12eac3566ebe9c71f8371e06eaafd2dacb9400b755ecdc39ec573859cbace` |
| AMO-listed 1.0.0 (base of the update test) | `dist/signing/1.0.0/signed/b6d63835a4834f55a37a-1.0.0.xpi` | `9e966e681bb0b5df58a4c901de89d1b5343da44a3d5dba72fef08443a21f5178`, equal to the AMO API file hash of 1.0.0 |

**Reproducibility:** `release:source` and `build-targets all --zip` each ran twice. The
`SHA256SUMS` list and all four ZIP hashes were identical.

**Comparisons** (`scripts/compare-release.mjs`):

| Pair | Result |
|---|---|
| `dist/targets/firefox` ↔ candidate source | EQUIVALENT: 49 files identical, only the version differs (1.0.0 → 1.0.90) |
| `dist/targets/android` ↔ candidate source | EQUIVALENT, same |
| `dist/targets/firefox` ↔ `dist/targets/android` | EQUIVALENT, manifests equal |
| `dist/targets/firefox` ↔ `dist/targets/chromium` | expected differences only: the platform layer (`platform/index.js`, `platform/session-store.js`), PNG icons instead of SVG, and the manifest (no `browser_specific_settings`, a `service_worker` background, PNG icons, `minimum_chrome_version` 148). The other 45 files are identical |

## 3. Manifest and Android compatibility

| Check | Result |
|---|---|
| Production ID | `{f587432b-b553-483e-b08d-4feac6378113}` in `src/manifest.json`, `check-release`, the AMO API (slug `compact-totp-authenticator`, status public) |
| AMO versions, public API | listed: 1.0.0 only, application `firefox`, min 140 |
| AMO versions signed by this project (local `dist/signing`) | 0.9.0–0.9.6 and 1.0.0 (unlisted 0.9.x, listed 1.0.0). No 1.0.9x |
| Unlisted 1.0.90 on AMO | `not_tested`: only visible with the owner's credentials. `node scripts/amo-versions.mjs 1.0.90` before signing (PLAN §4) |
| `data_collection_permissions` | `required: ["none"]`. Extension Workshop (page dated 2026-12-02): desktop 140+, Android 142+; set 140 and 142 |
| `gecko_android` 142.0 | BCD 8.1.4: the key exists from Android 113; data consent from Android 142 |
| APIs used by CTA on Android (BCD 8.1.4) | alarms 48, idle 51, permissions 79 (request 120), runtime 48–57, storage.local 48, storage.session 115, tabs.create/captureVisibleTab 54, tabs.query 85 (partial). All at 120 or lower |
| `commands` | not on Android; Firefox ignores the key; the shortcut stays desktop-only (documented) |
| `web-ext lint` (also `--self-hosted`) | 0 errors, 0 warnings, 0 notices |
| `check-release` | Firefox source 29/29, candidate 29/29, Chromium 32/32 |

## 4. Tests

| Test | Result | Evidence |
|---|---|---|
| Unit (`npm test`) in the candidate worktree | 342/342 PASS | local run, 7ddd3b8 |
| Lint, audits | see §3 | local run |
| Signed update via file, real AMO signatures: 0.9.6 → 1.0.0 (validates the new `--via-file` mode) | U-1…U-8 PASS, U-signed PASS; U-S3 not_tested (old and new shortcut are the same) | [update-results-0.9.6-1.0.0-via-file.json](update-results-0.9.6-1.0.0-via-file.json) |
| Code update `v1.0.0` → current `src/` (unsigned, ESR) | PASS on `main` `d1c2380` (job "browser (ubuntu-latest, firefox esr-latest)") | run 47538682575 |
| Browser suites Firefox ×5, Chrome, Edge, Android 160/162 | on the A-3 PR CI | PR run |
| **Signed update 1.0.0 → 1.0.90** | `not_tested`: needs the signed candidate (PLAN §5) | – |
| Physical device (A2 G-13, D language) | `not_tested`: needs the signed candidate | RC-1.1.0-ABNAHME.md |

## 5. Re-verification after merging #65 (2026-12-05)

| Check | Result |
|---|---|
| `main` after the merge | `200fc2c03d532ecf00236c85b4a679a202eb654b` (parents `d1c2380` + `cf94d1a`) |
| `origin/main:src` | `8a30e4def050a3814ff262a134d3a277e8cd64d7` = the candidate's `sourceTree` |
| Changes to `src/`, `scripts/`, `test/`, `package*.json` between the build commit `7ddd3b8` and `200fc2c` | none (only docs), so no rebuild is needed |
| 49 candidate files recomputed | identical to [candidate-1.0.90.SHA256SUMS](candidate-1.0.90.SHA256SUMS); the `SHA256SUMS` file itself unchanged |
| Candidate vs `git archive origin/main src` | `compare-release`: EQUIVALENT, only the version differs (1.0.0 → 1.0.90) |
| Candidate manifest | version 1.0.90, ID `{f587432b-b553-483e-b08d-4feac6378113}`, `gecko_android` 142.0, no `update_url`; `release-source.json` channel `unlisted` |
| Signed artifacts | none (`dist/signing/1.0.90/signed` does not exist) |
| Chromium candidate directory | 53/53 files identical to [chromium.SHA256SUMS](chromium.SHA256SUMS); ZIP `1bed53fa…4813` unchanged |
| Chromium rebuilt from `200fc2c` | ZIP byte-identical (`1bed53fa…4813`); `check-release` 32/32 |

**Hash types.** `0e3e86cb…4af5` is the SHA-256 of the **`SHA256SUMS` text file**, the list of
the 49 file hashes. It is not the hash of a ZIP or XPI. The Firefox candidate exists only as a
source directory until AMO signs it. The signed XPI gets its own SHA-256 in step 5. `1bed53fa…4813`
is the SHA-256 of the Chromium **ZIP** itself.

## 6. Signing procedure control flow (no signing)

`test/sign-candidate-flow.ps1` against a throwaway copy of the candidate (git worktree of
`200fc2c` with `dist/signing/1.0.90` copied in, removed afterwards). Windows PowerShell
5.1.22621.6133:
- `Read-Host` is scripted.
- `node` is simulated in cases B–H, so no request goes to AMO.
- Case A sends one read-only request with synthetic, invalid credentials.

| Case | Expected | Result |
|---|---|---|
| A `CheckAmo`, real AMO request with invalid credentials | AMO HTTP 401 → "inconclusive" → STOP, exit 1 | PASS |
| B `Sign`, version already used | STOP before web-ext | PASS |
| C `Sign`, AMO inconclusive | STOP before web-ext | PASS |
| D `Sign`, empty secret | STOP before the AMO check | PASS |
| E `Sign`, wrong confirmation text | STOP before web-ext | PASS |
| F `CheckAmo`, version free | passes, web-ext not called | PASS |
| G `Sign` confirmed, web-ext fails | STOP, exit 1 | PASS |
| H `Sign` confirmed (web-ext simulated) | exactly one call `sign --channel unlisted --source-dir …\dist\signing\1.0.90\source --artifacts-dir …\signed` | PASS |

In every case the credentials were gone from the environment afterwards (checked in the calling session).

Further checks:
- `-Channel listed` is refused by parameter validation; `-Version 1.1.0` is refused as a reserved number.
- A wrong `SHA256SUMS` hash, a changed file, an extra file and an existing `signed` directory each STOP the preflight.
- Preflight on the real candidate passes under Windows PowerShell 5.1 and under PowerShell 7.7.0.

**Version availability on AMO:** `pending`. Only the owner's credentials can show it (`-Mode CheckAmo`).

## 7. AMO submission of 1.0.90 (2026-12-05)

The owner ran `sign-candidate.ps1 -Mode Sign`, PowerShell 5.1, with an explicit `-WorkTree`.

| Step | Result (owner's console output) |
|---|---|
| Preflight | passed |
| AMO version check | passed (1.0.90 free; otherwise the script stops before uploading) |
| Upload | accepted: "Waiting for validation...", then "Waiting for approval..." |
| AMO version | **6814026**: `https://addons.mozilla.org/en-US/developers/addon/compact-totp-authenticator/versions/6814026` |
| Outcome | `WebExtError: Approval: timeout exceeded`. web-ext stopped waiting; the script reported `STOP: web-ext sign failed (exit 1)` |
| Credentials | `credentials removed from the environment: True` |

**Assessment:**
- Exit 1 is web-ext's polling timeout. It is **not** an AMO rejection.
- AMO created version 6814026. Whether the signing or approval has finished is **not confirmed**.
- 1.0.90 is now used on AMO. It must not be submitted again; this is unlisted channel only, nothing public.

**Uploaded package** (written by web-ext, kept unchanged):
- File: `dist/signing/1.0.90/signed/compact_totp_authenticator-1.0.90.zip`, 278,055 bytes, SHA-256 `ef2f245ce7e9ccc67b74bb9bae8db5ad6d24643491b35a0c740c6178a7ce2a4a`.
- `verify-signed` against the candidate: 5/6. The 49 prepared files are byte-identical, there are no extra files, ID `{f587432b-…}`, version 1.0.90, no `update_url`. The only FAIL is the missing AMO signature files, which is expected for the unsigned upload.
- This shows that AMO received exactly the approved source.

**AMO status in the Developer Hub (owner, 2026-12-05):**

| Field | Value |
|---|---|
| Version | 1.0.90 |
| Distribution | Self / unlisted |
| Validation | 0 errors, 0 warnings |
| Approval | **Awaiting Review** |
| Listed 1.0.0 | Approved, unchanged |

**Inventory of `dist/signing/1.0.90/signed/`** (read-only):
- It holds exactly one file: `compact_totp_authenticator-1.0.90.zip`.
- ZIP archive, 278,055 bytes, written at 18:36:50 by web-ext.
- 49 entries, no `META-INF/` entries.
- Classification: **the unsigned upload package**. It is not a signed XPI.

**Signed XPI:** pending, until AMO finishes the review. The owner then downloads it from the version page (PLAN §5a).

## 8. Signed XPI and signed update test (2026-12-06)

**AMO result** (owner, official AMO email and Developer Hub): version 1.0.90, AMO version ID
6814026, Self / unlisted, automated screening passed, approved. The owner downloaded the signed
XPI from the version page into `dist/signing/1.0.90/signed/` (PLAN §5a). Nothing was uploaded or
signed again.

**Inventory of `dist/signing/1.0.90/signed/`:**

| File | Bytes | SHA-256 | Entries | Classification |
|---|---|---|---|---|
| `compact_totp_authenticator-1.0.90.xpi` | 300,947 | `7b7f569d7e0b316e536aa5fb2b9e2d2303f979adc02b492d04a3a708e9836b61` | 54: the 49 prepared files + `META-INF/cose.manifest`, `cose.sig`, `manifest.mf`, `mozilla.sf`, `mozilla.rsa` | **signed XPI** (new, the only one) |
| `compact_totp_authenticator-1.0.90.zip` | 278,055 | `ef2f245ce7e9ccc67b74bb9bae8db5ad6d24643491b35a0c740c6178a7ce2a4a` | 49, no `META-INF/` | unsigned upload package (§7), unchanged |

**Source list:** `source/` checked against `SHA256SUMS` (`sha256sum -c`): 49/49 OK; the list
itself is still `0e3e86cb…4af5`.

**`node scripts/verify-signed.mjs <xpi> dist/signing/1.0.90`** (from `C:\Workspace\_cta-rc`), exit 0:

```text
OK    every prepared file present and byte-identical
OK    no extra files besides the AMO signature
OK    AMO signature files present (META-INF/mozilla.rsa, META-INF/cose.sig)
OK    extension ID unchanged – {f587432b-b553-483e-b08d-4feac6378113}
OK    version 1.0.90 – 1.0.90
OK    update_url as prepared – absent

6/6 checks OK
SHA-256 7b7f569d7e0b316e536aa5fb2b9e2d2303f979adc02b492d04a3a708e9836b61
source commit 7ddd3b889a4960ea2a7873da5a8f3658812f9513, purpose: release candidate (AMO unlisted, distributed to nobody)
```

**Signed update test AMO 1.0.0 → 1.0.90**

Command (from `main` at `b44c493`, visible Firefox release 161.0.1 on Windows, throwaway profile,
synthetic accounts, signature checks on):

```text
RESULTS_DIR=docs/evidence/1.1-rc node test/browser/update-test.mjs --via-file \
  --old dist/signing/1.0.0/signed/b6d63835a4834f55a37a-1.0.0.xpi \
  --new C:/Workspace/_cta-rc/dist/signing/1.0.90/signed/compact_totp_authenticator-1.0.90.xpi
```

Base: the AMO-signed 1.0.0, SHA-256 `9e966e68…5178` (checked before the run). Evidence:
[update-results-1.0.0-1.0.90-via-file.json](update-results-1.0.0-1.0.90-via-file.json). Firefox
reports `signedState` 2 (signed) for both versions.

| ID | Result |
|---|---|
| U-1 | PASS: 1.0.0 installed permanently, signed, active |
| U-2 | PASS: 1.0.90 installed from the file over 1.0.0 by AddonManager |
| U-3 | PASS: extension ID and moz-extension UUID unchanged, still permanent |
| U-4 | PASS: `storage.local` byte-identical (encrypted vault, backup, settings) |
| U-5 | PASS: wrong password refused, master password unlocks; accounts, order and revision unchanged |
| U-6 | PASS: TOTP codes equal RFC 6238 codes computed outside Firefox |
| U-7 | PASS: after a browser restart still installed and active, locked, no key in `storage.session`, unlock works |
| U-8 | PASS: replace from an encrypted backup on the updated install, previous vault kept and restorable |
| U-signed | PASS: signed update with signature checks on, U-1…U-7 all PASS |
| U-S1 / U-S2 | PASS: Ctrl+Shift+2 kept across update and restart; real key event opens the popup |
| U-S3 | NOT_TESTED: old and new default shortcut are the same in this run (expected) |

Summary: 11/12 passed, 1 not tested, 0 failed.
