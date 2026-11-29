// lib/service.js on the Chromium session store (1.1-B1): the unchanged service with JSON-only
// session storage and the key in worker memory. Synthetic secrets only; real PBKDF2.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createService } from "../src/lib/service.js";
import { createSessionStore } from "../platforms/chromium/platform/session-store.js";
import { syntheticSecret } from "./helpers/fixtures.mjs";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";

const PW = "chromium master password", EXP = "chromium export password";
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r.result; };
const err = (r) => { assert.equal(r.ok, false, JSON.stringify(r)); return r.error; };

function jsonStorage() {
  let data = {};
  return {
    raw: () => JSON.stringify(data),
    async get(names) { const o = {}; for (const k of (names == null ? Object.keys(data) : [names].flat())) if (k in data) o[k] = JSON.parse(JSON.stringify(data[k])); return o; },
    async set(items) { for (const [k, v] of Object.entries(items)) data[k] = JSON.parse(JSON.stringify(v)); },
    async remove(names) { for (const k of [names].flat()) delete data[k]; },
    async clear() { data = {}; },
  };
}
function timers() {
  const t = { active: new Map(), n: 0 };
  t.setInterval = (fn, ms) => { t.active.set(++t.n, { fn, ms }); return t.n; };
  t.clearInterval = (id) => t.active.delete(id);
  return t;
}
// One "worker instance": a session store and a service over shared storage areas.
function worker(env, name) {
  const tm = timers();
  const store = createSessionStore({ storage: env.sessionStorage, ping: () => {}, now: env.clk.now, timers: tm, instance: name });
  const svc = createService({ session: store, local: env.local, alarms: env.alarms, now: env.clk.now });
  return { store, tm, call: (cmd, args = {}) => svc.handle({ cmd, ...args }), svc };
}
async function setupEnv(n = 3) {
  const env = { sessionStorage: jsonStorage(), local: fakeArea(), alarms: fakeAlarms(), clk: clock() };
  env.w = worker(env, "w1");
  ok(await env.w.call("setup", { password: PW, confirm: PW }));
  let revision = 1;
  for (let i = 0; i < n; i++) ({ revision } = ok(await env.w.call("addAccount", { revision, account: { name: `Acct ${i}`, secret: syntheticSecret(i) } })));
  return env;
}

test("setup, codes and lock work; storage never holds a key; keepalive follows the session", async () => {
  const env = await setupEnv();
  assert.equal(ok(await env.w.call("getCodes")).codes.length, 3);
  assert.doesNotMatch(env.sessionStorage.raw(), /CryptoKey|"kty"|"k":/);
  assert.match(env.sessionStorage.raw(), /\$memKey/);
  assert.equal(env.w.tm.active.size, 1, "keepalive while unlocked");
  ok(await env.w.call("lock"));
  assert.equal(env.w.tm.active.size, 0, "no keepalive after lock");
  assert.equal(err(await env.w.call("getCodes")), "locked");
  ok(await env.w.call("unlock", { password: PW }));
  assert.equal(ok(await env.w.call("getCodes")).codes.length, 3);
});

test("a restarted worker is locked: stale metadata never unlocks, the vault stays intact", async () => {
  const env = await setupEnv();
  const stale = env.sessionStorage.raw();
  const w2 = worker(env, "w2"); // worker termination, browser restart or extension reload
  assert.equal(ok(await w2.call("status")).unlocked, false);
  assert.equal(err(await w2.call("getCodes")), "locked");
  // Stale metadata put back after the restart cleanup (as a page could write it).
  await env.sessionStorage.set(JSON.parse(stale));
  assert.equal(ok(await w2.call("status")).unlocked, false);
  assert.equal(err(await w2.call("getCodes")), "locked");
  assert.equal(w2.tm.active.size, 0, "a locked worker runs no keepalive");
  ok(await w2.call("unlock", { password: PW }));
  assert.equal(ok(await w2.call("getCodes")).codes.length, 3, "the vault is unchanged");
});

test("the deadline locks; activity moves the keepalive deadline", async () => {
  const env = await setupEnv(1);
  const d0 = env.w.store.stats().deadline;
  env.clk.advance(60_000);
  ok(await env.w.call("activity"));
  assert.equal(env.w.store.stats().deadline, d0 + 60_000);
  env.clk.advance(15 * 60_000); // default auto-lock 15 min since the last activity
  assert.equal(err(await env.w.call("getCodes")), "locked");
  assert.equal(env.w.tm.active.size, 0);
});

test("checked replacement works with the replace key in memory; an encrypted export round-trips", async () => {
  const env = await setupEnv(2);
  const text = ok(await env.w.call("exportVault", { password: PW, kind: "encrypted", exportPassword: EXP, confirm: EXP })).text;
  // A second installation (another browser, same format) restores it.
  const other = { sessionStorage: jsonStorage(), local: fakeArea(), alarms: fakeAlarms(), clk: clock() };
  other.w = worker(other, "o1");
  ok(await other.w.call("setup", { password: "other master password", confirm: "other master password" }));
  const pre = ok(await other.w.call("replacePreview", { text, password: EXP, masterPassword: "other master password" }));
  assert.match(other.sessionStorage.raw(), /pendingReplace/);
  assert.equal(other.w.store.stats().keysInMemory, 2, "session key and replace key, both in memory only");
  ok(await other.w.call("replaceApply", { token: pre.token }));
  assert.deepEqual(ok(await other.w.call("listAccounts")).accounts.map((a) => a.name).sort(), ["Acct 0", "Acct 1"]);
  assert.equal(other.w.store.stats().keysInMemory, 1, "replace key released");
});
