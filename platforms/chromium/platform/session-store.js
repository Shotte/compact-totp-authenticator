// Chromium session store (1.1-B1, decision A+ with fallback A; spikes/c1-chromium-session-key).
//
// chrome.storage.session keeps JSON values only: a CryptoKey comes back as {} (C1-A2). This
// store gives lib/service.js the same get/set/remove/clear interface as Firefox's
// storage.session, but:
// - every CryptoKey stays in this service worker's memory; storage receives only a marker
//   { $memKey: "<instance>:<n>" }. A marker from another worker instance (restart, reload,
//   browser restart) resolves to undefined, so checkSession() reports "invalid" and the
//   service locks (fail-closed). Stale metadata is also removed when the worker starts.
// - while a session record with a future deadline exists, a keepalive calls a cheap
//   extension API every 20 s ("calling an extension API resets this timer", Chrome service
//   worker lifecycle). It stops at the deadline, on lock and on any removal of the session.
//   No network, no new permission, no busy loop.
export const KEEPALIVE_MS = 20_000;
const SESSION_KEYS = ["session", "pendingImport", "pendingReplace", "pendingConnect"];

export function createSessionStore({ storage, ping, now = Date.now, timers = globalThis, instance = crypto.randomUUID() }) {
  const keys = new Map();        // marker id -> CryptoKey (this instance only)
  const ids = new WeakMap();     // CryptoKey -> marker id, so re-storing a key reuses its id
  let seq = 0;
  let timer = null;
  let deadline = 0;
  let added = null; // keys registered by the set() in progress, released if it fails
  const stats = { instance, ticks: 0, starts: 0, stops: 0, lastTick: null };

  // A new worker has no keys: whatever the previous instance left is stale. Every operation
  // waits for this cleanup, so it can never delete a session created by this instance.
  const ready = storage.remove(SESSION_KEYS).catch(() => {});

  const isKey = (v) => typeof CryptoKey !== "undefined" && v instanceof CryptoKey;
  const isPlain = (v) => v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype;
  function toStorage(v, used) {
    // Fail closed rather than hold or persist key material: an exportable key is refused, and
    // binary values never reach storage (the service stores base64 text only).
    if (isKey(v) && v.extractable) throw new TypeError("session store: exportable keys are refused");
    if (ArrayBuffer.isView(v) || v instanceof ArrayBuffer) throw new TypeError("session store: binary values are refused");
    if (isKey(v)) {
      let id = ids.get(v);
      if (!id) { id = `${instance}:${++seq}`; ids.set(v, id); keys.set(id, v); added?.push([v, id]); }
      used.add(id);
      return { $memKey: id };
    }
    if (Array.isArray(v)) return v.map((x) => toStorage(x, used));
    if (isPlain(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toStorage(x, used)]));
    return v;
  }
  function fromStorage(v) {
    if (Array.isArray(v)) return v.map(fromStorage);
    if (isPlain(v)) {
      const names = Object.keys(v);
      if (names.length === 1 && names[0] === "$memKey") return keys.get(v.$memKey); // undefined if not ours
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fromStorage(x)]));
    }
    return v;
  }

  function stopKeepalive() {
    if (timer === null) return;
    timers.clearInterval(timer);
    timer = null;
    stats.stops++;
  }
  function tick() {
    if (!(now() < deadline)) { stopKeepalive(); return; }
    stats.ticks++;
    stats.lastTick = now();
    Promise.resolve().then(ping).catch(() => {}); // a failed ping only means the worker may stop: locked
  }
  function follow(record) {
    deadline = Number.isFinite(record?.deadline) ? record.deadline : 0;
    if (!(now() < deadline)) { stopKeepalive(); return; }
    if (timer === null) { timer = timers.setInterval(tick, KEEPALIVE_MS); stats.starts++; }
  }
  function forgetAll() { keys.clear(); stopKeepalive(); deadline = 0; }

  return {
    async get(names) {
      await ready;
      return fromStorage(await storage.get(names));
    },
    async set(items) {
      await ready;
      const used = new Set();
      added = [];
      let out;
      try {
        out = toStorage(items, used);
        await storage.set(out);
      } catch (e) {
        for (const [k, id] of added) { keys.delete(id); ids.delete(k); }
        throw e;
      } finally { added = null; }
      if ("session" in items) {
        // Only keys referenced by the new session record stay; dropped ones are released.
        for (const id of [...keys.keys()]) if (!used.has(id)) keys.delete(id);
        follow(items.session);
      }
    },
    async remove(names) {
      await ready;
      await storage.remove(names);
      if ([names].flat().includes("session")) forgetAll();
    },
    async clear() {
      await ready;
      await storage.clear();
      forgetAll();
    },
    stats: () => ({ ...stats, running: timer !== null, deadline, keysInMemory: keys.size }),
  };
}
