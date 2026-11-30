// Platform adapter, Firefox (the default and the 1.0 behaviour). The Chromium build replaces
// this file with platforms/chromium/platform/index.js (scripts/build-targets.mjs).
// Firefox keeps the non-extractable session CryptoKey inside storage.session (spike B0-1).
export const session = browser.storage.session;
