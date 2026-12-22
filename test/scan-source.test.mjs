// Screen-region recapture source (owner's safety check of 2026-12-02): only the recorded web page,
// only while it still shows the same address; navigated, revoked or closed tabs are never captured.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createScanSources, addressFingerprint } from "../src/lib/scan-source.js";

const PAGE_A = "https://a.example.test/login?step=2fa", PAGE_B = "https://b.example.test/";
const OPTIONS = 50, SOURCE = 7, WINDOW = 1;

// Fake browser: tabs by id; the active tab is what captureVisibleTab returns (its address marker).
function fakeBrowser({ onSettle } = {}) {
  const map = new Map(), log = { captures: [], activations: [] };
  const store = { data: {}, async get(k) { return { [k]: structuredClone(this.data[k]) }; }, async set(o) { Object.assign(this.data, structuredClone(o)); } };
  let active = OPTIONS;
  map.set(OPTIONS, { id: OPTIONS, windowId: WINDOW, url: "moz-extension://x/options/options.html" });
  map.set(SOURCE, { id: SOURCE, windowId: WINDOW, url: PAGE_A });
  const tabs = {
    async get(id) { if (!map.has(id)) throw new Error("no tab"); return { ...map.get(id) }; },
    async update(id, { active: a }) { if (!map.has(id)) throw new Error("no tab"); if (a) { active = id; log.activations.push(id); } return map.get(id); },
    async query({ active: a }) { return a ? [map.get(active)] : [...map.values()]; },
    async captureVisibleTab() { const t = map.get(active); log.captures.push(t.url); log.onCapture?.(); return `data:image/png;base64,${Buffer.from(t.url ?? "").toString("base64")}`; },
  };
  const sources = createScanSources({ tabs, store, settle: async () => onSettle?.(map) });
  return { map, log, store, sources, get active() { return active; } };
}
const shown = (r) => Buffer.from(r.result.image.split(",")[1], "base64").toString();

test("recapture: the same web page is captured, then the options page is shown again", async () => {
  const b = fakeBrowser();
  await b.sources.remember({ id: OPTIONS }, await b.map.get(SOURCE));
  const r = await b.sources.recapture(OPTIONS);
  assert.equal(r.ok, true);
  assert.equal(shown(r), PAGE_A);
  assert.deepEqual(b.log.activations, [SOURCE, OPTIONS]);
  assert.equal(b.active, OPTIONS);
});

test("recapture: a tab navigated to another page is not captured and not even switched to", async () => {
  const b = fakeBrowser();
  await b.sources.remember({ id: OPTIONS }, b.map.get(SOURCE));
  b.map.get(SOURCE).url = PAGE_B; // the user opened page B in the same tab
  const r = await b.sources.recapture(OPTIONS);
  assert.deepEqual(r, { ok: false, error: "invalid", reason: "screen-source-lost" });
  assert.deepEqual([b.log.captures, b.log.activations], [[], []]);
});

test("recapture: a revoked activeTab grant (no address visible) is not captured", async () => {
  const b = fakeBrowser();
  await b.sources.remember({ id: OPTIONS }, b.map.get(SOURCE));
  delete b.map.get(SOURCE).url; // Firefox hides the address once the grant is gone
  assert.equal((await b.sources.recapture(OPTIONS)).reason, "screen-source-lost");
  assert.deepEqual(b.log.captures, []);
});

test("recapture: a closed tab, an unknown options page or a tab without a known address give no capture", async () => {
  const b = fakeBrowser();
  await b.sources.remember({ id: OPTIONS }, b.map.get(SOURCE));
  b.map.delete(SOURCE);
  assert.equal((await b.sources.recapture(OPTIONS)).reason, "screen-no-source");
  assert.equal((await b.sources.show(OPTIONS)).reason, "screen-no-source");
  assert.equal((await b.sources.recapture(99)).reason, "screen-no-source");
  const c = fakeBrowser();
  await c.sources.remember({ id: OPTIONS }, { id: SOURCE, windowId: WINDOW }); // address not visible when recorded
  assert.equal((await c.sources.recapture(OPTIONS)).reason, "screen-no-source");
  assert.deepEqual([b.log.captures, c.log.captures], [[], []]);
});

test("recapture: navigation while switching or during the capture discards the picture", async () => {
  const during = fakeBrowser({ onSettle: (map) => { map.get(SOURCE).url = PAGE_B; } });
  await during.sources.remember({ id: OPTIONS }, during.map.get(SOURCE));
  assert.equal((await during.sources.recapture(OPTIONS)).reason, "screen-source-lost");
  assert.deepEqual(during.log.captures, [], "not captured after the switch");
  assert.equal(during.active, OPTIONS, "back on the options page");
  const after = fakeBrowser();
  await after.sources.remember({ id: OPTIONS }, after.map.get(SOURCE));
  after.log.onCapture = () => { after.map.get(SOURCE).url = PAGE_B; };
  assert.equal((await after.sources.recapture(OPTIONS)).reason, "screen-source-lost", "picture taken while navigating is discarded");
});

test("recapture: only the tab id and an address fingerprint are stored, never the address", async () => {
  const b = fakeBrowser();
  await b.sources.remember({ id: OPTIONS }, b.map.get(SOURCE));
  assert.deepEqual(b.store.data.scanSources, { [OPTIONS]: { tabId: SOURCE, address: await addressFingerprint(PAGE_A) } });
  assert.equal(JSON.stringify(b.store.data).includes("example.test"), false);
  assert.match(await addressFingerprint(PAGE_A), /^[0-9a-f]{64}$/);
  assert.equal(await addressFingerprint(undefined), null);
  // Recovery action: switches to the recorded tab, captures nothing.
  b.map.get(SOURCE).url = PAGE_B;
  assert.equal((await b.sources.show(OPTIONS)).ok, true);
  assert.deepEqual([b.active, b.log.captures], [SOURCE, []]);
});

test("a reused settings tab (#84) forgets its earlier source when the new one has no address or is the tab itself", async () => {
  for (const next of [{ id: SOURCE }, { id: OPTIONS, url: "moz-extension://x/options/options.html" }]) {
    const b = fakeBrowser();
    await b.sources.remember({ id: OPTIONS }, b.map.get(SOURCE));
    await b.sources.remember({ id: OPTIONS }, next);
    assert.equal((await b.sources.recapture(OPTIONS)).reason, "screen-no-source");
  }
});
