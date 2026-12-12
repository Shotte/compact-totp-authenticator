// S1: Chrome and Edge expose the promise-based extension API as `chrome`; the spike code uses
// `browser` (Firefox). Imported first by spike.js and background.js; a no-op in Firefox.
globalThis.browser ??= globalThis.chrome;
