# 1.1-B4 – Device test of signed test build 1.0.0.4: findings, root causes, fixes

Status:
- Fixes are on draft PR #55, commits `53a06e0` and the follow-up fix below.
- The signed test build 1.0.0.4 (`f4d82f4`) and production 1.0.0 are unchanged.
- Nothing was signed, merged or published.
- Synthetic data only.

## 1. Device results (owner, Samsung Galaxy S24 Ultra, Firefox Beta, build 1.0.0.4)

Confirmed (PASS):
- installation;
- one-finger selection;
- two-finger pan and pinch-zoom;
- the SHA-256 code B recognized.

The owner corrected the first report on the same day; this document follows the corrected
version.

| Finding | Owner's observation |
|---|---|
| 1 | In a second screen scan code B (lower code) is read, code A (upper code) apparently fails |
| 2 | Scanning and adding the same account again creates several entries |
| 3 | After a screen-scan import the options page ("2FA-Einträge") offers "Foto aufnehmen", "Bild auswählen", "Link einfügen"; "Bildschirmausschnitt erfassen" is missing |

## 2. Finding 1: code A not read in a screen selection

**Root cause: decoding at a single scale.**
- A selection was cropped, enlarged by nearest neighbour only if very small, and decoded with
  `findQr`. That means one scale, plus windows of the same scale.
- ZXing is scale-sensitive; the same behaviour was measured for photo A in
  `QR-DEVICE-FINDINGS-3.md` §2.
- For code A of the test card, most selection sizes on a phone screen fail.

**Ruled out:**
- **Crop coordinates:** the selection is kept in capture pixels. The crop rectangle reported in
  the checks always matched the frame.
- **Stale selection state:** every capture view starts with a new selection.
- **Parsing or preview:** a code that is decoded is previewed.
- **An existing account:** in 1.0.0.4 there was no duplicate check that could stop a preview.

**Evidence:**

| Measurement | Old path (`findQr`) | Ladder over the whole selection |
|---|---|---|
| 300 synthetic selections (phone screenshot 1080 px wide, card shown 460–1080 px wide, 25 random frames per code and size) | 149/300; code A 0/25 at three card sizes | **299/300** |
| Browser sequence (real `options.css` and `scan-screen.js`, synthetic touch events, 10 scans per viewport: A and B alternating, plain, zoomed, zoomed-panned-reset, zoomed-panned; 4 viewports including 200 % text and landscape) | **code A 0 of 20**, code B always (except one frame whose code was partly off screen) | 39/40 |

In the sequence with the fixed code, the one miss is landscape, B after zoom and pan: the code was
partly off screen, so the frame could not enclose it.

The old code's result matches the device: A fails regardless of order and gestures, B works.

**Fix (`src/lib/qr.js`, `src/options/scan-screen.js`):**
- **Selection:** decoded with `selectionAttempts`, the whole selection at its own size and at 85,
  70 and 55 %, then 400 and 300 px. Area average, never upscaled; inverted codes at full size.
  This is at most 6 decodes of a small picture.
- **Small selections:** the earlier nearest-neighbour enlargement stays as a last try, so nothing
  that read before is lost.
- **Whole capture:** "Ganze Aufnahme scannen" uses the same `qrAttempts` as a picked image.
- `findQr` is removed.

**Second defect found while reproducing: a miss looked like an ignored click.**
- With 1.0.0.4, a selection without a readable code reported "In der Auswahl wurde kein QR-Code
  gefunden" only in the page's status line.
- That line lies under the full-screen capture view. In the browser check the element on top at
  that position was the view's hint, and the view itself showed nothing.

Now every click first shows "Auswahl wird gelesen …" in the view, then the preview or the miss
message in the view. The buttons are off while reading. A cancelled view resets them for the next
capture.

## 3. Finding 2: duplicate accounts

**Root cause.** `addAccount` (`src/lib/accounts.js`) had no duplicate check; only the legacy backup
import skipped repeated keys.

**Fix:**

| Rule | Implementation |
|---|---|
| Identity | The **effective TOTP configuration**: normalized secret (Base32 case, spaces, padding), algorithm, digits and period, with the defaults of a new entry. **Never the name.** |
| Distinct accounts stay possible | Same provider or display name with another key, or the same key with other digits, period or algorithm |
| Persistence boundary | `addAccount` refuses a duplicate (`invalid:duplicate`) inside the serialized vault mutation. This covers every creation path: camera, image, screen region, otpauth link and manual entry. Two simultaneous saves add one entry (unit test). |
| Preview | The QR preview asks `findAccount` and names the stored entry ("Dieses Konto ist bereits gespeichert als „…“"). It turns "Konto hinzufügen" off. The answer carries the name only, never a secret. |
| Manual entry | Shows "Ungültige Eingabe: dieses Konto ist bereits gespeichert (gleicher Schlüssel, Algorithmus, Stellen und Intervall); es wurde kein neuer Eintrag angelegt". |
| Existing data | Stored duplicates from earlier versions are neither merged nor deleted, and they can still be edited. Vault format, export and import are unchanged. The legacy import keeps its stricter skip of repeated keys. |

## 4. Finding 3: the screen-region card is missing on the options page

**Root cause: hidden on purpose, without a replacement.**
- In 1.0.0.3 the card was hidden on the Android options page (`qr-import.js`).
- The capture uses `captureVisibleTab` under the activeTab grant of the user's popup gesture on
  the web page.
- On the options page, the visible tab is the options page itself.
- The source tab was not recorded anywhere.

**Fix (`src/background.js`, `src/options/qr-import.js`):**
- **Recording the source:** when the background opens the options page from a capture or a popup
  decode, it records the id of the web page's tab for that options tab. Only tab ids are stored, in
  `storage.session`, which is cleared at browser start.
- **The card stays,** with the state text "erfasst erneut die Webseite, auf der du CTA geöffnet
  hast".
- **A tap on the card:**
  1. the background switches to **that** tab;
  2. it checks that the tab is the visible tab;
  3. it captures it under the existing activeTab grant;
  4. it switches back and shows the capture view.
- **No other tab is captured.** A navigated tab has lost the grant; then nothing is captured and
  the page explains "Die Webseite kann nicht erneut erfasst werden …" with a button "Zur Webseite
  wechseln".
- **Without a recorded source** (for example the options page opened from the menu), the page
  explains how to start the capture on the web page.
- **No new permission.**

**Open point.** Whether Firefox for Android keeps the activeTab grant after the popup has closed
and the tab was in the background is not documented. The emulator checks S-recapture and
S-nosource measure it (section 5). If the grant is gone, the explanation and the button appear
instead.

## 5. Tests

**Unit** (`npm test`, 304 of 304):
- **Selection ladder:** its attempts.
- **A/B selections:** around code A and code B in phone screenshots at three card widths, tight
  and generous frames. One scale reads 8 of 12, the ladder 12 of 12.
- **`searchQr`:** null on a blank picture.
- **Duplicate rules (accounts):** formatting of the key, explicit defaults, distinct
  configurations, unchanged old duplicates.
- **Service:** refusal, `findAccount` without a secret, two simultaneous saves add one entry, and a
  later save with a new revision is still refused.

**Emulator** (`test/android/screen-scan.mjs`, after S-capture):

| Check | What it verifies |
|---|---|
| S-recapture | The card is present on the options page, recaptures the web page, returns to the options page and shows the capture view |
| S-miss | A selection without a code shows the message inside the view; the view stays usable |
| S-duplicate | Scan and add, then capture again and scan the same code: the preview names the stored account, "Add account" is off, and a direct save is refused. The account count increases once only. |
| S-nosource | An options page opened without a web page explains the way and captures nothing |

**First CI runs on `53a06e0`:**

| Run | Firefox | Gate |
|---|---|---|
| 46967369840 | Android 160.0.1 | FAIL |
| 46969953244 | Android 162.0b4 Beta | FAIL |
| 46967369768 | Desktop CI | success |

Passed on both Android versions: S-recapture, S-duplicate, S-nosource, S-fit, S-capture,
S-gesture, M-rows, R-pick-*, P-repeat, Q-confirm and Q-uri. **S-recapture passing shows that
Firefox for Android keeps the activeTab grant** of the web page after the popup has closed.

Two checks failed:
- **S-miss failed, a real defect of the fix.**
  - The run's screenshot shows the miss message on the page **below** the view and an empty
    message line in the view.
  - Cause: the options page's `say()` clears every element with class `status`. The view's
    message line had that class, so the page message written by `onMiss` erased it at once.
  - The local check had not used the page's real `say()`. With that behaviour reproduced, it
    failed the same way.
  - Fixed by giving the view's message line its own style and no `status` class. The local check
    with the `say()` behaviour now shows the message in the view.
- **Q-cards failed, an outdated expectation.** The check still required the screen card to be
  hidden on the Android options page. It now requires it to be shown.

**CI results for the follow-up commit:** see the PR comment.

**Local browser checks** (scripts outside the repository, `C:\Workspace\_cta-zxing-eval\bench-b3\`):
- `misscheck.mjs`: the miss is visible in the view.
- `capcheck2.mjs` with `gesture-page.js`: the A/B sequences and the gesture checks.
- `select_probe.mjs`: the 300 selections.

## 6. Device-test plan for a possible 1.0.0.5 (owner)

Steps added to section D of the guide when a build is prepared:

| Step | What to do | Expected result |
|---|---|---|
| G-6g | Test card page → CTA → "Bildschirmausschnitt erfassen" → select code A → scan; then on the options page tap "Bildschirmausschnitt erfassen" again → select code B → scan; then again → zoom, pan, reset → select A | Each preview shows the right code. After each tap on the card the capture view shows the web page again, without the extension menu. |
| G-6h | In the capture view, frame white space only → "Auswahl scannen" | "Auswahl wird gelesen …", then "In der Auswahl wurde kein QR-Code gefunden …" inside the view; a new frame works |
| G-6i | Add CTA Test A; scan the same code again (screen region, image, camera and link, one each); also type the same key manually | The preview says "bereits gespeichert als „…“" and "Konto hinzufügen" is off; manual entry is refused with the message; the account count is unchanged. Double-tapping "Konto hinzufügen" on a new code adds it once. |
| G-6j | Navigate the source tab to another page, then tap the card on the options page | No capture; "Die Webseite kann nicht erneut erfasst werden …" and "Zur Webseite wechseln", which switches to the tab |
| Repeat | G-1a, G-6c, G-6e, G-6f, G-21, G-6d | Unchanged results |

## 7. Remaining limits

- **Emulator events only:** the recapture flow switches tabs briefly, and the gestures and clicks
  were dispatched as synthetic events. The real behaviour on the S24 Ultra, including the activeTab
  grant after the popup closed, is confirmed only by the device test.
- **Selections partly off screen:** a frame can only enclose what is on screen; zooming out or
  "Ansicht zurücksetzen" helps.
- **Several options tabs:** each capture from the web page's menu still opens a new options tab.
- **The R-cam emulator hang** remains an open CI item (`QR-DEVICE-FINDINGS-3.md` §6.2).

## 8. Owner's safety check before 1.0.0.5: the recorded source tab

**Requirement (2026-12-02):** a recapture must not capture another page that the remembered tab
now shows, must not rely on the tab id alone, must handle a revoked activeTab grant and a closed
tab, and must explain the situation and offer a recovery action (de and en). No new permission and
no other tab.

**State of `518ed80`.** The recapture relied on the tab id and, implicitly, on Firefox revoking the
activeTab grant when the tab navigates. That is not enough under the requirement.

**Fix (`2522ab3`, `src/lib/scan-source.js`):**
- **Recording:** CTA records the tab id and a SHA-256 fingerprint of the page address. The address
  itself is not stored, only in `storage.session`.
- **Checks:** a recapture compares the address before switching to the tab, before the capture
  and after it.
- **Results:**

  | Situation | Result |
  |---|---|
  | Different address, or none visible (grant revoked) | No switch, no capture; "Die Webseite kann nicht erneut erfasst werden …" with "Zur Webseite wechseln" |
  | Picture taken while the tab navigates | Discarded |
  | Closed tab | "Für einen Bildschirmausschnitt CTA auf der Webseite mit dem QR-Code öffnen …" |
  | Address unknown when recorded | No recapture |

**Tests:**
- **Unit** (`test/scan-source.test.mjs`, 6 tests): same page; navigated; grant revoked; closed or
  unknown tab; navigation during the switch or the capture; only id and fingerprint stored;
  the recovery action captures nothing.
- **Emulator** (`test/android/screen-scan.mjs`):
  - **S-navigated:** the source tab is navigated to page B, which carries its own synthetic code.
    The card does not capture: no capture view, no preview, no "Other Page". The message and
    "Go to the web page" appear, and the button works.
  - **S-closed:** the source tab is closed. No capture, and the explanation appears.

**Results on the candidate `7777dcd`:**

| Run | Firefox | Result |
|---|---|---|
| 46983242697 | Android 160.0.1 | gate PASS, 50 PASS, 0 FAIL |
| 46985481981 | Android 162.0b4 Beta | gate PASS, 50 PASS, 0 FAIL |
| 46983242527 | Desktop CI | success |

S-navigated and S-closed passed on both Android versions. The capture view, the preview and
"Other Page" never appeared.

## 9. Device result of 1.0.0.5 (owner, 2026-12-03)

| Step | Result |
|---|---|
| G-6g, G-6h, G-6i | PASS |
| G-6j A: source tab navigated to `https://example.com` | PASS: recapture refused with an understandable message, no capture |
| G-6j B: source tab closed | PASS: recapture refused, no unrelated tab captured |
| One-finger selection, two-finger pan and zoom, SHA-256 recognition | PASS |

No further anomalies were reported. Summary: `ANDROID-ACCEPTANCE-SUMMARY.md`.
