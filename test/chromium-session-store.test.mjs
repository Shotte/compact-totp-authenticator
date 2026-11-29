// Chromium session store (1.1-B1): key only in memory, JSON-only storage, fail-closed on a new
// worker instance, keepalive bounded by the session deadline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createSessionStore, KEEPALIVE_MS } from "../platforms/chromium/platform/session-store.js";
import { checkSession, newSession, touch } from "../src/lib/session-policy.js";

// chrome.storage.session semantics: JSON values only (a CryptoKey becomes {}).
function jsonStorage() {
  let data = {};
  const pick = (names) => (names == null ? Object.keys(data) : [names].flat());
  return {
    raw: () => JSON.parse(JSON.stringify(data)),
    async get(names) { const o = {}; for (const k of pick(names)) if (k in data) o[k] = JSON.parse(JSON.stringify(data[k])); return o; },
    async set(items) { for (const [k, v] of Object.entries(items)) data[k] = JSON.parse(JSON.stringify(v)); },
    async remove(names) { for (const k of [names].flat()) delete data[k]; },
    async clear() { data = {}; },
  };
}
function fakeTimers() {
  const t = { next: 1, active: new Map() };
  t.setInterval = (fn, ms) => { const id = t.next++; t.active.set(id, { fn, ms }); return id; };
  t.clearInterval = (id) => { t.active.delete(id); };
  t.fire = () => { for (const { fn } of [...t.active.values()]) fn(); };
  return t;
}
const aesKey = () => crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);

test("the key stays in memory: storage holds a marker, never a CryptoKey", async () => {
  const storage = jsonStorage(), timers = fakeTimers();
  let clock = 1_000;
  const store = createSessionStore({ storage, ping: () => {}, now: () => clock, timers, instance: "w1" });
  const key = await aesKey();
  await store.set({ session: { ...newSession(key, clock, 60_000), id: "s", generation: "g" } });
  const raw = storage.raw();
  assert.deepEqual(raw.session.key, { $memKey: "w1:1" });
  assert.doesNotMatch(JSON.stringify(raw), /"k"|alg|kty/, "no key material in storage");
  const { session } = await store.get("session");
  assert.equal(session.key, key, "same CryptoKey object in the same instance");
  assert.equal(checkSession(session, clock), "ok");
  // Re-storing the same key (activity) reuses its marker; nothing accumulates.
  await store.set({ session: touch(session, clock + 1, 60_000) });
  assert.equal(store.stats().keysInMemory, 1);
  assert.deepEqual(storage.raw().session.key, { $memKey: "w1:1" });
});

test("a new worker instance cannot use stale metadata: locked, and the stale record is removed", async () => {
  const storage = jsonStorage();
  let clock = 1_000;
  const first = createSessionStore({ storage, ping: () => {}, now: () => clock, timers: fakeTimers(), instance: "w1" });
  await first.set({ session: { ...newSession(await aesKey(), clock, 600_000), id: "s", generation: "g" }, pendingImport: { sessionId: "s" } });
  // Without the startup cleanup, a marker from another instance resolves to no key.
  await storage.set({ session: storage.raw().session });
  const second = createSessionStore({ storage, ping: () => {}, now: () => clock, timers: fakeTimers(), instance: "w2" });
  const { session } = await second.get("session");
  assert.equal(session, undefined, "the startup cleanup removed the stale session");
  assert.equal((await storage.get("pendingImport")).pendingImport, undefined);
  // Stale metadata written after the cleanup (as a page could) still never yields a key.
  await storage.set({ session: { key: { $memKey: "w1:1" }, timeoutMs: 600_000, lastActivity: clock, deadline: clock + 600_000, id: "x", generation: "g" } });
  const { session: forged } = await second.get("session");
  assert.equal(forged.key, undefined);
  assert.equal(checkSession(forged, clock), "invalid", "the service gate locks");
});

test("keepalive: starts with a session, pings every 20 s, stops at the deadline", async () => {
  const timers = fakeTimers();
  let clock = 0, pings = 0;
  const store = createSessionStore({ storage: jsonStorage(), ping: () => { pings++; }, now: () => clock, timers, instance: "w1" });
  await store.set({ session: { ...newSession(await aesKey(), clock, 60_000), id: "s", generation: "g" } });
  assert.equal(timers.active.size, 1);
  assert.equal([...timers.active.values()][0].ms, KEEPALIVE_MS);
  for (const t of [20_000, 40_000]) { clock = t; timers.fire(); }
  await Promise.resolve(); await Promise.resolve();
  assert.equal(pings, 2);
  clock = 60_000; timers.fire(); // at the deadline: no ping, timer gone
  await Promise.resolve();
  assert.equal(pings, 2);
  assert.equal(timers.active.size, 0);
  assert.equal(store.stats().running, false);
});

test("keepalive stops on lock (session removed) and on clear; the key is released", async () => {
  for (const end of ["remove", "clear"]) {
    const timers = fakeTimers();
    const store = createSessionStore({ storage: jsonStorage(), ping: () => {}, now: () => 0, timers, instance: "w1" });
    await store.set({ session: { ...newSession(await aesKey(), 0, 60_000), id: "s", generation: "g" } });
    assert.equal(timers.active.size, 1);
    if (end === "remove") await store.remove(["session", "pendingImport", "pendingReplace"]); else await store.clear();
    assert.equal(timers.active.size, 0, end);
    assert.equal(store.stats().keysInMemory, 0, end);
  }
});

test("removing other keys keeps the session; a dropped replace key is released", async () => {
  const timers = fakeTimers();
  const store = createSessionStore({ storage: jsonStorage(), ping: () => {}, now: () => 0, timers, instance: "w1" });
  const s = { ...newSession(await aesKey(), 0, 60_000), id: "s", generation: "g" };
  await store.set({ session: { ...s, replaceKey: await aesKey() }, pendingReplace: { staged: { iv: "AA", ct: "BB" } } });
  assert.equal(store.stats().keysInMemory, 2);
  await store.remove("pendingReplace");
  assert.equal(timers.active.size, 1, "session still active");
  await store.set({ session: s }); // dropReplace writes the record without replaceKey
  assert.equal(store.stats().keysInMemory, 1);
  assert.deepEqual((await store.get("pendingReplace")), {});
});

test("an expired or missing deadline never starts a keepalive", async () => {
  const timers = fakeTimers();
  const store = createSessionStore({ storage: jsonStorage(), ping: () => {}, now: () => 100, timers, instance: "w1" });
  await store.set({ session: { key: await aesKey(), timeoutMs: 50, lastActivity: 0, deadline: 50 } });
  assert.equal(timers.active.size, 0);
  await store.set({ session: { key: await aesKey() } });
  assert.equal(timers.active.size, 0);
});
