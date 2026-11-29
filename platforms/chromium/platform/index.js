// Platform adapter, Chromium (Chrome >= 148, Edge; best effort: Brave, Vivaldi, Opera).
// Replaces src/platform/index.js in the Chromium build (scripts/build-targets.mjs).
// The session key lives only in this service worker's memory (session-store.js).
import { createSessionStore } from "./session-store.js";

const store = createSessionStore({
  storage: browser.storage.session,
  // Keepalive API: cheap, no permission, no network. Its only purpose here is the documented
  // effect that an extension API call resets the service worker's idle timer.
  ping: () => browser.runtime.getPlatformInfo(),
});

export const session = store;
// Diagnostics for the Chromium checks (test/chromium): counters only, no key, no secret.
globalThis.ctaKeepaliveStats = store.stats;
