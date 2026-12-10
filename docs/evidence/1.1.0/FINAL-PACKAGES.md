# CTA 1.1.0: final packages (2026-12-09)

**Status (2026-12-09): published on AMO, listed, for Firefox desktop and Android** (§ "AMO listed
result" below). NOT tagged; no GitHub release; Chrome Web Store and Edge are not submitted. Each
further publication step needs a separate owner approval (PLAN-WP8-RC-1.1.0.md §9).

## Source

| Item | Value |
|---|---|
| Merges | #92 → `7f1f7a1` (RC4 evidence); #88 → `b961368904bf3c5ab253078fd1f9ca551b4ed0f4` (release 1.1.0) |
| Release commit | `b961368` (`main`) |
| `src/` tree | `a818067fe5ba1ba430bb6a07d0c8efb6fb0b3a05` |
| Manifest | version `1.1.0`; ID `{f587432b-b553-483e-b08d-4feac6378113}`; permissions `storage`, `alarms`, `activeTab`; optional `idle`; no host permissions; no `update_url`; `strict_min_version` 140.0, Android 142.0 |
| Accepted candidate | RC4 `1.0.93`, signed unlisted, SHA-256 `43ae35f8…d949` (unchanged), [RC4.md](../1.1-rc4/RC4.md) |

## Build (PLAN-WP8 §8), worktree `C:\Workspace\_cta-release-1.1.0` detached at `b961368`, clean

`npm ci --ignore-scripts`; `npm test` 355/355; then, **twice**:
- `release:source --version 1.1.0 --no-update-url --channel listed` (build only; nothing signed);
- `build-targets all --zip`.

Both runs gave identical hashes.

| Artifact | Purpose | SHA-256 |
|---|---|---|
| `dist/signing/1.1.0/source/` (49 files) | AMO **listed** upload source (`web-ext sign --channel listed`) | file list [release-1.1.0.SHA256SUMS](release-1.1.0.SHA256SUMS); the list itself `ae64b64039f3c2c7173ebc0158251194616b6e6266431199bbac17969d7a79bc` |
| `dist/signing/1.1.0/release-source.json` | provenance: commit `b961368`, tree `a818067`, channel listed, no uncommitted changes | [copy](release-1.1.0.release-source.json) |
| `dist/targets/chromium.zip` (951,502 bytes) = `dist/candidate/1.1.0-chromium.zip` | Chrome Web Store / Edge Add-ons upload (when approved) | `087a8fa891eec129d7462fd872639edea40b30819a81e4cc1ebdec02aa288992` |
| `dist/targets/firefox.zip` (940,314 bytes) | unsigned Firefox package, reference only; **AMO signs the source directory, not this ZIP** | `6ef9c7b155d4d2489cb160e7dc1eb87f63177c0c0db9065eb7d9516af7c1d692` |
| `dist/targets/android.zip` (940,508 bytes) | unsigned Android package, reference only (AMO serves one XPI to desktop and Android) | `203bad1c087717f169058c586283fe1316a9130165b40bca99dc2568f1b00945` |

## Gates on the final source

| Gate | Result |
|---|---|
| `compare-release` RC4 source → 1.1.0 source | **EQUIVALENT**: 49 files identical, manifest only 1.0.93 → 1.1.0 |
| `compare-release` RC4 Chromium → 1.1.0 Chromium | **EQUIVALENT**: 53 files identical, manifest only 1.0.0 → 1.1.0 |
| `check-release` (source / Chromium) | 29/29 / 32/32 |
| `lint` on the release source | 0 errors, 0 warnings, 0 notices |
| `sha256sum -c` against SHA256SUMS | 49/49 |
| `main` CI after the merge | see the PR that adds this file |

## AMO listed publication: exact procedure (owner; NOT authorized yet)

AMO signs each version number only once, so 1.1.0 can be submitted once.

```powershell
Set-Location C:\Workspace\_cta-release-1.1.0
git fetch origin
git checkout --detach b961368904bf3c5ab253078fd1f9ca551b4ed0f4
(Get-FileHash dist\signing\1.1.0\SHA256SUMS -Algorithm SHA256).Hash   # must be AE64B640…9BC
# 1. Credentials only in this session's environment (never in a file, never on the command line):
$env:WEB_EXT_API_KEY    = Read-Host "AMO JWT issuer"
$env:WEB_EXT_API_SECRET = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR((Read-Host "AMO JWT secret" -AsSecureString)))
try {
  # 2. Read-only AMO check (uses the credentials): exit 0 = 1.1.0 is free; 1 = used; 2 = inconclusive -> stop
  node scripts/amo-versions.mjs 1.1.0
  if ($LASTEXITCODE -ne 0) { throw "AMO version check did not pass (exit $LASTEXITCODE)" }
  # 3. PUBLIC SUBMISSION (listed). Only with the owner's explicit release approval:
  npx web-ext sign --channel listed --source-dir dist/signing/1.1.0/source --artifacts-dir dist/signing/1.1.0/signed
} finally { Remove-Item Env:WEB_EXT_API_KEY, Env:WEB_EXT_API_SECRET -ErrorAction SilentlyContinue }
```

**In the AMO Developer Hub,** for version 1.1.0:
- enable **Firefox** and **Firefox for Android**;
- paste the release notes from `docs/AMO-LISTING.md` ("Release notes", de and en);
- paste the reviewer notes from the same file.

The listing description and screenshots there are the 1.1.0 texts.

**After AMO approval:**
1. Download the listed XPI.
2. Run `node scripts/verify-signed.mjs <XPI> dist/signing/1.1.0`; it must report 6/6.
3. Record the SHA-256.

**GitHub release** (separate approval, after AMO approval):
- tag `v1.1.0` on `b961368`;
- attach the AMO-signed XPI and `chromium.zip`;
- attach `SHA256SUMS`, with the XPI hash added after signing;
- release text: `docs/RELEASE-NOTES-1.1.0.md`, with the release date filled in.

Edge Add-ons and the Chrome Web Store are separate decisions. Chrome also needs the account steps
in `docs/store/CHROMIUM-LISTING.md` A-2…A-5 and screenshots.

## AMO listed result (2026-12-09)

**Submission:** owner-authorized; run by the owner with their own credentials.
- `web-ext sign --channel listed` with `--approval-timeout 0`: exit code 0. web-ext did not wait
  for approval and did not download anything.
- AMO version ID **6833922**, `.amo-upload-uuid` channel `listed`.
- Submitted once; nothing was resubmitted.

**AMO state** (public AMO API v5, read without credentials on 2026-12-09):

| Item | Value |
|---|---|
| Add-on status | `public` |
| Current public version | **1.1.0** (version 6833922, channel `listed`) |
| File | id 5377971, status `public`, created 2026-12-09T21:42:55Z, 301,415 bytes |
| AMO file hash | `sha256:b74ab3a470de73b31cd941e1ed30b4ad595b207f7a8d0c7278d2e3b868c6f778` |
| Compatibility | `firefox` 140.0 – \*; `android` 142.0 – \* |
| License | MIT |

**Signed XPI:**
- Downloaded from the public AMO file URL to
  `dist/signing/1.1.0/signed/compact_totp_authenticator-1.1.0.xpi`.
- `node scripts/verify-signed.mjs … dist/signing/1.1.0`: **6/6 OK**.
  - All 49 prepared files are present and byte-identical.
  - The only extra files are the AMO signature files (`META-INF/mozilla.rsa`, `META-INF/cose.sig`).
  - ID `{f587432b-b553-483e-b08d-4feac6378113}`; version 1.1.0; no `update_url`.
  - Source commit `b961368`.
- **SHA-256 `b74ab3a470de73b31cd941e1ed30b4ad595b207f7a8d0c7278d2e3b868c6f778`**, equal to the
  AMO file hash.

**Owner confirmation (Developer Hub screenshot, 2026-12-09):** version 1.1.0 **Approved**, validation 0 errors and 0 warnings, listing **Visible**.

**Availability, checked separately (public API with `?app=`):**
- `firefox`: current 1.1.0, file public, min 140.0;
- `android`: current 1.1.0, file public, min 142.0.

Both listing pages (`/firefox/addon/…`, `/android/addon/…`) return HTTP 200. A second download gives the same SHA-256. The signed manifest has:
- permissions `storage`, `alarms`, `activeTab`, optional `idle`;
- no host permissions and no `update_url`;
- `data_collection_permissions` none.

GitHub release information (not published): [GITHUB-RELEASE-DRAFT.md](GITHUB-RELEASE-DRAFT.md).

**Listing update by the owner (Developer Hub), re-checked with the public API on 2026-12-09:**

| Item | State |
|---|---|
| Summary and description (de, en-US) | **updated to 1.1.0.** The old line "Firefox for Android is not supported" is gone; QR import and the eight languages are mentioned |
| Release notes of version 1.1.0 | **set** (de, en-US) |
| Screenshots | 4 images, 1280×800. Whether they were replaced by the 1.1 images (`docs/amo/screenshots/`) cannot be told from the API (not verified) |
| Privacy policy | none set (`has_privacy_policy` false). Optional, because data collection is "none" |

Next steps, each separately authorized:
- GitHub tag `v1.1.0` on `b961368` and a GitHub release with this signed XPI;
- Edge Add-ons;
- Chrome Web Store.

## Chrome Web Store submission (2026-12-09)

Owner-authorized and done by the owner in the Chrome Web Store developer dashboard.

| Item | Value |
|---|---|
| Status | **submitted, pending review.** Dashboard message: "Extension submitted for review." Not yet public |
| Publication | **automatic after a successful review**, explicitly selected and authorized by the owner (no deferred publishing) |
| Package | `C:\Workspace\_cta-release-1.1.0\dist\targets\chromium.zip`, 951,502 bytes, SHA-256 `087a8fa891eec129d7462fd872639edea40b30819a81e4cc1ebdec02aa288992` (built from `main` `b961368`, tree `a818067`; `compare-release` RC4 → 1.1.0 EQUIVALENT). Uploaded once |
| Chrome Web Store item ID | **not yet recorded**. Google assigns it when the item is created; it appears in the dashboard URL and on the item page |
| Status check | owner: Developer Dashboard → item → Status. Public check once published: `https://chromewebstore.google.com/detail/<item-id>` (HTTP 200 and version 1.1.0). There is no unauthenticated way to read the pending review status |

Edge Add-ons: see the next section (issue #98). GitHub tag and release: not
authorized.

## Microsoft Edge Add-ons submission (2026-12-10)

Owner-authorized and done by the owner in Partner Center.

| Item | Value |
|---|---|
| Status | **submitted, under review** ("Wird geprüft"); Microsoft gives feedback within seven business days. Not yet public |
| Publication | Microsoft may publish automatically after a successful certification; the owner explicitly authorized this |
| Edge Store ID | `0RDC9CDXL95` |
| Package | the same `chromium.zip` as for Chrome, SHA-256 `087a8fa891eec129d7462fd872639edea40b30819a81e4cc1ebdec02aa288992`, unchanged |
| Store listings | all 8 package languages complete. An earlier grey Store listings step (after 6 languages were removed) was resolved by restoring them, as in microsoft/MicrosoftEdge-Extensions#944 (issue #98) |

Status on 2026-12-10:
- AMO: public.
- Chrome Web Store: under review (#97).
- Edge Add-ons: under review (#98).
- GitHub tag and release: not authorized.
