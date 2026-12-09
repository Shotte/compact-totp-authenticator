# Native-speaker review package: fr, es, it, pt-BR, nl, pl (RC3 `1.0.92`)

**Status: not reviewed.** No native-speaker or professional review has taken place. These six
locales are machine-drafted (see `docs/evidence/1.1-c/TRANSLATION-REVIEW.md`).

## Files

There is one tab-separated file per locale. Each has 334 rows, one per message key of
`src/_locales/en/messages.json` (RC3 source `0a7c7b2`).

| Column | Meaning |
|---|---|
| `key` | message key |
| `security_relevant` | `yes` when the key or the English text concerns passwords, the vault, export, restore, replace, delete, lock or secrets (131 keys). Review these first |
| `used_in` | the source files that use the key. "built at runtime" means the code composes the key name, for example `reason_*` |
| `en (source meaning)` | the canonical English text, which is the meaning to keep |
| `de (approved reference)` | the German text, owner-approved and device-tested. It is the reference for length and tone |
| `<locale> (to review)` | the text shipped in RC3 |
| `reviewer_verdict` | for the reviewer: `ok`, `change` or `question` |
| `reviewer_suggestion` | for the reviewer: the corrected text, or the question |

`$NAME$`, `$1` and similar tokens are placeholders. Keep them unchanged; the automated checks reject
any change to them.

## Checklist for each reviewer

1. **Security meaning** (all `security_relevant = yes` rows):
   - no suggestion of password recovery, cloud or sync;
   - no warning weakened;
   - the master password and the export password are clearly different.
2. **Terminology:** one consistent word for each of master password, vault, entry/account, secret
   key, encrypted backup, export password, duplicate and auto-lock. The proposed terms are in
   `TRANSLATION-REVIEW.md` ("Points for native-speaker review").
3. **Tone and register:** consistent within the locale (for example, imperative buttons).
4. **Length:** buttons and tab names not much longer than German. A longer text needs a layout
   check.
5. **The three RC3 messages:** `exportDone`, `exportPlainDone`, `idleLockNote` (changed in RC3).
6. **Store texts:** the matching section of `docs/store/STORE-DESCRIPTIONS-1.1.md`.

Return the filled file. Every accepted change goes into a PR. After the release, a wording change
means a new version; RC3 stays as it is.

## How the files were made

They were generated from `src/_locales/*/messages.json` on 2026-12-09 by a one-off script, which
is not kept in the repository. The `used_in` column comes from a text search of `src/` (without
`vendor/`).
