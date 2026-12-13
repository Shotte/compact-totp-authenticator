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
  fingerprint prompt appears. No extra tab is visible. **Superseded by §1a** after the owner's
  device review.
- **Cancel or failure:** the user returns to this view with one line, for example
  "Biometrie nicht verfügbar – bitte mit dem Passwort entsperren." Nothing is retried
  automatically.

### 1a. Android redesign (UX-S3-02, owner review 2026-12-12: functional PASS, UX not accepted)

The owner found the button above the password field awkward for one-handed use. Biometrics should
be the primary unlock method on Android, and the password the fallback.

**Feasibility: can the prompt start automatically without a fresh user gesture?**
- **Firefox Beta for Android: yes, shown on the device.** Today's unlock page already calls
  `navigator.credentials.get()` (PRF) from its load handler, with no click inside that page
  (`src/unlock/unlock.js`, `init()` → `run()`). User activation does not carry over from the
  popup into a newly opened page. Checklist D-2/D-3 nevertheless passed on the S24 Ultra with
  Samsung Pass: the fingerprint prompt appeared and the code list opened.
- Firefox asks for a focused, visible document for WebAuthn, not for transient activation.
  This is the browser rule, not a bypass. The S2 model is unchanged: the ceremony still runs only
  in the unlock page (D-B4), and every unlock still needs the user's fingerprint or device lock.
- **Firefox Release for Android: not tested** (`not_tested`). It is part of the new acceptance
  run (§1a checklist delta).

**Proposed flow (Android only; desktop unchanged until S1 validates desktop biometrics):**

1. The user opens CTA while it is locked, biometrics are enrolled and the permission is granted.
   The popup page replaces itself with the unlock page (`location.replace`, no new tab). The
   fingerprint prompt starts at once.
2. On success the code list appears immediately. This is today's behaviour.
3. **Spatial separation (owner requirement, 2026-12-12).** The fallback is never next to or
   directly below the primary action:
   - while the prompt runs, the device prompt is the only action. The page shows only the
     fingerprint mark, the title and one status line. There is no password field and no
     password button (owner refinement 2026-12-12, which supersedes the owner mock-up with a
     visible fallback);
   - after a cancel or failure, "Erneut versuchen" appears at the **bottom**, within thumb reach;
     the fallback stays in the middle, at least 5rem away from it;
   - all buttons are full width with a 48px touch target.

```
┌──────────────────────────────┐
│                              │
│            (👆)              │
│     Mit Biometrie öffnen     │
│  Abgebrochen. Es wurde       │
│  nichts geändert.            │
│                              │
│  [ Mit Passwort entsperren ] │  ← fallback, middle
│                              │
│         (≥ 5rem gap)         │
│                              │
│  [    Erneut versuchen    ]  │  ← primary, bottom
└──────────────────────────────┘
```

4. "Mit Passwort entsperren" opens the normal locked view with the password field focused, without
   starting biometrics again (`popup.html#password`). The biometric button stays there as the
   way back.
5. **No automatic repeat.** The prompt starts automatically only when the user has just opened
   CTA: a fresh navigation (`navigate`, not `reload` or `back_forward`) of a visible page. A
   restored tab, a reload, returning to the tab, focus changes and the `#password` fallback never
   start it. After a cancel only the explicit "Erneut versuchen" starts it again.
6. There is no new setting, no new permanent control and no intermediate screen. Without
   enrolment, or without the permission, the locked view stays exactly as in 1.1.

**Without an automatic start** (reload, restored tab, locked in place with `#manual`, or if the
automatic start proves unreliable on Release), the same page shows "Mit Biometrie öffnen" at the
bottom in place of "Erneut versuchen". The layout is the same.

**Implemented** on `feat/s3-biometric-ui`. The changes are `src/unlock/*`, `popup.js`
(`showLocked`) and `lib/biometric.js` (`unlockPageFirst`, `autoStart`). The tests are in
`test/s3-biometric.test.mjs`. There are no new strings, settings or permissions. The owner's
mock-up title "Mit Geräteauthentifizierung entsperren" is not used: the existing title is kept to
avoid new strings.

**Automated tests for the implementation (state transitions):**

| Case | Expected |
|---|---|
| Locked, enrolled, Android, fresh open | Redirect to the unlock page, one `get()` call |
| Success | `bioUnlock` called once, popup with the code list, level `biometric` |
| Cancel (`NotAllowedError`) | No second `get()`, buttons "Erneut versuchen" and "Mit Master-Passwort" visible |
| Failure (no PRF, `bioUnlock` refused) | Same as cancel, with the "unavailable" text, no retry |
| "Mit Master-Passwort" | Password form visible and focused, no redirect, no `get()` |
| Reload, `back_forward`, hidden page | No automatic `get()` |
| Not enrolled, permission revoked, desktop | Locked view unchanged (1.1 layout), no redirect |
| Lock in a biometric session, then reopen | Locked again; automatic start only on the next fresh open |
| Browser restart (session gone) | Locked; the first open starts the prompt once |

**Checklist delta** (`docs/acceptance/S3-BIOMETRIE-ABNAHME.md`, D): D-1/D-2 become "Opening CTA
starts the fingerprint prompt directly". D-6/D-7 check the buttons at the bottom and the password
fallback. New items cover one-handed reach, reload or tab switching with no repeated prompt, and
the same steps on Firefox Release.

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

## 3. Settings → Security → lock section (moved from General in 1.2, owner decision 2026-12-12)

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
2. The browser asks for the permission for `compact-totp-auth.github.io`, which the WebAuthn RP
   ID needs. **UX-S3-01:** if the permission is not granted yet, the enrolment form first shows a
   short note in the form itself: "Hinweis zur Geräteentsperrung: Firefox wird gleich eine
   Berechtigung für compact-totp-auth.github.io anfordern. Diese Adresse dient zur Zuordnung deines
   Passkeys. CTA stellt keine Verbindung zu dieser Website her und überträgt keine Kontodaten
   dorthin." If the password check, the passkey creation or the enrolment fails or is cancelled,
   the permission is removed again, but only if this attempt granted it.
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
