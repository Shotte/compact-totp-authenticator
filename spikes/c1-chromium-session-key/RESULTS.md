# C1 spike: session key on Chromium (1.1-B security feasibility gate)

**Result on Chrome 158.0.8127.38, Windows 11, 2026-11-29.** Evidence:
[results/chrome-158.0.8127.38.json](results/chrome-158.0.8127.38.json). **Microsoft Edge:
NOT_TESTED** (see "Edge"). Question from PLAN-1.1 §6: where can CTA keep its non-extractable
session key on Chromium without weakening the 1.0 security model?

Binding constraints (owner, 2026-11-29):
- no exportable session key;
- no persistently decrypted vault;
- no misleading offscreen `reason`;
- termination must lock safely;
- no Chromium release before a secure, reliable and policy-compliant solution is demonstrated.

## Setup

- Test-only extension in [extension/](extension/): MV3 service worker (ES module),
  permissions `storage` and `alarms`, `minimum_chrome_version` 148. Its own name, never the
  product. Synthetic probe text only.
- Driver [run-spike.mjs](run-spike.mjs):
  - Chrome DevTools protocol over `--remote-debugging-pipe`; the extension is loaded with
    `Extensions.loadUnpacked` (`--enable-unsafe-extension-debugging`);
  - throwaway profile, visible window, no dependencies;
  - the driver never attaches to the service worker, so it does not extend the worker's life;
  - each check compares the worker's random `instanceId` before and after.
- Reproduce: `npm run spike:c1` (browser path as an optional argument; `--port` for browsers
  whose launcher drops the pipe).

## Results (Chrome 158)

| # | Check | Verdict | Evidence |
|---|---|---|---|
| A1 | `generateKey(AES-GCM 256, extractable=false)` in the worker, used for encrypt/decrypt | PASS | `extractable:false`, `exportKey("raw")` → `InvalidAccessError`, probe decrypts |
| A2 | `chrome.storage.session.set()` with a `CryptoKey`, top-level and nested | **NO**: not kept | `set()` resolves, `get()` returns `{}` (`[object Object]`, not a `CryptoKey`). **1.0's Firefox design does not carry over** |
| A3 | activity (a message every 10 s) for 90 s | PASS | same instance, key usable |
| A4 | 45 s without any event | OBSERVED: worker restarted, key gone | new `instanceId`, `hasKey:false` |
| A5 | forced stop (`ServiceWorker.stopAllWorkers`) | OBSERVED: new instance without key | the next message starts a fresh worker, which reports "no key" (fail-closed) |
| A6 | an open `runtime` port without traffic, 45 s | LOST | new instance, no key |
| A7 | only a 30 s periodic alarm, 150 s | KEPT | same instance; see the assessment for why it is not used |
| A9 | the worker calls a cheap extension API (`runtime.getPlatformInfo`) every 20 s, no other event, 150 s | **KEPT** | same instance, key usable |
| A10 | keepalive stopped, then 45 s idle | OBSERVED: key gone again | new instance, no key: locks as designed |
| A8 | PBKDF2-SHA-256 600,000 in the worker (CTA 1.0 unlock cost) | INFO | 115–142 ms per run on this desktop, over two runs |

## Option assessment

Official sources (read 2026-11-29):
- [storage](https://developer.chrome.com/docs/extensions/reference/api/storage)
- [service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)
- [WebSockets in service workers](https://developer.chrome.com/docs/extensions/how-to/web-platform/websockets)
- [offscreen](https://developer.chrome.com/docs/extensions/reference/api/offscreen)
- [Chrome Web Store program policies](https://developer.chrome.com/docs/webstore/program-policies/policies)
- [User data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)
- [alarms](https://developer.chrome.com/docs/extensions/reference/api/alarms)

**A. Key only in the worker's memory**
- **Security:** equal to Firefox 1.0. The key is non-extractable and memory-only.
- **Locking:** termination always means "locked" (A4–A6).
- **UX:** without help the worker stops after about 30 s idle (A4). The docs say: "After 30
  seconds of inactivity … Any global variables you set will be lost". The user would unlock
  almost every time the popup opens. Each unlock costs about 0.1–0.15 s of computation (A8);
  the real cost is typing the master password.
- **Verdict:** secure and policy-compliant. Usable as the fallback mode.

**A+. Option A plus a bounded, documented keepalive while unlocked (recommended)**
- **Mechanism:** while the vault is unlocked, the worker calls a cheap extension API every
  20 s. It stops at the auto-lock deadline or at a manual lock (A9, A10).
- **Documented behaviour:**
  - "Receiving an event or calling an extension API resets this timer"; API calls reset the
    timer since Chrome 110 (lifecycle page).
  - Chrome's own WebSocket guide keeps a worker active with a keepalive every 20 s.
- **Policy:**
  - The lifecycle page asks to "avoid keeping your service worker alive indefinitely if
    possible". Here the keepalive is bounded by the user's auto-lock time and ends with every
    lock.
  - The API is used for its normal purpose; nothing is hidden. That fits "Extensions must use
    existing Chrome APIs for their designated use case".
  - The docs contain no prohibition of this pattern.
- **Security:** the same as A. Any termination the keepalive cannot prevent means locked,
  never a decrypted state on disk. That covers browser exit, crash, update or a forced stop
  (A5).
- **Risk:** Chrome may change lifetime rules. The result is then mode A (more unlocks), never
  weaker security.
- **Verdict:** meets every constraint. **Recommended**, with A as the automatic fallback.

**B. Offscreen document holding the key**
- **The documented `reason`s** are: TESTING, AUDIO_PLAYBACK, IFRAME_SCRIPTING, DOM_SCRAPING,
  BLOBS, DOM_PARSER, USER_MEDIA, DISPLAY_MEDIA, WEB_RTC, CLIPBOARD, LOCAL_STORAGE, WORKERS,
  BATTERY_STATUS, MATCH_MEDIA, GEOLOCATION.
- **None of them describes holding state or a key.** Using one (for example `WORKERS` or
  `LOCAL_STORAGE`) only to keep a key alive would be a pretext. Store policy: "Extensions must
  use existing Chrome APIs for their designated use case"; misleading or unexpected behaviour
  is not allowed.
- **Verdict:** not policy-compliant for this purpose, so **not implemented or tested**, as
  instructed. An offscreen document stays possible for a real documented purpose, for example
  `CLIPBOARD`, if a later feature needs it. It must not hold the key.

**Other standards-based options checked**
- **Non-extractable key in IndexedDB:** the key is persisted on disk. That violates "no
  persistently stored derived key" and is rejected.
- **Exportable raw key in `storage.session`:** violates "never exportable" and is rejected.
- **Wrapping the session key with a second key:** `wrapKey` needs an extractable key to wrap.
  It is not possible with a non-extractable key and is rejected.
- **30 s periodic alarm as keepalive (A7):**
  - It worked in this run, but the period equals the 30 s idle timeout, so it is a race.
  - The docs conflict on the minimum period: 30 s on the lifecycle page (Chrome 120), "at most
    once every second" on the alarms page.
  - Not used as the mechanism. Alarms stay for the auto-lock deadline itself, as in 1.0.
- **Side panel as a long-lived page:** a UI surface, open only while the user keeps it open.
  It changes the compact-popup UX. Not pursued; an option for later UI work only.

## How termination is handled safely (design rule for 1.1-B)

- **Where the key lives:** only in the worker's memory. `storage.session` holds JSON metadata
  only (deadline, timeout, generation), never the key.
- **On every worker start:** a missing key means locked. The session metadata is cleared and
  the popup shows the unlock form; no error and no stale "unlocked" state.
- **Keepalive:** starts with unlock and stops with the deadline or a manual lock. The deadline
  check stays the same fail-closed gate as in 1.0 (`lib/session-policy.js`).
- **Firefox is unchanged:** the key object stays in `storage.session` (B0-1 PASS). The
  difference lives only in the platform adapter.

## Edge

- **NOT_TESTED.** In this environment Microsoft Edge 158.0.4370.45 did not answer the
  DevTools protocol, neither over `--remote-debugging-pipe` nor over `--remote-debugging-port`
  (90 s wait).
- No Edge policy blocks remote debugging (the policy keys are empty), and no other Edge
  process was running.
- Edge 158 uses the same Chromium engine version; the behaviour is expected to match
  [infer]. **This must be verified** in a CI job on a Windows runner or by a manual run before
  the decision is final.
- **Update (1.1-B1):** verified on the CI `windows-latest` runner. Edge 158.0.4370.33 passed
  the full real-popup checks of the implementation (12/12, pipe transport). See
  docs/evidence/1.1-b1.

## Remaining blockers

1. Owner decision on A+ (with A as the fallback).
2. The Edge result (CI or manual).
3. A Chrome Web Store policy review by the owner before any submission. Even a local-only
   extension must disclose its handling of "authentication information" (User data FAQ) and
   needs a privacy policy and the privacy-practices form.
4. A real-popup UX check on Chrome: reopening the popup within and after the auto-lock time.
   The spike measured the worker, not the toolbar popup.
