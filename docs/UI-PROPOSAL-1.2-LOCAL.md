# UI proposals for the remaining CTA 1.2.0 local packages (U1, U2, BR1, BR3, F2, #85)

Status: **proposal for owner review** (owner decision "Variant B", 2026-12-14). Nothing here is
implemented. Each package gets its own PR after approval, and visual acceptance of the working UI
remains a separate gate (DEVELOPMENT.md, UX principles).

Baseline: `main` `05ab281`. Requirements: `docs/PLAN-1.2-1.3.md` §2.1 (A-U2, A-U3, A-U4, A-R1,
A-R2, A-F3), decisions D-U1, D-U3, D-I1, D-I2, D-F4 (§2.4, §4.1), GUI review §2.5.

## 0. What already exists (reused, not rebuilt)

| Existing | Where | Used by |
|---|---|---|
| Manual order with ↑/↓ buttons, `moveAccount`, password session only | options account list, `options.js` `move()` | U1 ordering (A-U3 is already met for keyboard use) |
| Sort setting `manual` / `alpha` / `revalpha`, one shared `sortForView()` | `accounts.js`, popup and options | U1 favorites |
| Import preview table (`planImport` statuses), master password for a non-empty vault, append-only `commitAccounts` | General tab, "Import" | BR1, BR3 |
| Encrypted `cta-export` replacement with preview, one confirmation dialog, kept previous copy | General tab, "Restore" | BR3 |
| Popup height follows the account count up to 560 px; width fixed at 270 px; names end in "…" | `popup.css`, `rows.css` | U2 |

## 1. U1 — Favorites and ordering

**Proposal: one "pin to top" star in the options account list. The popup gets no new control.**

Options → 2FA-Einträge (password session):

```
 Konten
 ★ GitHub            ↑ ↓  Bearbeiten  Löschen
 ★ Nextcloud         ↑ ↓  Bearbeiten  Löschen
 ─────────────────────────────────────────────
 ☆ Amazon            ↑ ↓  Bearbeiten  Löschen
 ☆ Mastodon          ↑ ↓  Bearbeiten  Löschen
```

Popup (unchanged look; favorites simply come first):

```
 GitHub          123 456
 Nextcloud       654 321
 Amazon          111 222
 Mastodon        333 444
```

Rules:

1. **Favorites first, always.** `sortForView()` puts favorites in a first block, the rest in a
   second block. The existing sort setting applies **inside each block** (manual, A–Z, Z–A).
   No new setting, no favorites filter or tab (GUI review §2.5).
2. **Manual order inside a block.** ↑/↓ move an account within its block; at the block border the
   button is disabled. Starring an account moves it to the end of the favorites block;
   unstarring moves it to the top of the rest. The stored order stays one list, so the popup and the
   options page always show the same order (A-U3).
3. **No drag-and-drop** (D-U3 left it open). ↑/↓ already work with keyboard, mouse and touch, also
   on Android. Drag-and-drop would add code and a second interaction for the same result.
4. **Storage and authorization (D-U1 (a), S2 §10):** `favorite: true` is a vault field. Setting it is
   a vault write: password session only, through the existing write path, which rebuilds and signs
   `cv_store` (S2 R-5). In a biometric session the star is shown but disabled, like ↑/↓ today.
   `cta-export` carries the field; foreign formats cannot (loss case, D-I1 (c)).
5. **Star control:** a 24 px (desktop) / 48 px (Android) toggle button, `aria-pressed`, label
   "Als Favorit oben anzeigen: <Name>" in 8 languages.

**Owner choice U1-a:** should the popup show a mark for favorites?
- (1) **No mark** (recommended): the order alone shows it; nothing new in the popup.
- (2) A thin separator line between the two blocks.
- (3) A small muted ★ before the name (costs about 12 px of name width).

Tests: `sortForView` (blocks × 3 sort modes, search keeps the order), move at block borders,
biometric session refusal (backend and disabled UI), favorite survives lock, restart, update,
password change, export/restore, `cv_store` contains the flag (R-5).

## 2. U2 — Automatic popup width

Height is already automatic (it grows with the list up to 560 px, then scrolls). The remaining
problem is width: at 270 px long names and larger font sizes end in "…".

**Proposal: automatic width, no setting.**

- The popup measures the widest account name once when it opens and picks a width between
  **270 px (today's width, also the minimum)** and **360 px**. Accounts that fit today change
  nothing (principle 8).
- Longer names still end in "…" at 360 px. The full name stays available as the row tooltip and
  through the screen reader, as today.
- No width change while searching or while codes refresh (no jumping).
- Android: unchanged. The popup is a full-screen tab there; #101 already scales rows.
- R3.2 (resize with the mouse): browsers do not allow resizing extension popups. Documented as not
  possible; no workaround.
- A manual size setting is added **only** if the owner's visual review finds the automatic width
  insufficient (GUI review §2.5).

**Owner choice U2-a:** maximum width 360 px (recommended) or another value up to 400 px.

Tests: browser check with short, long and very long names at 12, 16 and 20 px font size (width,
no horizontal scrollbar, ellipsis); Android check unchanged.

## 3. BR1 + BR3 — One "Import and restore" area

Today the General tab has two separate sections: "Import" (plaintext files, append) and
"Restore" (encrypted export, replaces the whole vault). An encrypted backup can only replace.

**Proposal: one section "Import und Wiederherstellen" with one file field. CTA detects the file
type and shows only the matching path.**

```
 Import und Wiederherstellen
 [ Datei wählen … ]

 ── encrypted cta-export detected ──────────────────────
 Export-Passwort      [••••••••]
 Master-Passwort      [••••••••]
 [ Datei prüfen ]

 ── after the check: preview ───────────────────────────
 ☑ Name        Website        Status
 ☑ GitHub      github.com     neu
 ☐ Amazon      amazon.de      bereits vorhanden
 ☐ Bank        bank.example   Konflikt (andere Einstellungen)
 ☑ Mastodon    –              Name umbenannt: Mastodon (2)

 2 Konten werden hinzugefügt. Bestehende Konten bleiben unverändert.
 [ Ausgewählte hinzufügen ]  [ Abbrechen ]

 Stattdessen den ganzen Tresor durch diese Sicherung ersetzen …   ← small link
```

Rules:

1. **Default path is "add selected" (BR1).** Append-only through `commitAccounts`; existing accounts
   are never changed (D-I1). The preview has a checkbox per row and one "all/none" checkbox in the
   header. New and renamable rows start checked.
2. **Duplicates and conflicts** (D-I1): same normalized secret = "already present", not
   selectable. Same secret with a different algorithm, digits or period = "conflict", not
   selectable, never merged. Name clashes use the existing rename step.
3. **Authorization** (D-I2): export password and master password in one check, like the replace check
   today. Password session only (S2 §3). The decrypted payload stays in the background with the C5
   cache lifetime (dropped on apply, cancel, lock, expiry, password change, new session); the page
   sees names, sites and statuses only.
4. **Binding:** apply is bound to vault revision, file hash and the selected row IDs. A changed
   vault, a lock or another file needs a new check.
5. **Full replacement (BR3)** stays the existing, unchanged flow (preview of what is lost and gained,
   one confirmation dialog, kept previous copy). It is reached only by the small secondary link
   under the preview, never as the default. For an **empty vault** the link is not shown: adding all
   accounts is the restore.
6. **Plaintext files** (legacy, `cta-plain`, otpauth lists, Google migration) go through the same
   preview and now also get the checkboxes. No export password field is shown for them.
7. **"Previous vault" box** stays where it is, unchanged.
8. **Favorites from a `cta-export`** are kept on import; imported accounts are appended at the end of
   their block (D-I1 (c)).

Result: one file field instead of two, no new tab, no new permanent control. Section headings in
the General tab: Sprache, Verhalten, Import und Wiederherstellen, Export und Sicherung.

**Owner choice BR3-a:** confirm that "add selected" is the default for an encrypted backup and
"replace the whole vault" is the secondary link (recommended), or show two equal buttons.

Tests (#17 list): wrong export password, wrong master password, lock or expiry during PBKDF2,
concurrent write, stale preview, partial selection, 1,000-account limit, conflict rows not
selectable, empty-vault path, replacement path unchanged (§13.4/§13.4a regression), no secret in the
page, `cv_store` rebuilt (R-5). Browser checks on the CI matrix; synthetic data only.

## 4. F2 — Additional plaintext export format

**Recommendation: add exactly one format, a plain list of `otpauth://totp/…` links (one per line,
`.txt`).**

Reason:
- It is the common exchange format of TOTP apps. CTA itself already imports it (F1, #109), so the
  round trip can be tested within CTA.
- It is CTA's only lossless way to move accounts to another authenticator. `cta-plain` and the legacy
  `totp.json` are read by CTA only. This gives users an exit without lock-in.
- Small change: a fourth option in the existing export kind choice. It uses the existing plaintext
  path (fresh master password, warning, confirmation checkbox) and no new permission.
- Loss cases, named in the warning and in the docs: `favorite`, order and the site URL are not part
  of the link format.

Not recommended: Aegis JSON, 2FAS JSON, any encrypted foreign export, QR export (D-F4). Which
third-party apps import the link list is **not verified** in this proposal; the F2 PR documents it
per app with a synthetic file before the format is called compatible.

Alternative: close R4.3 without implementation. Then export stays at `cta-export`, `cta-plain` and
legacy, and users have no lossless path to another app.

**Owner choice F2-a:** add the otpauth link list (recommended), or close R4.3.

## 5. #85 — Escape in the screen-region selection

The owner decided on 2026-12-10: after cancelling, return to the originating view, which is option
(b), "close the tab and return to the source page". This is not implemented yet. There is no
separate 1.1.1 release, so the fix goes into 1.2.0.

Proposal: if the options tab was opened only for this scan (it carries the scan start in its
address), Escape closes the tab, and the browser shows the source page again. Nothing is imported.
If the user opened the options page themselves, it stays open with today's status "capture
cancelled". Android has no screen-region selection, so nothing changes there. No new UI; no visual
approval is needed beyond the RC run.

## 6. Order and size

| Order | PR | Size | Gate before merge |
|---|---|---|---|
| 1 | #85 Escape | small | CI; qr-screen Escape check extended |
| 2 | U1 favorites | small to medium | CI; owner choice U1-a; RC visual acceptance |
| 3 | U2 automatic width | small | CI; owner choice U2-a; owner visual review |
| 4 | F2 link list (if approved) | small | CI; round-trip and loss tests |
| 5 | BR1 + BR3 one area | large | CI; full #17 test list; owner visual review |

Security boundaries for all: no new permission, no network, no change to the vault format beyond
the approved `favorite` field, all writes password-level and `cv_store`-consistent, 8 locales
(AI translations labelled as such).
