// #84: which settings tab a popup scan may use. Real BroadcastChannels, fake tabs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createScanTabs, answerScans } from "../src/lib/scan-tab.js";

let n = 0;
function setup({ pages, incognito = {}, replyMs = 100 }) {
  const name = `scan-test-${process.pid}-${n++}`, log = [], channels = [];
  for (const p of pages) {
    channels.push(answerScans({ tabId: p.id, channel: new BroadcastChannel(name), start: (m) => log.push(`start ${p.id} ${m}`),
      isFree: typeof p.free === "function" ? p.free : () => p.free }));
  }
  const scan = createScanTabs({ replyMs, pages: async () => pages.length, open: () => new BroadcastChannel(name),
    tabs: { get: async (id) => ({ id, windowId: 1, incognito: !!incognito[id] }), update: async (id) => { log.push(`activate ${id}`); } } });
  return { scan, log, close: () => channels.forEach((c) => c.close()) };
}
const source = { id: 1, incognito: false };

test("a free settings tab is activated, prepared and started once, in this order", async () => {
  const s = setup({ pages: [{ id: 5, free: true }] });
  try {
    const tab = await s.scan.reuse("link", source, async (t) => { s.log.push(`before ${t.id}`); });
    assert.equal(tab.id, 5);
    assert.deepEqual(s.log, ["activate 5", "before 5", "start 5 link"]);
  } finally { s.close(); }
});

test("a tab in use is not touched; another free one is used; several free ones start only one scan", async () => {
  const s = setup({ pages: [{ id: 5, free: false }, { id: 6, free: true }, { id: 7, free: true }] });
  try {
    const tab = await s.scan.reuse("held", source);
    assert.ok([6, 7].includes(tab.id));
    assert.deepEqual(s.log, [`activate ${tab.id}`, `start ${tab.id} held`]);
  } finally { s.close(); }
});

test("no tab: only tabs in use, none open, private browsing mismatch, or an unknown method", async () => {
  for (const [opts, method] of [[{ pages: [{ id: 5, free: false }] }, "link"], [{ pages: [] }, "link"],
    [{ pages: [{ id: 5, free: true }], incognito: { 5: true } }, "link"], [{ pages: [{ id: 5, free: true }] }, "javascript"]]) {
    const s = setup(opts);
    try {
      assert.equal(await s.scan.reuse(method, source), null);
      assert.equal(s.log.some((x) => x.startsWith("start")), false);
    } finally { s.close(); }
  }
});

test("input typed between the question and the start wins: the page refuses, a new tab opens", async () => {
  let asked = 0;
  const s = setup({ pages: [{ id: 5, free: () => asked++ === 0 }] });
  try {
    assert.equal(await s.scan.reuse("link", source), null);
    assert.deepEqual(s.log, ["activate 5"]);
  } finally { s.close(); }
});

test("a page that never answers only costs the reply time; an error never blocks the scan", async () => {
  const silent = createScanTabs({ replyMs: 30, pages: async () => 1, open: () => new BroadcastChannel(`silent-${process.pid}`), tabs: {} });
  assert.equal(await silent.reuse("link", source), null);
  const broken = createScanTabs({ pages: async () => { throw new Error("no contexts"); }, tabs: {} });
  assert.equal(await broken.reuse("link", source), null);
});
