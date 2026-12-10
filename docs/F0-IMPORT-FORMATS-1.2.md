# F0: import format assessment for 1.2.0 (#105)

Status: assessment for the owner, written 2026-12-10 with the F1 implementation (PR "feat/import-formats").
Scope: the import side of R4.2 and the import-relevant part of BR0 (D-I1, D-I2). Export (R4.3, F2)
is out of scope (D-F4: no export change in this PR). Facts that were not checked against a primary
source are marked **to verify**.

Owner decisions applied (2026-12-10): D-F1 (otpauth URI lists and Google Authenticator migration
first; Aegis/2FAS only after interoperability validation), D-F2 (plaintext allowed with warning, no
encrypted foreign formats now), D-F3 (strict limits, hand-written minimal protobuf decoder, no new
dependency), D-F4 (no export change), D-I1, D-I2, D-P1 (no new permission, no network).

## 1. Existing import pipeline (1.1.0)

| Part | Where | What it does |
|---|---|---|
| Size and count limits | `src/lib/legacy.js` | `MAX_IMPORT_BYTES` = 1,000,000 characters, `MAX_IMPORT_ENTRIES` = 1,000. The page also refuses a larger `File` before reading it (`options.js`), the background refuses larger text in `ARGS` (`service.js`). |
| Parser | `parseLegacy` (`legacy.js`) | Detects `cta-plain` v1, legacy `otp_list` and the pre-1.0.4 flat map. Returns raw entries, or `ImportError("malformed:<reason>")` for the whole file. |
| Plan | `planImport` (`legacy.js`) | Validates each entry with `addAccount` (same rules as manual entry, shared secret policy §13.6), assigns `new` / `name-conflict` / `needs-name` / `duplicate` / `invalid` (+ `reason`). Duplicate = same normalized secret as an existing account or an earlier row. Returns preview rows without secrets and, separately, the candidates. |
| Preview | `importPreview` (`service.js`) | Needs a session; returns rows, counts, vault revision and SHA-256 of the text; stores only the binding (`pendingImport`), never the text. |
| Apply | `importApply` (`service.js`) | `authorizeSensitive(masterPassword)` first (fresh master password, always), then binding, hash, revision, re-read, one `commitAccounts` append. Existing accounts are never changed. |
| UI | `options.html` / `options.js` import section | File input → preview table (status and localized reason per row) → master password → apply; skipped rows listed with reasons after the apply; success text tells the user to delete the unencrypted file. |
| Single URI / QR | `src/lib/otpauth.js`, `src/options/qr-import.js` | `parseOtpauth`: `otpauth://totp` only, `MAX_URI_LENGTH` = 2048, HOTP refused (`otpauth-hotp`), `otpauth-migration` refused (`otpauth-migration`). One account per scan, its own preview and `addAccount`. Since 1.2 a scanned `otpauth-migration` QR code is routed to the import preview before `parseOtpauth` runs (§3.1). |

### D-I1 and D-I2 against the pipeline

- **Append-only, no silent overwrite:** met. Rows are appended in one commit; duplicates and invalid
  rows are skipped and listed with reasons before and after the apply.
- **Duplicate detection:** met for "same secret". Gap (D-I1 (a)): the import treats the same secret
  with a *different* algorithm, digits or period as `duplicate` (skipped), while manual entry
  (`findDuplicate`) treats only the full configuration as a duplicate. The outcome (skipped, never
  merged) matches the D-I1 recommendation, but the row is labelled "duplicate", not "conflict".
  Recommendation: keep the behaviour; relabel only if BR1 introduces a distinct conflict status.
- **Visible name conflicts:** met (`name-conflict` rows are imported and shown; `needs-name` rows
  get an editable generated name).
- **Selective import (per-account selection):** **not** in the pipeline today. It is BR1 (#17) and
  shared with F1; F1 does not add it.
- **D-I2 fresh master password:** met. `importApply` calls `authorizeSensitive` on every apply,
  also for an empty vault (stricter than "non-empty vault"). Tested in `test/import-auth.test.mjs`
  and, for the new formats, in `test/import-formats.test.mjs`.

## 2. otpauth URI list

- **Format:** a text file with one `otpauth://totp/<label>?secret=…` per line (Key Uri Format, as
  emitted by many apps and by `otpauth` exports). Not a formal standard beyond the Key Uri Format
  page; no header, no version.
- **Detection:** the first non-blank line (BOM ignored) starts with `otpauth:` or
  `otpauth-migration:` (case-insensitive). JSON files start with `{`, so there is no ambiguity.
- **Parsing:** each non-blank, trimmed line goes through the existing `parseOtpauth` with its limits
  (`MAX_URI_LENGTH`, HOTP refused, algorithm SHA1/SHA256/SHA512, digits 6–8, period 10–300).
  Issuer and label combine to "Issuer (account)" exactly as for a single scanned link (shared
  helper `labelName`). A failing line becomes an `invalid` row with the parser's reason; a foreign
  line is `otpauth-scheme`. Nothing is dropped silently.
- **Limits:** whole text ≤ `MAX_IMPORT_BYTES`; parsing stops after `MAX_IMPORT_ENTRIES` + 1 entries
  and refuses the file (`too-many`).
- **Loss cases:** `image`, `color` and other non-standard parameters are ignored. URL field stays
  empty (the format has none).

## 3. Google Authenticator migration (`otpauth-migration://offline?data=…`)

- **Source:** Google publishes no specification. The schema below is the widely used
  reverse-engineered one; it matches `google_auth.proto` in the Aegis repository
  (`app/src/main/proto/google_auth.proto`, checked 2026-12-10). Only field numbers and enum values
  were taken (facts, no code; Aegis is GPL-3.0).

  ```
  MigrationPayload { repeated OtpParameters otp_parameters = 1; int32 version = 2;
    int32 batch_size = 3; optional int32 batch_index = 4; int32 batch_id = 5; }
  OtpParameters { bytes secret = 1; string name = 2; string issuer = 3;
    Algorithm algorithm = 4 (0 unspecified, 1 SHA1, 2 SHA256, 3 SHA512, 4 MD5);
    DigitCount digits = 5 (0 unspecified, 1 six, 2 eight);
    OtpType type = 6 (0 unspecified, 1 HOTP, 2 TOTP); int64 counter = 7; }
  ```
- **Transport:** the app shows one or more QR codes ("batches"); each encodes one URI whose `data`
  parameter is standard Base64 of the payload, URL-encoded. Several batches = several URIs, one per
  line in a text file. An unescaped `+` (decoded as a space by `URLSearchParams`) is restored.
- **Mapping:** secret bytes → Base32 → normal secret validation; `name` is the label
  ("Issuer:account" or "account"), `issuer` overrides the label issuer, same display-name rule as
  §2; period is always 30 s (the format has no period field). `algorithm` 0 → SHA-1 and `digits`
  0 → 6, as proto3 omits default values and the Key Uri Format defaults are the same (**to verify**
  whether Google ever emits 0; observed exports use explicit values).
- **Refused per entry, with reason:** HOTP (`otpauth-hotp`), unspecified or unknown type
  (`otpauth-format`, never guessed), MD5 or unknown algorithm (`algorithm`), unknown digit count
  (`digits`), empty secret (`secret-format`).
- **Decoder (D-F3):** hand-written in `src/lib/import-formats.js`, no dependency.
  - Migration URI ≤ `MAX_MIGRATION_URI_LENGTH` (4096, measurement in §3.2), so the payload is at
    most about 3 KB. Ordinary `otpauth://` URIs keep `MAX_URI_LENGTH` (2048).
  - At most `MAX_MIGRATION_ACCOUNTS` (100) accounts per URI (`otpauth-size` above); secret
    ≤ 128 bytes, name and issuer ≤ 512 bytes each (`otpauth-format` above).
  - Varints at most 10 bytes, the 10th byte ≤ 1; lengths checked against the remaining bytes.
  - Exactly two message levels (payload → OtpParameters), no generic recursion.
  - Known fields with a wrong wire type, group wire types (3/4), invalid wire types (6/7), field
    number 0, truncated input and invalid UTF-8 refuse the whole URI (one `invalid` row,
    `otpauth-format`). Unknown fields of valid wire types are skipped.
  - `version` and batch id are read for structure only; `batch_size` and `batch_index` only for
    the batch position shown after a scan. Batches are imported independently (re-importing a
    batch only yields duplicates).
- **Risks:**
  - Undocumented format: Google can change it without notice. Mitigation: refuse what is not
    understood, never guess a parameter.
  - Interoperability: real Google exports were not measured (synthetic payloads only, §3.2).
    A URI above 4096 characters is refused with `otpauth-size`, never truncated.

### 3.1 Scanning the export QR codes (owner decision 2026-12-10)

Google Authenticator shows the export only as QR codes, so the existing QR scanner accepts them.
No new scanner entry, button, section or permission:

- Every scan route (live camera, screen region, photo, image file, pasted link, and the Android
  popup's held link via `#scan=held`) ends in `fromText` (`src/options/qr-import.js`). A text that
  starts with `otpauth-migration:` (`isMigrationUri`, `src/lib/otpauth.js`) goes to the existing
  import preview (`previewScanned` → `previewImport` in `src/options/options.js`) on the General
  tab; any other text takes the unchanged single-account path. The Android popup's photo/image
  decode lets a migration link through to `scanHold` instead of refusing it.
- The preview, duplicate detection (D-I1), name conflicts, skipped rows with reasons, the fresh
  master password on every apply (D-I2), the binding and the hash check are the file import's
  own. The page passes the decoded text as a `Blob` where a file import passes the `File`, so the
  apply re-reads identical text. The `Blob` is dropped on apply, cancel, the next preview, a lock
  and with the page, like a scanned single account (SECURITY.md §14, §15).
- **Batches:** each QR code is a self-contained payload and is previewed and applied on its own.
  When `batch_size` > 1 the status line says "QR code 2 of 3" and asks to scan the next code
  (strings `importScanned`, `importScannedBatch`). CTA does not track which batches were already
  imported; a repeated batch only yields duplicate rows.
- The paste field for links accepts 4096 characters (was 2048), so a pasted migration link is not
  cut off; an ordinary link above 2048 is still refused by `parseOtpauth` (`otpauth-size`).

### 3.2 URI length measurement and limit decision

Synthetic payloads built like Google's (secret, name, issuer, algorithm SHA-1, digits six, type
TOTP per account, plus version, batch size, index and id), measured as protobuf bytes, standard
Base64 and the full `otpauth-migration://offline?data=<encodeURIComponent(Base64)>` URI. Script:
the test encoder in `test/import-formats.test.mjs`; random secret bytes.

| Payload | protobuf bytes | Base64 chars | URI chars |
|---|---:|---:|---:|
| 10 accounts, typical (name 20, issuer 10, secret 10 B) | 662 | 884 | 925 |
| 10 accounts, secret 20 B, name 30, issuer 15 | 962 | 1284 | 1319 |
| 10 accounts, secret 32 B, name 64, no issuer | 1112 | 1484 | 1519 |
| 5 accounts, secret 32 B, name "issuer:name" (129), issuer 64 | 1217 | 1624 | 1659 |
| 7 accounts, secret 32 B, name "issuer:name" (129), issuer 64 | 1699 | 2268 | 2305 |
| 10 accounts, secret 32 B, name "issuer:name" (129), issuer 64 | 2422 | 3232 | 3269 |
| 1 account, secret 32 B, name "issuer:name" (129), issuer 64 | 253 | 340 | 377 |

- A QR code holds at most 2953 bytes (version 40, error correction L, byte mode). Any single
  export QR code is therefore at most 2953 characters; the 10-account worst case above (3269)
  cannot be one QR code, so Google must split it into more batches (**to verify** how Google
  sizes batches; the "about 10 accounts per QR code" figure is not confirmed from a primary
  source).
- Legitimate single QR codes between 2049 and 2953 characters exist (7 long accounts: 2305), so
  the 2048 limit would refuse real exports. **Decision:** a separate `MAX_MIGRATION_URI_LENGTH`
  of 4096 for migration URIs, which covers the QR maximum with headroom for text files; ordinary
  `otpauth://` URIs keep 2048. The decoder stays bounded by that size plus the account and field
  limits in §3. Test: "migration limit: 7 accounts …" in `test/import-formats.test.mjs`.

## 4. Aegis and 2FAS (assessment only, not implemented)

| | Aegis | 2FAS |
|---|---|---|
| Public description | `docs/vault.md` in the Aegis repository (checked 2026-12-10): `{version: 1, header: {slots, params}, db}`; content `version` 3 with `entries` and `groups` | No published format specification found; the structure is visible only in the open-source apps (**to verify**) |
| Plaintext variant | `header.slots`/`params` null, `db` a JSON object | `services` array in a `.2fas` JSON file (**to verify** field names, `schemaVersion`) |
| Encrypted variant | AES-256-GCM; master key wrapped in slots; password slots use **scrypt** (N=2^15, r=8, p=1), not in WebCrypto | `servicesEncrypted` with PBKDF2-SHA256 and AES-GCM (**to verify** iterations and encoding); WebCrypto could do it |
| Entry types | `totp`, `hotp`, `steam`, `motp`, `yandex` (only `totp` with SHA1/256/512 maps to CTA) | TOTP, HOTP, Steam (**to verify**) |
| Licence of reference code | GPL-3.0 (do not copy; field-level facts only) | GPL-3.0 (**to verify**) |

**Recommendation:**
- **Aegis plaintext**: a good next candidate. The format is publicly described and versioned. It
  needs, before implementation:
  - synthetic fixtures generated by a real Aegis export of synthetic accounts, with the app version
    recorded;
  - a pinned `version`/`db.version` allow-list;
  - per-entry refusal of non-TOTP types;
  - tests for `groups`, icons and notes being ignored.
- **Aegis encrypted**: not recommended for 1.2.0 (scrypt means new third-party code and
  attacker-chosen cost parameters; D-F2).
- **2FAS** (plain and encrypted): not recommended until a stable public format description exists
  or the owner accepts app-source-derived documentation. Interoperability validation would need
  exports from the current Android and iOS apps with synthetic accounts, the schema version range,
  and confirmation of the encryption parameters.
- Users of both apps can already import today if the app exports `otpauth://` links: Aegis can
  export a URI list; 2FAS export of URI lists is **to verify**.

## 5. Threat delta of F1

- New untrusted-input parser (protobuf) in the background. Bounded by the URI limit and
  the strict checks above, pure, no dynamic code, malformed-input tests.
- Plaintext secrets in a user-chosen file: same exposure as the existing `cta-plain` and
  `totp.json` imports. The existing post-import notice ("delete the unencrypted file now") covers
  it (D-F2); no new warning text.
- No new permission, no network, no new storage (D-P1). File handling, binding, hash and master
  password check are unchanged.

## 6. Follow-ups (not in F1)

- Migration QR scanning: done in 1.2 (§3.1). Not tested on a real Google Authenticator export or
  on devices (synthetic payloads and unit tests only).
- `reason_otpauth_migration` ("not supported yet") is no longer reachable from the QR scanner;
  `parseOtpauth` still throws it for direct callers. Rewording or removing it is left open.
- Per-account selection (BR1, #17) applies to the new formats automatically once it lands.
- After S3 (#108): the import write path must rebuild `cv_store` (S2 R-5); no format-specific work.
- Aegis plaintext after interoperability validation (§4).
