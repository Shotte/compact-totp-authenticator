# 1.1 cross-platform and multilingual: analysis and plan (package 1.1-A)

Status: **analysis for review, 2026-11-29. No implementation.** Base: `main` `f8c3ad6`. The
1.0.0 source is tag `v1.0.0` → `4de603d`. Roadmap: [ROADMAP.md](ROADMAP.md). This document also
answers the study questions of issue #22 (Chromium feasibility).

Evidence levels used below:
- **[doc]**: stated in official documentation or MDN browser-compat-data (BCD), source linked.
- **[code]**: read in the CTA source.
- **[infer]**: an inference that a 1.1-B prototype must confirm. Nothing here is tested on
  Android, Chrome or Edge yet.

## 1. What 1.0.0 uses

The extension has 2,756 lines in `src/` ([code]) and no build step and no dependencies at
runtime.

| Area | APIs and settings in 1.0.0 |
|---|---|
| Background | MV3 event page `background.scripts` (ES module); `runtime.onStartup`, `runtime.onMessage`, `alarms`, `storage.onChanged`, optional `idle` |
| Session key | non-extractable AES-256-GCM `CryptoKey` stored **as an object** in `storage.session`, read only by the background (SECURITY.md §4–5; spike B0-1 PASS on Firefox) |
| Vault | `storage.local`: vault v1 (AES-256-GCM, PBKDF2-SHA-256 600,000), previous-vault copy, settings |
| Crypto | Web Crypto only: `deriveKey`/`deriveBits` (PBKDF2), `encrypt`/`decrypt` (AES-GCM), `sign` (HMAC for TOTP), `digest`, `generateKey`, `importKey` |
| Popup | 270 px fixed width, `navigator.clipboard.writeText` on click, `tabs.query` (activeTab, highlights the matching account), `runtime.openOptionsPage`, `window.close` |
| Options | tabs, import (`<input type=file>`, `FileReader`), export (`Blob` + `URL.createObjectURL` + `<a download>`), `permissions.request/remove/contains` for `idle` |
| UI | `i18n.getMessage`/`getUILanguage` through one helper `t()` in `lib/ui.js`; `matchMedia(prefers-color-scheme)`; de/en with 223 strings each |
| Manifest | `browser_specific_settings.gecko` (ID, min 140, `data_collection_permissions: none`), no `gecko_android`; `action.theme_icons` and SVG icons; `commands._execute_action` Ctrl+Shift+2 |

## 2. Browser-independent components

These need no change for any target [code]:
- `lib/totp.js`, `lib/base32.js`, `lib/crypto.js`, `lib/kdf.js`, `lib/vault.js`
  (format, AES-GCM, PBKDF2);
- `lib/accounts.js`, `lib/legacy.js`, `lib/export.js` (cta-export v1);
- `lib/appearance.js` (contrast), `lib/settings.js`, `lib/session-policy.js`;
- `lib/service.js`: business logic. Storage and alarms are already injected
  (`createService({ session, local, alarms })`), so the background is a thin adapter today.

Web Crypto with these algorithms is standard in all target engines [infer: standard API, no
per-browser variant used]. The vault v1 and cta-export v1 formats are therefore portable: an
encrypted export made in Firefox can be restored in Chrome.

## 3. Firefox for Android

Sources: MDN BCD
([webextensions data](https://github.com/mdn/browser-compat-data/tree/main/webextensions),
read 2026-11-29); Extension Workshop,
[Differences between desktop and Android extensions](https://extensionworkshop.com/documentation/develop/differences-between-desktop-and-android-extensions/)
and
[Developing extensions for Firefox for Android](https://extensionworkshop.com/documentation/develop/developing-extensions-for-firefox-for-android/);
MDN [browser_specific_settings](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings).

| Item | Finding | Adaptation |
|---|---|---|
| Availability on AMO | Without `gecko_android` an extension is offered on desktop only; with it, Android too [doc, MDN browser_specific_settings]. `gecko_android` since Android 113 [doc, BCD] | add `gecko_android` |
| `data_collection_permissions` | supported on Android from 142 [doc, BCD] | `gecko_android.strict_min_version: "142.0"`. This also removes the 1.0 lint exception for the desktop-only Android note |
| `commands` / `_execute_action` | **not supported** on Android [doc, BCD; Extension Workshop] | none; the shortcut stays desktop-only, the manifest key is ignored there [infer] |
| Action popup | opens as an overlay over the browser window [doc, Extension Workshop] | touch layout: full width instead of 270 px, larger touch targets, no hover dependency |
| `storage.session`, `storage.local`, `alarms`, `runtime.onStartup`, `runtime.openOptionsPage`, `options_ui` | supported (BCD "mirror"/57+) [doc] | none expected; **the B0-1 CryptoKey spike must be repeated on Android** |
| `idle` | supported (48+) [doc, BCD] | none expected; system idle on a phone needs a device test |
| `permissions.request` | supported from 120 [doc, BCD] | none |
| `tabs.query` | partial: "may only return a subset of the matching tabs" [doc, BCD] | the site highlight may miss; acceptable, test on a device |
| Background | event pages, not service workers [doc, Extension Workshop] | none (CTA already uses an event page) |
| Clipboard, file input, `<a download>` with blobs | not documented for Android [doc: not found] | **device test** in 1.1-B; fallback for export: show the file in a new tab or use `downloads` (new permission, owner decision) |
| PBKDF2 600,000 on phones | not documented | **measure** unlock time on a mid-range phone; changing iterations changes the vault and is not planned |

## 4. Chromium (Chrome, Edge, Brave, Vivaldi, Opera)

Sources: Chrome docs, read 2026-11-29:
- [storage](https://developer.chrome.com/docs/extensions/reference/api/storage);
- [service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle);
- [offscreen](https://developer.chrome.com/docs/extensions/reference/api/offscreen);
- [manifest icons](https://developer.chrome.com/docs/extensions/reference/manifest/icons);
- [action](https://developer.chrome.com/docs/extensions/reference/api/action);
- [commands](https://developer.chrome.com/docs/extensions/reference/api/commands);
- [browser namespace](https://developer.chrome.com/docs/extensions/develop/concepts/browser-namespace);
- [idle](https://developer.chrome.com/docs/extensions/reference/api/idle).

Also MDN
[background](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background)
and Microsoft
[Port a Chrome extension to Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/port-chrome-extension).

| Item | Finding | Adaptation |
|---|---|---|
| **Session key in `storage.session`** | Chrome stores "JSON serializable values" [doc, storage]. A `CryptoKey` is not JSON-serializable, so 1.0's design (key object in `storage.session`) **does not carry over** [infer, to confirm with the B0-1 spike on Chrome] | **blocker, owner decision** (§6) |
| Background lifetime | service worker; terminated "after 30 seconds of inactivity", and "global variables … will be lost" [doc, lifecycle] | the key cannot simply live in the worker's memory without frequent re-unlocks |
| Background key | Chrome uses `background.service_worker`. Firefox 121+ starts `scripts` even when `service_worker` is also present, and MDN recommends declaring both for cross-browser MV3 [doc, MDN background] | one manifest can carry both, but a generated Chromium manifest is cleaner (§7) |
| `browser.*` namespace | available from Chrome 148, same objects as `chrome.*`, promise-based [doc, browser namespace] | `minimum_chrome_version: "148"`, then no polyfill; or a one-line `globalThis.browser ??= chrome` shim for older versions |
| Icons | "WebP and SVG files are not supported"; unpacked extensions must use PNG [doc, icons, action]. No theme-icon key in Chrome [doc: not found; BCD `theme_icons` Chrome: no] | PNG 16/32/48/128 generated from the approved SVG. One action icon: the approved mid-grey `#7a7a85` reads on light and dark toolbars (4.0:1 / 4.3:1) |
| `commands` | must include Ctrl or Alt, digits allowed; `_execute_action` reserved [doc, commands] | Ctrl+Shift+2 is valid; keep it |
| `idle` | available, needs the `idle` permission; optional permissions are a general mechanism [doc]. That `idle` may be optional is [infer], BCD lists `optional_permissions.idle` for Chrome 18+ [doc, BCD] | none expected |
| `browser_specific_settings` | Firefox-only key | omit in the Chromium manifest |
| `data_collection_permissions` | Firefox-only (BCD Chrome: no) | Chrome Web Store has its own privacy-practices form (owner task) |
| Clipboard | `navigator.clipboard.writeText` on a click in the popup [infer: user activation present] | device and browser test |
| Edge | Chrome APIs and manifest keys "are code-compatible with Microsoft Edge" [doc, Microsoft] | same package as Chrome |
| Brave, Vivaldi, Opera | Chromium-based; no official compatibility statement read | install from the Chrome Web Store; smoke test only, "compatible, not separately supported" (owner decision) |
| Extension ID | assigned by each store; differs from the Firefox ID [infer] | no effect on Firefox users; a Chrome vault starts empty, migration through the encrypted export |

## 5. Answers to the eight analysis questions

1. **Browser-independent:** §2: crypto, vault, TOTP, import/export formats, settings,
   service logic, contrast logic. The UI pages are shared, with layout changes for touch.
2. **Firefox Android:**
   - add `gecko_android` (min 142);
   - a touch popup layout;
   - repeat the session-key spike;
   - device tests for clipboard, download and idle;
   - no shortcut on Android.
3. **Chromium:**
   - session-key storage (blocker);
   - service worker and generated manifest;
   - PNG icons, no `theme_icons`, no `browser_specific_settings`;
   - `minimum_chrome_version`.
4. **Vault crypto and storage across browsers:**
   - The format and the crypto are portable.
   - Keeping the session key works on Firefox desktop (B0-1); on Android it is expected [infer].
   - On Chromium it needs a new design (§6), because `storage.session` takes JSON only.
5. **Platform-specific parts:**
   - Session-key holder: Chromium.
   - Export download: Android, to be tested.
   - Clipboard: same API everywhere, tests only.
   - Auto-lock: alarms everywhere; idle optional.
   - Shortcuts: none on Android.
6. **Keep the Firefox vault and ID:**
   - The Firefox package keeps `browser_specific_settings.gecko.id` and the storage keys.
   - The vault v1 stays as it is; settings changes are additive with defaults (as in 1.0).
   - A signed update test from 1.0.0 to the 1.1 build is a release gate (it already exists in
     `test/browser/update-test.mjs`).
7. **Six more languages without duplicated logic:**
   - Add `_locales/{fr,es,it,pt_BR,nl,pl}/messages.json`.
   - **Automatic** selection is what `i18n.getMessage` does today.
   - **Manual** selection needs an own loader, because `browser.i18n` cannot switch at runtime.
     `t()` in `lib/ui.js` already is the single entry point. It would load the chosen
     `messages.json` once and resolve placeholders, with `i18n.getMessage` as the fallback.
   - The manifest name and description follow the browser language only.
   - Static tests already require identical keys in every locale; extend them to 8 locales.
8. **Tests:** §8.

## 6. Session key on Chromium: options (owner decision)

1.0 requirement (#22, SECURITY.md): keys are never made exportable for compatibility, and no
derived key is persisted.

| Option | Security | UX | Assessment |
|---|---|---|---|
| A. Key only in the service worker's memory | equal to Firefox: in memory, non-extractable | the worker stops after 30 s idle, so the user unlocks almost every time the popup opens | safe, but "unlock every time" is a reduced mode |
| B. Key in an offscreen document's memory; the worker asks it to encrypt and decrypt | non-extractable, memory-only | normal auto-lock behaviour | Chrome documents fixed `reason`s (e.g. `WORKERS`, `LOCAL_STORAGE`) and one document at a time; using one to hold a key is not described [doc: not found]. **Store-review risk**; prototype and check the policy |
| C. Non-extractable key in IndexedDB | non-extractable, but **persisted on disk** | normal | violates "no derived key persisted": not recommended |
| D. Exportable raw key in `storage.session` | memory-only, but **exportable** | normal | violates "never exportable": rejected |

**Recommendation:** prototype B and A in 1.1-B, with A as the safe fallback. The decision comes
after the prototype and a check of the Chrome Web Store policy.

**Binding constraints (owner decision, 2026-11-29):**
- The Chromium session-key architecture is **undecided**.
- Chrome `storage.session` must not be assumed to keep non-extractable `CryptoKey` objects.
- Service-worker termination must be handled safely: a terminated worker means a locked vault,
  never a silent failure.
- Offscreen documents may be used only for a genuinely supported API purpose. No misleading
  `reason` to keep a key alive.
- **No Chromium release** until a secure, reliable and policy-compliant solution is
  demonstrated.
- No exportable session key and no persistently decrypted vault, on any target.

## 7. Recommended architecture

```
src/                         shared code, unchanged layout
  lib/                       core: crypto, vault, totp, service, formats   (no browser globals)
  platform/                  thin adapters (new), one entry per target:
    firefox.js               storage.session holds the CryptoKey (1.0 behaviour)
    chromium.js              session-key holder per §6 decision; browser ??= chrome
  background.js              wiring: picks the adapter, as today injects session/local/alarms
  popup/, options/           shared UI; CSS media/feature queries for touch, no forks
  _locales/                  de, en + fr, es, it, pt_BR, nl, pl
manifests/                   (new) base.json + firefox.json + chromium.json overlays
scripts/build.mjs            (new) dist/firefox (= today's package) and dist/chromium:
                             merge manifests, copy src, PNG icons for Chromium
```

- **Firefox keeps a byte-identical code path:** the Firefox package must contain the same
  `lib/` as 1.0 apart from deliberate changes. `release:source`, `check-release` and
  `verify:signed` run per target.
- **No runtime branches on browser detection** inside `lib/`. Differences live in the adapter
  and the manifest only.
- **Gates** (all targets):
  - no new permission or network access;
  - `check-release` per package;
  - static tests: no `chrome.*` outside `platform/`, identical locale keys, no SVG in the
    Chromium manifest;
  - the Firefox update test from 1.0.0.

## 8. Test matrix

| Target | Automated (CI) | Manual / device |
|---|---|---|
| Firefox desktop release, ESR (oldest supported), Windows/macOS/Linux | existing 8 jobs (browser suite, unit, release checks) | short regression per release |
| Firefox for Android | unit and static as today, plus 1.1-B: a GitHub Actions Android emulator with Firefox, extension loaded by `web-ext run -t firefox-android` over adb; smoke checks: install, unlock, code, lock [infer: feasibility in 1.1-B] | owner's phone: popup, touch, clipboard, export, unlock time |
| Chrome stable | browser suite port on Chrome (WebDriver BiDi or Puppeteer, unpacked extension); CryptoKey/session spike | Windows real keys, clipboard |
| Edge stable | same suite on Edge (Windows runner) | smoke test |
| Brave, Vivaldi, Opera | none in CI | install-and-unlock smoke test, once per release |

**Android without an Android SDK on the owner's computer:**
- CI runs the emulator, so the owner installs nothing locally.
- For a real device, a signed unlisted Android-capable test build is installed on the owner's
  phone. Firefox for Android offers installing an add-on from a file only through a debug menu
  or on Nightly [infer: check in 1.1-B]. Alternatively, the owner installs adb only when a
  device session is needed.

## 9. Version 1.1 packages

### 1.1-A — Architecture and compatibility analysis (this document)
- **Deliverables:** ROADMAP.md, this plan, a summary comment on #22 (after approval).
- **Dependencies:** none.
- **Security risks:** none; documentation only.
- **Acceptance:**
  - documentation-only PR, CI green;
  - the owner approves the roadmap and the decisions in §10.
- **Complexity:** low.

### 1.1-B — Shared architecture and functional prototypes
- **Scope:**
  - `platform/` adapters and manifest overlays;
  - the build script;
  - the Chromium session-key prototype (§6 B and A);
  - repeat the B0-1 spike on Chrome and Firefox Android;
  - Android touch layout;
  - CI jobs for Chrome, Edge and the Android emulator.
  - No new languages yet.
- **Dependencies:** 1.1-A approved; the §6 decision after the prototype.
- **Security risks:**
  - the session-key holder on Chromium;
  - a regression in the Firefox path;
  - accidental `chrome.*` use in shared code.
- **Automated acceptance:**
  - the Firefox package passes the full existing suite and `check-release` unchanged;
  - the update test 1.0.0 → 1.1 prototype passes (unsigned, in a disposable profile);
  - the Chrome and Edge suites pass;
  - the Android emulator smoke test passes;
  - the spike results are recorded per browser.
- **Manual acceptance:**
  - owner tests on Chrome (Windows);
  - one Android device session;
  - the owner decides the session-key option.
- **Complexity:** high (the largest package).

### 1.1-C — Localization, full testing, release preparation
- **Scope:**
  - six locales;
  - manual language setting with the own loader;
  - localized store texts (AMO, Chrome Web Store, Edge Add-ons);
  - the full cross-browser matrix;
  - screenshots per store;
  - signing sources per target;
  - release notes.
- **Dependencies:** 1.1-B merged; translations reviewed.
- **Security risks:**
  - unescaped translated strings: the 1.0 rule "no HTML injection" stays a static gate;
  - store metadata.
- **Automated acceptance:**
  - locale key parity for 8 locales;
  - placeholder checks;
  - the suite runs in at least two non-English locales;
  - every target's release checks pass.
- **Manual acceptance:**
  - native-speaker or owner review of each language, or a recorded decision to use reviewed
    machine translation;
  - store listing previews.
- **Complexity:** medium.

## 10. Decisions for the owner

1. **Chromium session key:** accept option A (unlock on every popup open) as the fallback, and
   allow prototyping B. The final choice comes after 1.1-B.
2. **Minimum versions:** Chrome 148, so `browser.*` works without a polyfill; Firefox for
   Android 142, required by `data_collection_permissions`; desktop stays 140.
3. **Store accounts:**
   - Chrome Web Store: one-time developer registration fee, privacy-practices form, possibly a
     privacy-policy URL;
   - Edge Add-ons (Partner Center);
   - Opera add-ons (optional).
   - The owner creates the accounts; no submission before a 1.1 release approval.
4. **Brave, Vivaldi, Opera:** "compatible via the Chrome Web Store, smoke-tested", not
   separately supported.
5. **Translations:** source of the six languages (professional, community or reviewed machine
   translation), and who reviews them.
6. **Export on Android:** add the `downloads` permission only if the device test shows
   `<a download>` fails (new permission, needs approval).
7. **Roadmap list:** resolved. The owner confirmed that all 32 requirements (R1.1–RF.1) stay
   tracked.
8. **#24:** update it for the WebDAV-first priority when 1.2 starts.

## 11. Early blockers and risks

| Risk | Impact | Mitigation |
|---|---|---|
| No JSON-free session storage on Chromium | no equal security model on Chrome | §6 prototypes; fallback A |
| Offscreen document policy | store rejection | check policy before relying on B |
| PBKDF2 600,000 slow on phones | slow unlock on Android | measure first; no iteration change without a vault-format decision |
| Android popup overlay and touch | compact design does not fit | layout via CSS for coarse pointers, compact popup stays the desktop default |
| Android test automation | unreliable emulator CI | keep the emulator job as a smoke test; device sessions as the manual gate |
| Firefox regression | breaks 1.0 users | Firefox package gates: unchanged suite, update test from 1.0.0, `verify:signed` |
| #31 Windows CI flake | noisy matrix | resolve or classify when the matrix grows |
