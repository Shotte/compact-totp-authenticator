# Platform targets and the Chromium session key (1.1-B1)

Status: **development, not released.** The owner approved option A+ with A as the mandatory
fail-closed fallback, for implementation and testing only (2026-11-29). There is no approval
for a Chromium release or a store submission. Background:
[PLAN-1.1-CROSS-PLATFORM.md](PLAN-1.1-CROSS-PLATFORM.md) §6 and the C1 spike
([spikes/c1-chromium-session-key/RESULTS.md](../spikes/c1-chromium-session-key/RESULTS.md)).

## Targets and build

`npm run build:targets` (`scripts/build-targets.mjs`) writes `dist/targets/` with no network,
no dependencies and no minification. Two runs give identical output; the test
`test/build-targets.test.mjs` checks this.

| Target | Package | Differences |
|---|---|---|
| Firefox desktop ≥ 140 | `dist/targets/firefox` = `src/` byte for byte | none. The 1.0 manifest, extension ID, vault v1 and cta-export v1 are unchanged. `release:source` still signs from `src/` |
| Chromium: Chrome ≥ 148, Edge; best effort Brave, Vivaldi, Opera | `dist/targets/chromium` | see below |
| Firefox for Android ≥ 142 | not part of 1.1-B1 | – |

What the Chromium target changes:
- `platform/index.js` and `platform/session-store.js` come from `platforms/chromium/platform/`.
- The manifest is derived from `src/manifest.json`:
  - `background.service_worker` instead of `scripts`;
  - no `browser_specific_settings`, no `theme_icons`, no `default_area`;
  - PNG icons from `platforms/chromium/icons/`, rendered from the approved SVGs by
    `scripts/render-chromium-icons.mjs`;
  - `minimum_chrome_version` 148, which provides the native `browser.*` namespace.

Name, version, permissions, popup, options and the shortcut stay identical. All other files are
the same bytes in both packages.

## Session key: one interface, two implementations

`lib/service.js` is unchanged. It receives a `session` area with `get/set/remove/clear` from
`platform/index.js`. Only the background imports it; a static test checks that.

| | Firefox (1.0 behaviour) | Chromium (A+) |
|---|---|---|
| Where the non-extractable `CryptoKey` lives | inside `storage.session` (structured clone; spike B0-1) | **only in the service worker's memory** |
| What `storage.session` holds | the session record with the key | JSON metadata: deadline, timeout, session id, key generation, pending-operation bindings. Each key appears only as a marker `{ "$memKey": "<instance>:<n>" }` |
| Worker or page restart | the key stays until the lock or the browser closes | every new worker instance starts locked: stale metadata is removed at start, and a marker from another instance resolves to no key, so `checkSession` reports "invalid" and the service locks |

The same goes for the replace key of the checked restore (#25 V2): it lives in memory only and
is released when the replacement ends or the session is locked.

Guards: the store **refuses an exportable `CryptoKey`** and any binary value
(`ArrayBuffer`/typed array) with an error, writes nothing and keeps nothing. A static test
forbids key export or wrapping, IndexedDB, Web Storage, `storage.local/sync`, network APIs,
offscreen documents, `eval` and logging in the adapter.

### Keepalive

- **API:** `browser.runtime.getPlatformInfo()`, every 20 seconds.
- **Purpose:** it has no side effect and needs no permission. It is used only for the
  documented effect: "Receiving an event or calling an extension API resets this timer"
  ([service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle);
  API calls reset the timer since Chrome 110). Chrome's own
  [WebSocket guide](https://developer.chrome.com/docs/extensions/how-to/web-platform/websockets)
  uses a 20-second keepalive in the same way.
- **Active only:**
  - while a session record with a future deadline exists;
  - **never past the configured auto-lock deadline**: each tick checks the deadline and stops
    the timer when it has passed.
- **Stopped by:**
  - every lock: manual, auto-lock alarm, idle lock, password change, damaged vault;
  - every removal of the session;
  - `clear()`.
- **Not used:** no network, no busy loop, no offscreen document, no new permission.
- **Resource impact:**
  - one cheap API call per 20 s while unlocked, at most 180 calls per hour, and only up to the
    auto-lock time (default 15 min: at most 45 calls);
  - mean cost per call: see the Chrome evidence (K1);
  - the worker heap stays at about 1.3 MB.
  - After the lock, the worker becomes idle and Chrome stops it about 30 s later.
- **Fallback A (mandatory):** if Chrome stops the worker anyway, the vault is locked and the
  user unlocks again. Causes include browser exit, crash, update, memory pressure or a change
  of Chrome's lifetime rules. Security is never weaker, only the convenience is.

### Remaining Chrome Web Store policy uncertainty

- **What fits the policy:**
  - Chrome documents the idle reset by API calls and uses a keepalive itself.
  - "Extensions must use existing Chrome APIs for their designated use case": the API call is
    real and harmless, and its effect is the documented one.
  - The lifecycle page asks to "avoid keeping your service worker alive indefinitely if
    possible". CTA's keepalive is bounded by the user's auto-lock time.
- **What is not settled:** no Chrome page says explicitly that a keepalive is allowed in a
  store-listed extension. A reviewer could judge it differently.
- **Before any submission** (not approved yet), the owner reviews the policy, the privacy
  disclosure (CTA handles "authentication information") and the privacy policy.

## Evidence and manual steps

- Tests:
  - `test/chromium-session-store.test.mjs` and `test/chromium-service.test.mjs`: unit level,
    JSON-only storage, unchanged service;
  - `test/build-targets.test.mjs`;
  - `test/chromium/chromium-check.mjs`: real popup in Chrome or Edge;
  - `test/chromium/export-exchange.mjs`: Chrome ↔ Firefox export.
- Results: [evidence/1.1-b1/README.md](evidence/1.1-b1/README.md).
- Manual Edge steps for the operator: [evidence/1.1-b1/ABNAHME-EDGE.md](evidence/1.1-b1/ABNAHME-EDGE.md).
