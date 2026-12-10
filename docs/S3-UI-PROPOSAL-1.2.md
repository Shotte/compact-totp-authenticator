# S3 part B: UI proposal for biometric unlocking (CTA 1.2.0)

**Status: proposal for owner visual acceptance (UX gate, `docs/DEVELOPMENT.md`). Not implemented.**
It covers the UI of the approved architecture (`docs/S2-ARCHITECTURE-1.2.md`, D-B4 separate unlock
tab). The background core is PR #108. German UI texts are shown as they would appear; every text
also exists in the other 7 locales.

## Principles applied

- **Users who never enable biometrics see no change.** There is no new button, no new tab and no
  permission prompt.
- **No new popup control in daily use.** The only addition, in the locked view, appears only after
  enrolment.
- **One setting**, placed in the existing lock section of the General tab, next to auto-lock and
  idle lock. There is no new tab.
- **Automatic behaviour instead of options.** There is no setting for "as of" notices, prompt order
  or camera of the authenticator. Unsupported browsers hide the setting (G-S3-6).

## 1. Popup, locked, biometrics enabled

Today's locked view plus one button above the password field. Without enrolment, or on a
browser without validated PRF, it looks exactly like 1.1.

```
┌──────────────────────────────┐
│  🔒 Compact TOTP             │
│                              │
│  [ 👆 Mit Biometrie öffnen ] │   ← only after enrolment
│  ───────── oder ─────────    │
│  Master-Passwort             │
│  [••••••••••••        ]      │
│  [      Entsperren      ]    │
└──────────────────────────────┘
```

- **Desktop:** the button opens a small CTA tab, which starts the browser's passkey prompt at once
  (Windows Hello, Touch ID or a security key). The tab exists because Firefox closes the popup
  during WebAuthn (bug 2026687). After success the tab closes itself. Where the browser allows it
  (`action.openPopup`), the popup reopens; otherwise the user opens it again with one click.
- **Android:** the popup is a full page, so the button moves to the unlock page and the
  fingerprint prompt appears. No extra tab is visible.
- **Cancel or failure:** the user returns to this view with one line, for example
  "Biometrie nicht verfügbar – bitte mit dem Passwort entsperren." Nothing is retried
  automatically.

## 2. Popup, biometric session (codes only)

The same compact list with the same click-to-copy behaviour. One quiet footer line explains the
mode and the age of the data, with no extra button:

```
┌──────────────────────────────┐
│ GitHub (alice)       123 456 │
│ Bäckerei Müller      654 321 │
│ Łódź Bank            111 222 │
│ ...                          │
├──────────────────────────────┤
│ Nur Codes · Stand 10.12. 14:32  🔍 📷 🔒 ⚙ │
└──────────────────────────────┘
```

- **Footer icons stay where they are.**
  - Scan (📷) and Settings (⚙) open the options page, which asks for the master password first:
    "Dafür ist das Master-Passwort nötig."
  - Entering the password there turns the session into a full session (step-up, A-B4).
- **"Stand" shows the time of the last change made with the password session.** It is always shown
  in this mode, because the biometric session cannot check freshness (S2 §6).

## 3. Settings → General → lock section

One checkbox below the idle lock, with one explanatory sentence. It is hidden on browsers without
validated support.

```
Automatisch sperren nach [15] Minuten
[ ] Auch sperren, wenn der Computer inaktiv ist   [5] Minuten
[x] Mit Fingerabdruck oder Gerätesperre öffnen (nur Codes ansehen)
    Verwaltung und Export brauchen weiter das Master-Passwort. Wird der
    Passkey mit anderen Geräten synchronisiert, kann dort ebenfalls die
    Codeansicht geöffnet werden.
```

**Turning it on**, in one flow with no extra page:
1. An inline field asks for the master password ("Master-Passwort bestätigen"), with an OK button.
2. The browser asks for the permission for `compact-totp-auth.github.io` (needed by the WebAuthn
   RP ID; no network access is made).
3. The system prompt creates the passkey.
4. The status line says "Biometrie eingerichtet."

**Turning it off:** the same inline master-password field, then "Biometrie ausgeschaltet."
Optionally, the permission is removed as well.

## 4. What is deliberately not added

- No biometric option in the locked popup before enrolment, and no "set up biometrics" teaser.
- No automatic prompt when the popup opens. A prompt on every popup open would be intrusive, and in
  Firefox desktop it would close the popup.
- No separate biometrics tab and no list of passkeys. Re-enrolment simply replaces the old one.
- No setting for the code-view freshness.

## 5. Owner decisions for this proposal

1. Is the popup button in §1, shown only after enrolment, acceptable? The alternative is a small
   link "Mit Biometrie" under the unlock button.
2. Is the footer text "Nur Codes · Stand …" in §2 acceptable? Alternative: show the time only.
3. Should a revoked host permission be offered for re-enabling on the next settings visit, or only
   silently turn the option off (S2 §7)? The recommendation is to turn it off silently, with one
   status line in the settings.
