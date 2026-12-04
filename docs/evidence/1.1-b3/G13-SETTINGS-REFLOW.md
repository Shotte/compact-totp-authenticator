# G-13: settings page at the largest Android font and display size (2026-12-04)

## Device finding

Owner's device test: S24 Ultra, Android 17, Firefox Beta, signed Android-Test 1.0.0.5.

| Check | Result |
|---|---|
| G-21 | PASS |
| G-13 popup | PASS |
| **G-13 settings page** | **FAIL** at the largest font size and display size |

Symptoms on the settings page:
- the heading runs over several very large lines;
- the Lock button reaches past the screen;
- the tabs are partly out of reach;
- the page is only usable after pinching it smaller.

## Root cause

The viewport is correct (`width=device-width, initial-scale=1`), and the page is not zoomed in.
At the largest Android font size, Firefox for Android scales all text by about 2. The display size makes the CSS viewport narrower, about 288 CSS px on the S24 Ultra. Several rules
in `src/options/options.css` could not give way:

| # | Rule | Effect |
|---|---|---|
| 1 | `header` was a flex row without wrapping; the `h1` could not shrink below its longest word | The Lock button was pushed past the screen |
| 2 | Android only: tab bar with `flex-wrap: nowrap; overflow-x: auto`, tabs `flex: 1 0 auto` | Tabs hidden behind a sideways scroll, **even at the normal font size** at 412 and 360 px (see the "before" data) |
| 3 | Android only: `#accounts td.actions { white-space: nowrap }`; `td.name { overflow-wrap: break-word }` | The four buttons, or one long word ("Rechnungswesen" at double size), set a minimum width wider than the screen |
| 4 | Fixed minimums: label grid `12em 1fr` switching at a 520 px *window* width; scan cards `minmax(14rem, 1fr)`; three-column theme switch; `max-content` capability labels; fields and selects without `max-width` | With double-size text these are wider than the screen. The one-column switch never triggered, because the window is wide enough in px |

## Fix (`src/options/options.css` only; text scaling is kept, nothing is forced smaller)

| # | Change |
|---|---|
| 1 | `header` wraps. The title shrinks and breaks long words, and Lock moves below it when they do not fit side by side |
| 2 | Android tabs wrap into rows instead of scrolling. Every tab stays visible, and long labels break inside the tab |
| 3 | Android: action buttons and long names may break, with hyphenation where the language has it. A word breaks only if it alone is wider than the row |
| 4 | The steps are now measured in `em` of the content: one-column labels at 35em, the type column at 40em, wrapping actions at 27em. At the default size these equal the former 520/560/380 px, and large text reaches them as early as a narrow screen does. Grid minimums use `min(…, 100%)`; fields and selects get `max-width: 100%`; labels, legends, headings, tabs and notes may break long words |

**Desktop:** At the default size the desktop page lays out as before. The em steps equal the old
px steps, and the wrapping rules only act when something does not fit. Regressions are guarded by
the browser suite (T-5: 1024–1920 px at 100–200 % zoom; F3-1: row actions on one line) and the
Chromium suite.

## Automated evidence

**`test/browser/options-scale.mjs`** (new; CI step on the Firefox release jobs):
- Firefox desktop with text-only zoom (`BrowsingContext.textZoom`, the way Firefox for Android applies the Android font size).
- Measured at 100 % and 200 % text, at 412, 360, 320 and 280 CSS px, in the Android layout and in the desktop layout.
- Views: every tab with all sections open, and the locked view.
- What it measures: `test/helpers/reflow.mjs`:
  - horizontal page scrolling;
  - elements past the screen;
  - clipped controls;
  - containers that hide content behind a sideways scroll.
- Gate: the Android layout at 320 px and wider.

**Local results** (Windows, Firefox 161.0.1):

| | Android layout (8 combinations) | Desktop layout |
|---|---|---|
| Before ([options-scale-before.json](g13/options-scale-before.json)) | **0 of 8 clean**. Tabs hidden at every width (also at 100 %), Lock and tabs past the screen, page overflow | Overflow at 200 %* |
| After ([options-scale-after.json](g13/options-scale-after.json)) | **8 of 8 clean**, including 280 px at 200 % | 8 of 8 clean |

\* The "before" desktop rows also contain one false positive: the screen-reader-only legend
`scanPreferredMethod`. It is excluded since then.

**Android emulator check `M-scale`** (new, in `test/android/mobile-qr.mjs`):
- Android's real settings: `font_scale 2.0` and a display density that leaves about 288 CSS px.
- Every tab is measured; then Android's settings are restored.
- If Firefox does not apply the font scale, the check is NOT_TESTED, never PASS.

**Unit tests:** `test/reflow.test.mjs`.

## Proposed device retest G-13 (owner, physical device)

Prerequisite: a signed Android test build containing this fix. 1.0.0.5 does not contain it.
Proposal: run it within the release-candidate device acceptance, or in a test build 1.0.0.6 if
you want it earlier.

1. Android Settings → Display:
   - "Screen zoom" / "Display size" to the maximum;
   - "Font size" to the maximum.
2. Open CTA settings and do **not** zoom by hand.

| Step | Expected |
|---|---|
| G-13s-1 | Title fully readable (may wrap); Lock below or beside it, completely on the screen |
| G-13s-2 | All four tabs visible without scrolling sideways (they may sit in two rows); each opens with one tap |
| G-13s-3 | 2FA entries: "Import QR code" cards, "Add account manually" (open it) and the account list. The buttons Edit, Delete, ↑ and ↓ are completely visible and tappable; long names wrap |
| G-13s-4 | Appearance, QR Scanner and General: every heading, choice, select and button is completely visible. No sideways scrolling anywhere |
| G-13s-5 | Pinch-zoom is still possible, but never needed |
| G-13s-6 | Popup (G-13 as before) unchanged: PASS |

Afterwards, set the display and font size back. Record each step as OK / failure with a screenshot.
