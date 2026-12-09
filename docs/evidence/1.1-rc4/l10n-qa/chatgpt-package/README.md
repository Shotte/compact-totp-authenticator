# Independent review package for ChatGPT (or any other reviewer)

This folder is **self-contained and unprimed**. It holds only the source strings, the
translations and the UI context. It contains **no** findings or proposals from Claude's
reviews, so the reviewer is not anchored on them. Give the reviewer only this folder.

| File | Content |
|---|---|
| `messages.json` | all 334 keys. For each key: `security_relevant`, `ui_context` (where the text appears; the heading part is approximate), `placeholders`, `placeholder_meaning`, and the text in en (source), de (owner-approved reference), fr, es, it, pt_BR, nl and pl |
| `<locale>.csv` | the same per locale: key, security_relevant, ui_context, placeholders, en, de, locale text (UTF-8 with BOM) |

Source: the CTA RC4 tree `f91fe1c` (`src/_locales`), generated on 2026-12-09.

## Prompt to paste (with the files attached)

```text
You are reviewing the user-interface translations of "Compact TOTP Authenticator" (CTA), an
open-source browser extension (Firefox desktop/Android, Chrome, Edge) that shows TOTP one-time
codes from an encrypted vault.

Attached: messages.json (all 334 message keys with UI context and the texts in en, de, fr, es,
it, pt_BR, nl, pl) and one CSV per locale with the same content.

Facts about the product that the texts must respect:
- The master password encrypts the vault. It cannot be recovered; there is no cloud, sync or
  password reset.
- The export password protects an encrypted backup file and is different from the master
  password.
- Restoring from a backup REPLACES the vault. Exactly one previous vault state is kept as an
  encrypted copy; an older kept copy is discarded. Changing the master password deletes the kept
  copy (the user must confirm this).
- "Screen capture" takes ONE still image of the visible part of the current browser tab when the
  user chooses it in the popup, decodes a QR code on the device and discards the image. It never
  records the screen, video or other apps.
- The idle lock is optional; whether merely locking the operating-system screen is detected
  depends on the browser. The normal auto-lock time always applies.
- An unencrypted export contains the secrets in plain text and must be deleted after use.

Task: for EACH locale (fr, es, it, pt_BR, nl, pl; and en/de for clarity and correct references
to real UI labels), review EVERY key against the English source, the German reference and the
UI context. Judge: semantic accuracy, naturalness, grammar/spelling/punctuation and typography,
consistent terminology, user-friendliness, security and privacy implications, data-loss and
recovery warnings (never weakened, no recovery/cloud implied), master-vs-export-password
distinction, placeholder integrity ($NAME$, $1 must stay) and grammatical use, consistency
between related screens. Strictest scrutiny for keys with security_relevant = true.

Report per locale:
1. number of keys reviewed;
2. a table of findings: key | class (defect = objective error; probable; style = subjective) |
   severity (high = could mislead about security or irreversible data loss; medium; low) |
   current text | proposed full text | reason | confidence;
3. whether any finding is a release blocker in the sense "materially incorrect security
   claim, misleading irreversible-data-loss warning, or wording that creates a demonstrable risk
   of unsafe operation";
4. a short overall judgement.

Do not propose text that weakens a warning or describes a function that does not exist. Say
clearly that this is an AI review, not a native-speaker certification.
```

## How to use the result

- Compare it with the Claude passes in `../README.md` and `../findings-merged.json` **after** the
  independent review, not before.
- A **release blocker** (security or data-loss) found by any reviewer goes to the owner at once.
- All other findings feed the 1.1.1 translation issue.
