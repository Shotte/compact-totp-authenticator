// Shared vault (#24): the real background service on several simulated devices against a WebDAV server
// in memory. Synthetic data only.
import test from "node:test";
import assert from "node:assert/strict";
import { createService, levelOf } from "../src/lib/service.js";
import { createWebdav, fileUrl, originOf, covers, FILE_NAME } from "../src/lib/webdav.js";
import { MAX_SHARED_LENGTH, parseShared, openShared, sealShared } from "../src/lib/shared-file.js";
import { deriveKey, importRaw } from "../src/lib/kdf.js";
import { openVault, sealVault } from "../src/lib/vault.js";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";
import { fakeWebdav } from "./helpers/fake-webdav.mjs";

const PW = "synthetic shared pw 1", LOCAL = "synthetic local pw 1", OTHER = "synthetic local pw 2"; // shared; local on the first and the other device
const ACCESS = { address: "https://cloud.example.org", user: "tester", appPassword: "synthetic-app-password" };
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const account = (n, name = `Example ${n}`) => ({ name, url: "", secret: "A".repeat(14) + B32[n >> 5] + B32[n & 31] });

function device(server) {
  const session = fakeArea(), local = fakeArea(), alarms = fakeAlarms(), time = clock();
  const svc = createService({ session, local, alarms, now: time.now, transport: createWebdav({ fetch: server.fetch, maxLength: MAX_SHARED_LENGTH, pause: server.pause, allowed: async () => !server.rules.denied }) });
  const raw = (cmd, args) => svc.handle({ cmd, ...args });
  const call = async (cmd, args) => { const r = await raw(cmd, args); assert.ok(r.ok, `${cmd}: ${r.error} ${r.reason}`); return r.result; };
  const list = async () => (await call("listAccounts")).accounts;
  // Every sync ends with one write of its status, whether it worked or not: the sign that it is over (#195).
  const set = local.set;
  local.set = async (items) => { await set(items); if ("sync_status" in items) d.syncs++; };
  const d = { syncs: 0, svc, session, local, alarms, time, raw, call, list,
    reason: async (cmd, args) => { const r = await raw(cmd, args); assert.ok(!r.ok, `${cmd} should fail`); return r.reason ?? r.error; },
    names: async () => (await list()).map((a) => a.name).sort(),
    setup: async (pw, ...accounts) => { d.pw = pw; await call("setup", { password: pw, confirm: pw }); for (const a of accounts) await d.add(a); return d; },
    add: async (a) => call("addAccount", { account: a, revision: (await call("listAccounts")).revision }),
    rename: async (from, to) => { const { accounts, revision } = await call("listAccounts"); return call("updateAccount", { id: accounts.find((a) => a.name === from).id, patch: { name: to }, revision }); },
    order: async () => (await list()).map((a) => a.name.replace("Example ", "")).join(" "),
    move: async (name, toIndex) => { const { accounts, revision } = await call("listAccounts"); return call("moveAccount", { id: accounts.find((a) => a.name === name).id, toIndex, revision }); },
    remove: async (name) => { const { accounts, revision } = await call("listAccounts"); return call("deleteAccount", { id: accounts.find((a) => a.name === name).id, revision }); },
    sync: () => call("syncNow"),
    connect: async (masterPassword, sharedPassword = PW) => { const p = await call("syncPreview", { ...ACCESS, masterPassword, sharedPassword }); await call("syncConnect", { token: p.token }); return p; } };
  return d;
}
// The automatic sync after a change runs in the background; the server can hold it back.
async function offline(server, fn) { server.rules.offline = true; try { await fn(); await settle(); } finally { server.rules.offline = false; } }
const settle = () => new Promise((r) => setTimeout(r, 30));
// Waits for something that can be observed; the limit only ends a wait that would never end.
async function until(what, seen) {
  for (const end = Date.now() + 10_000; !(await seen()); await new Promise((r) => setTimeout(r, 5))) assert.ok(Date.now() < end, `not seen within 10 s: ${what}`);
}
async function pair(...accounts) {
  const server = fakeWebdav();
  const a = await device(server).setup(LOCAL, ...accounts);
  await a.call("syncCreate", { ...ACCESS, masterPassword: LOCAL, sharedPassword: PW, sharedConfirm: PW });
  const b = await device(server).setup(OTHER);
  await b.connect(OTHER);
  await b.sync(); await a.sync();
  return { server, a, b };
}

test("address: Nextcloud, WebDAV, port, rejected forms", () => {
  assert.equal(fileUrl("cloud.example.org", "a b"), `https://cloud.example.org/remote.php/dav/files/a%20b/${FILE_NAME}`);
  assert.equal(fileUrl("https://example.org:8443/nc/index.php/apps/files", "u"), `https://example.org:8443/nc/remote.php/dav/files/u/${FILE_NAME}`);
  assert.equal(fileUrl("https://example.org/remote.php/dav/files/u/CTA/", "u"), `https://example.org/remote.php/dav/files/u/CTA/${FILE_NAME}`);
  assert.equal(originOf("https://example.org:8443/x"), "https://example.org/*");
  for (const bad of ["http://example.org", "https://u:p@example.org", "ftp://example.org", "", "https://"]) assert.throws(() => fileUrl(bad, "u"));
});

test("a fresh profile opens the shared vault with only the file and the shared password, and keeps its own local password", async () => {
  const server = fakeWebdav();
  const a = await device(server).setup(LOCAL, account(1), account(2));
  await a.call("syncCreate", { ...ACCESS, masterPassword: LOCAL, sharedPassword: PW, sharedConfirm: PW });
  const text = [...server.files.values()][0];
  for (const leak of ["Example", account(1).secret, "tester", ACCESS.appPassword]) assert.ok(!text.includes(leak));

  const b = await device(server).setup(OTHER);
  const p = await b.connect(OTHER);
  assert.equal(p.incoming.count, 2);
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"]);
  await b.call("lock");
  assert.equal(await b.reason("unlock", { password: PW }), "unlock"); // each device keeps its own password
  await b.call("unlock", { password: OTHER });
  const codes = async (d) => (await d.call("getCodes")).codes.map((c) => c.code).sort();
  assert.deepEqual(await codes(b), await codes(a));
});

test("two devices add different entries", async () => {
  const { server, a, b } = await pair(account(1));
  await offline(server, async () => { await a.add(account(2)); await b.add(account(3)); });
  await a.sync(); await b.sync(); await a.sync();
  assert.deepEqual(await a.names(), ["Example 1", "Example 2", "Example 3"]);
  assert.deepEqual(await b.names(), await a.names());
});

test("both edit the same entry: one applies on both, the other waits for review and can be restored", async () => {
  const { server, a, b } = await pair(account(1));
  await offline(server, async () => { await a.rename("Example 1", "From A"); await b.rename("Example 1", "From B"); });
  await a.sync(); await b.sync(); await a.sync();
  assert.deepEqual(await a.names(), await b.names());
  const [item] = (await a.call("syncInfo")).review;
  assert.deepEqual([...(await a.names()), item.name].sort(), ["From A", "From B"]);
  assert.equal(item.kind, "changed");
  await a.call("syncDecide", { rid: item.rid, restore: true });
  await a.sync(); await b.sync();
  assert.deepEqual(await b.names(), [item.name]);
  assert.deepEqual((await b.call("syncInfo")).review, []);
});

test("order: moves in both directions, adding after a manual sort, and reconnecting after offline changes", async () => {
  const { server, a, b } = await pair(account(1), account(2), account(3), account(4));
  assert.equal(await b.order(), "1 2 3 4");
  await a.move("Example 4", 0); await a.sync(); await b.sync();
  assert.equal(await b.order(), "4 1 2 3");
  await b.move("Example 1", 3); await b.add(account(5)); await b.sync(); await a.sync();
  assert.equal(await a.order(), "4 2 3 1 5");
  await offline(server, async () => { await a.move("Example 5", 0); await a.remove("Example 2"); await a.add(account(6)); await b.move("Example 4", 3); await b.add(account(7)); });
  await a.sync(); await b.sync(); await a.sync();
  assert.equal(await a.order(), "5 3 1 4 6 7");
  assert.equal(await b.order(), await a.order());
  assert.deepEqual((await a.call("syncInfo")).review, []);
  server.log.length = 0;
  await b.sync(); await a.sync();
  assert.ok(!server.log.some((l) => l.startsWith("PUT")), "nothing left to write");
});

test("order: the first connection keeps the shared order; a file without positions is read and completed", async () => {
  const server = fakeWebdav();
  const a = await device(server).setup(LOCAL, account(1), account(2), account(3));
  await a.move("Example 3", 0);
  await a.call("syncCreate", { ...ACCESS, masterPassword: LOCAL, sharedPassword: PW, sharedConfirm: PW });
  const [url] = server.files.keys(), file = parseShared(server.files.get(url)), key = await deriveKey(PW, file.kdf);
  const state = await openShared(key, file);
  for (const e of Object.values(state.entries)) { assert.ok(e.pos); delete e.pos; }
  server.files.set(url, await sealShared(key, file.kdf, state));
  const b = await device(server).setup(OTHER, account(5), account(1), account(4));
  await b.connect(OTHER);
  assert.equal(await b.order(), "3 1 2 5 4");
  await b.sync(); await a.sync();
  assert.equal(await a.order(), "3 1 2 5 4");
});

test("a page can go on after its own change was synchronized, but not after the list changed", async () => {
  const { server, a, b } = await pair(account(1), account(2), account(3));
  const id = (await a.list())[0].id;
  let { revision } = await a.call("listAccounts");
  for (const toIndex of [1, 2]) { ({ revision } = await a.call("moveAccount", { id, toIndex, revision })); await settle(); await a.sync(); }
  assert.ok((await a.call("listAccounts")).revision > revision, "the sync stored its state meanwhile");
  assert.equal(await a.order(), "2 3 1");
  const old = revision;
  ({ revision } = await a.call("moveAccount", { id, toIndex: 0, revision }));
  assert.equal(await a.reason("moveAccount", { id, toIndex: 1, revision: old }), "conflict"); // changed here
  await settle(); await a.sync(); await b.sync();
  await b.move("Example 3", 0); await b.sync(); await a.sync();
  assert.equal(await a.reason("moveAccount", { id, toIndex: 0, revision }), "conflict"); // changed by the other device
  assert.equal(await a.order(), "3 1 2");
});

test("an offline device does not bring a deleted entry back; an edited one waits for review", async () => {
  const { server, a, b } = await pair(account(1), account(2), account(3));
  await offline(server, async () => { await a.remove("Example 1"); await a.remove("Example 2"); await b.rename("Example 2", "Edited offline"); await b.add(account(4)); });
  await a.sync(); await b.sync(); await a.sync();
  assert.deepEqual(await a.names(), ["Example 3", "Example 4"]);
  assert.deepEqual(await b.names(), await a.names());
  const { review } = await b.call("syncInfo");
  assert.deepEqual(review.map((r) => [r.name, r.kind, r.local]), [["Edited offline", "deleted", true]]);
});

test("another device writes between download and upload, even within the same second: nothing is overwritten", async () => {
  const { server, a, b } = await pair(account(1));
  await offline(server, async () => { await a.add(account(2)); await b.add(account(3)); });
  const [url] = server.files.keys(), before = server.files.get(url), second = () => Math.floor(server.clock.t / 1000);
  await b.sync();
  const fromB = server.files.get(url);
  // a downloads a version written in this very second; b's upload arrives just before a's
  server.files.set(url, before); server.changed.set(url, second());
  server.rules.beforePut = () => { server.files.set(url, fromB); server.changed.set(url, second()); };
  server.log.length = 0;
  await a.sync();
  assert.equal(server.log.filter((l) => l.startsWith("PUT")).length, 2, "refused once, then merged and written");
  assert.deepEqual(await a.names(), ["Example 1", "Example 2", "Example 3"]);
  await b.sync();
  assert.deepEqual(await b.names(), await a.names());
});

test("connecting a device with entries: the preview names what happens, nothing is written before, nothing is lost", async () => {
  const { server, a } = await pair(account(1), account(2), account(5));
  await a.remove("Example 5"); await a.sync();
  const c = await device(server).setup(OTHER, account(2), account(1, "Other name"), account(5), account(3));
  const before = structuredClone(c.local.map.get("vault")), file = [...server.files.values()][0];
  const p = await c.call("syncPreview", { ...ACCESS, masterPassword: OTHER, sharedPassword: PW });
  assert.deepEqual([p.total, p.incoming.names, p.added.names, p.both.names, p.review.names], [4, [], ["Example 3"], ["Example 2"], ["Other name", "Example 5"]]);
  assert.deepEqual(c.local.map.get("vault"), before);
  assert.equal([...server.files.values()][0], file);
  assert.ok(!JSON.stringify(c.session.map.get("pendingConnect")).includes(ACCESS.appPassword));
  await c.call("syncConnect", { token: p.token });
  assert.equal(await c.reason("syncConnect", { token: p.token }), "sync-changed"); // single use
  assert.deepEqual(await c.names(), ["Example 1", "Example 2", "Example 3"]);
  assert.deepEqual((await c.call("syncInfo")).review.map((r) => r.name).sort(), ["Example 5", "Other name"]);
  await c.sync(); await a.sync();
  assert.deepEqual(await a.names(), ["Example 1", "Example 2", "Example 3"]);
});

test("the preview expires, and a changed vault makes it invalid", async () => {
  const { server } = await pair(account(1));
  const c = await device(server).setup(OTHER);
  let p = await c.call("syncPreview", { ...ACCESS, masterPassword: OTHER, sharedPassword: PW });
  c.time.advance(181_000);
  assert.equal(await c.reason("syncConnect", { token: p.token }), "sync-changed");
  p = await c.call("syncPreview", { ...ACCESS, masterPassword: OTHER, sharedPassword: PW });
  await c.add(account(7));
  assert.equal(await c.reason("syncConnect", { token: p.token }), "sync-changed");
  p = await c.call("syncPreview", { ...ACCESS, masterPassword: OTHER, sharedPassword: PW });
  assert.ok(c.session.map.get("pendingConnect"));
  await c.call("syncCancel");
  assert.equal(c.session.map.get("pendingConnect"), undefined);
  assert.equal(await c.reason("syncConnect", { token: p.token }), "sync-changed");
});

test("setup errors say what is wrong and change nothing", async () => {
  const { server } = await pair(account(1));
  const c = await device(server).setup(OTHER, account(2));
  const vault = structuredClone(c.local.map.get("vault"));
  const args = { ...ACCESS, masterPassword: OTHER, sharedPassword: PW };
  assert.equal(await c.reason("syncPreview", { ...args, masterPassword: "wrong password 1" }), "current-password");
  assert.equal(await c.reason("syncPreview", { ...args, sharedPassword: "wrong password 1" }), "sync-password");
  assert.equal(await c.reason("syncPreview", { ...args, appPassword: "wrong" }), "sync-login");
  assert.equal(await c.reason("syncPreview", { ...args, address: "http://cloud.example.org" }), "sync-address");
  assert.equal(await c.reason("syncPreview", { ...args, address: "https://other.example.org" }), "sync-missing");
  assert.equal(await c.reason("syncCreate", { ...args, sharedConfirm: PW }), "sync-exists");
  assert.equal(await c.reason("syncCreate", { ...args, sharedConfirm: "another one" }), "password-mismatch");
  assert.equal(await c.reason("syncCreate", { ...args, sharedPassword: "short", sharedConfirm: "short" }), "password-short");
  for (const [rule, value] of [["ignoreConditions", true], ["noTag", true]]) {
    server.rules[rule] = value;
    assert.equal(await c.reason("syncPreview", args), "sync-unsafe");
    server.rules[rule] = false;
  }
  server.rules.ignoreConditions = true;
  assert.equal(await c.reason("syncCreate", { ...args, sharedConfirm: PW, address: "https://other.example.org" }), "sync-unsafe");
  server.rules.ignoreConditions = false;
  assert.deepEqual(c.local.map.get("vault"), vault);
  assert.deepEqual([...server.files.keys()].filter((k) => k.includes(".test-")), [], "test files are removed");
});

test("a file locked by another device's write is tried again, for download and upload", async () => {
  const { server, a, b } = await pair(account(1));
  await offline(server, () => a.add(account(2)));
  server.rules.locked = 2;
  server.rules.beforePut = () => { server.rules.locked = 1; };
  server.log.length = 0;
  await a.sync();
  assert.ok(server.log.filter((l) => l.startsWith("PUT")).length >= 2, "the locked upload was repeated");
  await b.sync();
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"]);
});

test("an upload the server let through unseen is repaired by the next sync of the other device", async () => {
  const { server, a, b } = await pair(account(1));
  const [url] = server.files.keys(), before = server.files.get(url);
  await a.add(account(2)); await settle();
  server.files.set(url, before); // a's update vanished from the server
  await b.add(account(3)); await settle();
  await a.sync(); await b.sync();
  assert.deepEqual(await b.names(), ["Example 1", "Example 2", "Example 3"]);
});

test("a proxy that weakens the version tag still works", async () => {
  const server = fakeWebdav();
  server.rules.weak = true;
  const a = await device(server).setup(LOCAL, account(1));
  await a.call("syncCreate", { ...ACCESS, masterPassword: LOCAL, sharedPassword: PW, sharedConfirm: PW });
  await a.add(account(2)); await a.sync();
  const b = await device(server).setup(OTHER);
  await b.connect(OTHER);
  assert.equal((await b.names()).length, 2);
});

test("a failed upload while creating leaves an ordinary, unconnected vault", async () => {
  const server = fakeWebdav();
  const a = await device(server).setup(LOCAL, account(1));
  server.rules.beforePut = () => { server.rules.fail = 507; };
  assert.equal(await a.reason("syncCreate", { ...ACCESS, masterPassword: LOCAL, sharedPassword: PW, sharedConfirm: PW }), "sync-full");
  assert.deepEqual(await a.call("syncInfo"), { connected: false });
  assert.equal(a.alarms.alarms.has("sync"), false); // background.js: no alarm = not connected, permissions go back
  assert.deepEqual(await a.names(), ["Example 1"]);
});

test("offline, refused login, missing or damaged file: codes stay, the status says why, nothing is overwritten", async () => {
  const { server, a } = await pair(account(1));
  const [url] = server.files.keys(), good = server.files.get(url);
  const fails = async (reason) => { assert.equal(await a.reason("syncNow"), reason); assert.equal((await a.call("syncInfo")).error, reason); assert.equal((await a.call("getCodes")).codes.length, 1); };
  server.rules.offline = true; await fails("sync-network"); server.rules.offline = false;
  server.rules.fail = 503; await fails("sync-server"); server.rules.fail = 0;
  server.files.delete(url); await fails("sync-missing"); assert.equal(server.files.size, 0);
  const f = JSON.parse(good);
  for (const [text, reason] of [["not json", "sync-damaged"], [JSON.stringify({ ...f, version: 2 }), "sync-newer"],
    [JSON.stringify({ ...f, ciphertext: `AAAA${f.ciphertext.slice(4)}` }), "sync-damaged"],
    [JSON.stringify({ ...f, kdf: { ...f.kdf, salt: btoa("0123456789abcdef") } }), "sync-password-changed"]]) {
    server.files.set(url, text);
    await fails(reason);
    assert.equal(server.files.get(url), text);
  }
  server.files.set(url, good);
  server.rules.fail = 401; await fails("sync-login"); server.rules.fail = 0;
  server.log.length = 0;
  await a.add(account(2)); await settle();
  assert.deepEqual(server.log, [], "no automatic retry after a refused login");
  await a.sync();
  assert.equal((await a.call("syncInfo")).error, null);
});

test("an older copy on the server restores nothing and is replaced", async () => {
  const { server, a, b } = await pair(account(1), account(2));
  const [url] = server.files.keys(), old = server.files.get(url);
  await a.remove("Example 1"); await a.sync(); await b.sync();
  server.files.set(url, old);
  await b.sync(); await a.sync();
  assert.deepEqual([await a.names(), await b.names()], [["Example 2"], ["Example 2"]]);
  assert.notEqual(server.files.get(url), old);
});

test("a mass deletion asks first, in both directions", async () => {
  const six = [1, 2, 3, 4, 5, 6].map((n) => account(n));
  const { server, a, b } = await pair(...six);
  await offline(server, async () => { for (let n = 1; n <= 5; n++) await a.remove(`Example ${n}`); });
  assert.equal(await a.reason("syncNow"), "sync-confirm-out");
  assert.equal((await b.call("syncNow")).changed, false);
  await a.call("syncNow", { confirmed: true });
  assert.equal(await b.reason("syncNow"), "sync-confirm-in");
  assert.equal((await b.names()).length, 6);
  await b.call("syncNow", { confirmed: true });
  assert.deepEqual(await b.names(), ["Example 6"]);
});

test("changes and the unlock sync by themselves; a locked vault does not", async () => {
  const { server, a, b } = await pair(account(1));
  await a.add(account(2));
  await settle();
  await b.call("lock");
  server.log.length = 0;
  await b.svc.onSyncAlarm();
  assert.deepEqual(server.log, []);
  await b.call("unlock", { password: OTHER });
  await settle();
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"]);
  server.log.length = 0;
  await b.sync();
  assert.equal(server.log.length, 1, "nothing to do: one download, no upload");
});

test("disconnecting keeps the entries and forgets the access; reconnecting loses nothing", async () => {
  const { server, a, b } = await pair(account(1));
  await b.call("syncStop");
  assert.deepEqual(await b.call("syncInfo"), { connected: false });
  assert.deepEqual(await b.names(), ["Example 1"]);
  await b.rename("Example 1", "Changed alone"); await a.add(account(2)); await settle();
  assert.deepEqual(await a.names(), ["Example 1", "Example 2"]);
  const p = await b.connect(OTHER);
  assert.deepEqual(p.review.names, ["Changed alone"]);
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"]);
  assert.equal(server.files.size, 1);
});

test("exports never contain the server access", async () => {
  const { a } = await pair(account(1));
  const x = await a.call("exportVault", { password: LOCAL, kind: "plain", confirmed: true });
  const { payload } = await stored(a);
  assert.ok(payload.sync.shared.key && !JSON.stringify(payload).includes(PW), "a derived key, never the password");
  assert.ok(!x.text.includes(ACCESS.appPassword) && !x.text.includes(payload.sync.shared.key) && !x.text.includes("sync"));
  const { sync_status: st } = await a.local.get("sync_status");
  assert.ok(Object.keys(st).every((k) => ["at", "error", "changed", "action"].includes(k)), "times and an error code only");
});

test("automatic sync: opening CTA fetches changes; a run that did not finish is tried again", async () => {
  const { server, a, b } = await pair(account(1));
  // Connecting starts a sync; the "Sync now" of pair() joins it and is served by one more, still running here.
  await until("the follow-up sync has ended", () => b.syncs === 2);
  assert.deepEqual(b.alarms.alarms.get("sync"), { periodInMinutes: 15 });
  const file = () => [...server.files.values()].join(), stored = file();
  await a.add(account(2)); await until("uploaded by itself", () => file() !== stored);
  await b.call("syncWake"); await until("the sync after opening CTA has ended", () => b.syncs === 3);
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"]);
  const deadline = (await b.session.get("session")).session.deadline;
  b.time.advance(1000);
  await b.call("syncWake"); await settle();
  assert.equal((await b.session.get("session")).session.deadline, deadline, "never counts as user activity");

  // Unlocked without a connection, then nothing but the alarm: this was never tried again before.
  await offline(server, async () => { await b.call("lock"); await b.alarms.clear("sync"); await b.call("unlock", { password: OTHER }); await settle(); await b.add(account(3)); });
  assert.deepEqual(b.alarms.alarms.get("sync"), { delayInMinutes: 1, periodInMinutes: 15 });
  await b.svc.onSyncAlarm();
  assert.deepEqual(b.alarms.alarms.get("sync"), { periodInMinutes: 15 });
  // Opening CTA during a sync starts no other one, so it is opened again until the entry is there.
  await until("the first device has the new entry", async () => { await a.call("syncWake"); return (await a.names()).length === 3; });
  assert.deepEqual(await a.names(), ["Example 1", "Example 2", "Example 3"]);

  const c = await device(server).setup(LOCAL, account(9)); // not connected: nothing stays scheduled
  const before = server.log.length;
  await c.call("syncWake"); await settle();
  assert.equal(server.log.length, before);
  assert.equal(c.alarms.alarms.has("sync"), false);
});

// Both devices change the same entry without a connection; then both sync.
async function conflict(changeA, changeB, ...accounts) {
  const p = await pair(...accounts);
  await offline(p.server, async () => { await changeA(p.a); await changeB(p.b); });
  await p.a.sync(); await p.b.sync(); await p.a.sync();
  p.items = async (d) => (await d.call("syncInfo")).review;
  p.count = async (d) => (await d.call("getCodes")).review;
  return p;
}

test("conflicts: count for the popup, and only a version from this device is called local", async () => {
  const p = await conflict((d) => d.rename("Example 1", "From A"), (d) => d.rename("Example 1", "From B"), account(1));
  const [[x], [y]] = [await p.items(p.a), await p.items(p.b)];
  assert.equal(x.rid, y.rid);
  assert.equal(x.local, x.name === "From A");
  assert.equal(y.local, y.name === "From B");
  assert.deepEqual([x.kind, x.current.waiting, y.current.waiting], ["changed", false, false]);
  assert.deepEqual(x.fields, [{ field: "name", shared: x.current.name, kept: x.name }]); // only what differs
  assert.deepEqual([await p.count(p.a), await p.count(p.b)], [1, 1]);
  // An unsent change of the current entry is not "the shared version".
  await offline(p.server, () => p.a.rename(x.current.name, "Newer on A"));
  assert.deepEqual((await p.items(p.a))[0].current, { name: "Newer on A", url: "", waiting: true });
  assert.equal((await p.items(p.a))[0].fields[0].shared, x.current.name, "the shared column shows the last sync, not the unsent change");
  await p.a.sync();
  assert.equal((await p.items(p.a))[0].current.waiting, false);
  // Resolved on one device: the count goes to zero on both.
  await p.a.call("syncDecide", { rid: x.rid, restore: false }); await settle();
  await p.b.call("syncWake"); await settle();
  assert.deepEqual([await p.count(p.a), await p.count(p.b)], [0, 0]);
  assert.deepEqual([await p.a.names(), await p.b.names()], [["Newer on A"], ["Newer on A"]]);
});

for (const restore of [true, false]) {
  test(`deletion conflict decided offline: ${restore ? "restore in the shared vault" : "keep deleted"}`, async () => {
    const p = await conflict((d) => d.remove("Example 1"), (d) => d.rename("Example 1", "Edited"), account(1), account(2));
    const [item] = await p.items(p.b);
    assert.deepEqual([item.kind, item.local, item.current], ["deleted", true, null]);
    assert.deepEqual([item.inShared, item.fields], [false, [{ field: "name", shared: null, kept: "Edited" }]]);
    assert.equal((await p.items(p.a))[0].local, false);
    const file = () => [...p.server.files.values()][0], old = file();
    await offline(p.server, () => p.b.call("syncDecide", { rid: item.rid, restore }));
    const want = restore ? ["Edited", "Example 2"] : ["Example 2"];
    assert.deepEqual(await p.b.names(), want); // at once on this device
    assert.equal(file(), old); // not yet in the shared vault
    assert.deepEqual(await p.a.names(), ["Example 2"]);
    p.b.svc.onSyncAlarm(); await settle();
    await p.a.call("syncWake"); await settle();
    assert.deepEqual(await p.a.names(), want);
    assert.deepEqual([await p.count(p.a), await p.count(p.b)], [0, 0]);
  });

  test(`competing edits decided offline: ${restore ? "use this version" : "keep the shared version"}`, async () => {
    const p = await conflict((d) => d.rename("Example 1", "From A"), (d) => d.rename("Example 1", "From B"), account(1));
    const [item] = await p.items(p.b), want = [restore ? item.name : item.current.name];
    await offline(p.server, () => p.b.call("syncDecide", { rid: item.rid, restore }));
    assert.deepEqual(await p.b.names(), want);
    assert.deepEqual(await p.a.names(), [item.current.name]); // unchanged until the sync
    p.b.svc.onSyncAlarm(); await settle();
    await p.a.call("syncWake"); await settle();
    assert.deepEqual([await p.a.names(), await p.b.names()], [want, want]);
  });
}

test("an entry deleted here but not yet synced is still shown as present in the shared vault", async () => {
  const p = await conflict((d) => d.rename("Example 1", "From A"), (d) => d.rename("Example 1", "From B"), account(1));
  const live = (await p.b.names())[0];
  await offline(p.server, () => p.b.remove(live));
  const [item] = await p.items(p.b);
  assert.deepEqual([item.kind, item.current, item.inShared, item.fields[0].shared], ["deleted", null, true, live]);
  await p.b.sync();
  assert.equal((await p.items(p.b))[0].inShared, false);
});

test("another key on both sides: the other version is added, it replaces nothing", async () => {
  const key = (n) => async (d) => { const { accounts, revision } = await d.call("listAccounts"); await d.call("updateAccount", { id: accounts[0].id, patch: { name: `Key ${n}`, secret: account(n).secret }, revision }); };
  const p = await conflict(key(7), key(8), account(1));
  const [item] = await p.items(p.b);
  assert.equal(item.kind, "secret");
  assert.equal(item.otherKey, true);
  assert.ok(![7, 8].some((n) => JSON.stringify(item).includes(account(n).secret)), "no key leaves the background");
  await p.b.call("syncDecide", { rid: item.rid, restore: true }); await settle();
  assert.deepEqual(await p.b.names(), ["Key 7", "Key 8"]);
});

test("a kept version whose key is in use again replaces that entry's name", async () => {
  const p = await conflict((d) => d.remove("Example 1"), (d) => d.rename("Example 1", "Edited"), account(1));
  await p.b.add(account(1, "Added again"));
  const [item] = await p.items(p.b);
  assert.deepEqual([item.kind, item.current.name], ["changed", "Added again"]);
  assert.deepEqual([item.inShared, item.current.waiting], [false, true]);
  await p.b.call("syncDecide", { rid: item.rid, restore: true });
  assert.deepEqual(await p.b.names(), ["Edited"]);
});

const NEW = "synthetic new shared pw 3", WRONG = "wrong password 9";
const rekey = (d, args = {}) => d.raw("syncRekey", { current: PW, next: NEW, confirm: NEW, ...args });
const status = async (d) => (await d.local.get("sync_status")).sync_status;
const unlocked = async (d) => (await d.raw("status")).result.unlocked;
const reopen = async (d, password = d.pw) => { await d.call("lock"); await d.call("unlock", { password }); await settle(); };
// The stored vault as it is, opened with this device's local password.
async function stored(d, password = d.pw) {
  const { vault } = await d.local.get("vault"), key = await deriveKey(password, vault.kdf);
  return { vault, key, payload: await openVault(key, vault) };
}
const opens = async (server, password) => { const file = parseShared([...server.files.values()][0]); return deriveKey(password, file.kdf).then((k) => openShared(k, file)).then(() => true, () => false); };

test("local password change: only this installation; sync goes on in both directions", async () => {
  const { server, a, b } = await pair(account(1));
  const next = "synthetic changed local pw 4";
  assert.deepEqual((await b.raw("changePassword", { current: OTHER, next, confirm: next })).result, { locked: true });
  assert.equal(await b.reason("unlock", { password: OTHER }), "unlock");
  assert.equal(await b.reason("unlock", { password: PW }), "unlock", "the shared password never opens a device");
  await b.call("unlock", { password: next }); await settle();
  await b.add(account(2)); await settle(); await a.sync();
  await a.add(account(3)); await settle(); await b.sync();
  assert.deepEqual([await a.names(), await b.names()], [["Example 1", "Example 2", "Example 3"], ["Example 1", "Example 2", "Example 3"]]);
  await reopen(a);
  assert.equal(await opens(server, PW), true);
  assert.equal((await status(b)).error, null);
});

test("shared password change: both local passwords stay; the other device takes the new one over with its offline edits", async () => {
  const { server, a, b } = await pair(account(1), account(2));
  await offline(server, async () => { await b.rename("Example 1", "Edited on B"); await b.add(account(3)); });
  await a.add(account(4)); await settle();
  assert.deepEqual((await rekey(a)).result, { connected: true });
  assert.equal(await unlocked(a), true, "the session goes on");
  assert.deepEqual([await opens(server, NEW), await opens(server, PW)], [true, false]);
  await reopen(a); await a.sync();

  // B asks for the new one, keeps working and uploads nothing.
  const file = [...server.files.values()][0], access = (await stored(b)).payload.sync.conn;
  assert.equal(await b.reason("syncNow"), "sync-password-changed");
  assert.equal((await status(b)).action, true);
  await reopen(b);
  assert.equal((await b.call("getCodes")).codes.length, 3);
  assert.equal([...server.files.values()][0], file, "B wrote nothing");
  const before = structuredClone(b.local.map.get("vault"));
  assert.equal(await b.reason("syncAdopt", { password: WRONG }), "sync-password");
  assert.deepEqual(b.local.map.get("vault"), before, "a wrong entry changes nothing");
  assert.equal(await unlocked(b), true, "and does not lock");
  await b.call("syncAdopt", { password: NEW });
  assert.equal((await status(b)).action, false);
  assert.deepEqual((await stored(b)).payload.sync.conn, access);
  await b.sync(); await a.sync(); await b.sync();
  assert.deepEqual(await a.names(), ["Edited on B", "Example 2", "Example 3", "Example 4"]);
  assert.deepEqual(await b.names(), await a.names());
  await reopen(b); await reopen(a);
  for (const d of [a, b]) assert.equal(await d.reason("unlock", { password: NEW }), "unlock");
  const c = await device(server).setup("synthetic local pw 5"); // a third device joins with the new one
  await c.connect(c.pw, NEW);
  assert.equal((await c.names()).length, 4);
});

test("shared password change refused: rules, wrong current shared password (does not lock), offline; nothing changes", async () => {
  const { server, a } = await pair(account(1));
  await settle();
  const file = [...server.files.values()][0];
  const refused = async (args, reason) => { const r = await rekey(a, args); assert.equal(r.reason, reason);
    assert.equal([...server.files.values()][0], file); assert.equal((await a.call("syncInfo")).unconfirmed, false); assert.equal(await unlocked(a), true); };
  await refused({ next: "short", confirm: "short" }, "password-short");
  await refused({ confirm: OTHER }, "password-mismatch");
  await refused({ current: WRONG }, "sync-password");
  await refused({ current: LOCAL }, "sync-password"); // the local one is not the shared one
  await refused({ current: undefined }, "sync-password");
  server.rules.offline = true; await refused({}, "sync-network"); server.rules.offline = false;
  server.rules.beforePut = () => { server.rules.fail = 507; queueMicrotask(() => { server.rules.fail = 0; }); };
  await refused({}, "sync-full");
  await reopen(a); await a.sync();
});

test("shared password change with a wrong current one: file, local vault, access and a waiting edit stay as they are, nothing is written", async () => {
  const { server, a, b } = await pair(account(1));
  await settle();
  await offline(server, () => a.add(account(2)));
  const file = [...server.files.values()][0], vault = structuredClone(a.local.map.get("vault"));
  server.log.length = 0;
  for (const current of [WRONG, LOCAL, NEW]) assert.equal((await rekey(a, { current })).reason, "sync-password");
  assert.deepEqual(server.log.filter((l) => !l.startsWith("GET")), [], "only reads");
  assert.equal([...server.files.values()][0], file);
  assert.deepEqual(a.local.map.get("vault"), vault);
  assert.equal(await unlocked(a), true);
  await a.call("lock"); await offline(server, () => a.call("unlock", { password: LOCAL }));
  assert.deepEqual(await a.names(), ["Example 1", "Example 2"]);
  await a.sync(); await b.sync();
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"], "the waiting edit is uploaded by the next sync");
  assert.deepEqual([await opens(server, PW), await opens(server, NEW)], [true, false]);
});

test("after an unconfirmed change the current password is the one the file has", async () => {
  const { server, a } = await pair(account(1));
  await settle();
  const third = { next: "synthetic shared pw 8", confirm: "synthetic shared pw 8" };
  server.rules.cutPut = true; // not stored: still PW
  assert.equal((await rekey(a)).reason, "sync-rekey-unsure");
  assert.equal((await rekey(a, { current: NEW, ...third })).reason, "sync-password");
  server.rules.lost = () => { server.rules.offline = true; }; // stored, unknown to the device: now NEW
  assert.equal((await rekey(a)).reason, "sync-rekey-unsure");
  server.rules.offline = false;
  assert.equal((await rekey(a, third)).reason, "sync-password");
  assert.ok((await rekey(a, { current: NEW, ...third })).ok);
  assert.equal(await opens(server, third.next), true);
});

test("shared password change with a lost answer: read back at once, or finished by the next sync without asking", async () => {
  const { server, a } = await pair(account(1));
  await settle();
  server.rules.lost = true; // written, but the answer never arrives
  assert.ok((await rekey(a)).ok);
  assert.equal(await opens(server, NEW), true);
  server.rules.lost = () => { server.rules.offline = true; }; // and the server cannot be asked either
  assert.equal((await rekey(a, { current: NEW, next: "synthetic shared pw 6", confirm: "synthetic shared pw 6" })).reason, "sync-rekey-unsure");
  assert.equal((await a.call("syncInfo")).unconfirmed, true);
  server.rules.offline = false;
  await reopen(a); await a.sync();
  assert.deepEqual([(await status(a)).error, (await a.call("syncInfo")).unconfirmed], [null, false]);
  assert.equal(await opens(server, "synthetic shared pw 6"), true);
  assert.deepEqual(await a.names(), ["Example 1"]);
});

test("shared password change: an unconfirmed upload never reports success; if it was not stored, the previous one goes on", async () => {
  const { server, a, b } = await pair(account(1));
  await settle();
  const before = [...server.files.values()][0];
  server.rules.cutPut = true; // broken before the server has it: it could still arrive late
  assert.equal((await rekey(a)).reason, "sync-rekey-unsure");
  assert.equal([...server.files.values()][0], before);
  await a.add(account(2)); await settle(); await b.sync();
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"], "sync goes on under the previous password");
  assert.equal((await a.call("syncInfo")).unconfirmed, true, "still said in the Vault tab");
  server.rules.pretend = true; // "stored", says the server, but the file read back is another one
  assert.equal((await rekey(a)).reason, "sync-rekey-unsure");
  server.rules.pretend = false;
  server.rules.failRead = true; // stored, but the look at the file fails
  assert.equal((await rekey(a)).reason, "sync-rekey-unsure");
  server.rules.failRead = false;
  await a.sync();
  assert.equal(await opens(server, NEW), true);
  assert.equal((await a.call("syncInfo")).unconfirmed, false);
});

test("an upload of the changed file that arrives late, after a second attempt was prepared, is still opened", async () => {
  const { server, a } = await pair(account(1));
  await settle();
  const [url] = server.files.keys();
  server.rules.cutPut = true; await rekey(a, { next: "synthetic first try 7", confirm: "synthetic first try 7" });
  const { payload: { sync: { next: [first], state } } } = await stored(a);
  server.rules.cutPut = true; await rekey(a);
  assert.equal((await stored(a)).payload.sync.next.length, 2);
  server.files.set(url, await sealShared(await importRaw(first.key), first.kdf, state)); server.changed.set(url, 1);
  await a.sync();
  assert.equal(await opens(server, "synthetic first try 7"), true);
  assert.equal((await status(a)).error, null);
});

test("shared password change interrupted by a lock or a closed browser: the local password stays, the next sync finishes it", async () => {
  const { server, a } = await pair(account(1));
  await settle();
  server.rules.lost = () => { a.session.map.clear(); }; // stored; the session is gone before the answer
  assert.equal((await rekey(a)).ok, false);
  assert.equal(await unlocked(a), false);
  await a.call("unlock", { password: LOCAL }); await settle(); await a.sync();
  assert.deepEqual([(await status(a)).error, (await a.call("syncInfo")).unconfirmed], [null, false]);
  assert.equal(await opens(server, NEW), true);
});

test("shared password change, local storage fails after the upload: nothing is lost and nothing has to be entered", async () => {
  const { server, a } = await pair(account(1));
  await settle();
  const set = a.local.set;
  server.rules.beforePut = () => { a.local.set = async (o) => { if (o.vault || o.vault_backup) throw new Error("disk full"); return set.call(a.local, o); }; };
  assert.equal((await rekey(a)).reason, "sync-rekey-unsure");
  a.local.set = set;
  await reopen(a); await a.sync();
  assert.deepEqual([(await status(a)).error, (await a.call("syncInfo")).unconfirmed], [null, false]);
  assert.equal(await opens(server, NEW), true);
});

test("a stale device: opens its local copy offline, asks for the new shared password once back online, uploads nothing before, keeps its edits", async () => {
  const { server, a, b } = await pair(account(1), account(2), account(3));
  await b.call("lock");
  await rekey(a); await a.remove("Example 3"); await settle();
  const rotated = [...server.files.values()][0];
  await offline(server, async () => {
    await b.call("unlock", { password: OTHER }); await settle();
    assert.equal((await b.call("getCodes")).codes.length, 3);
    assert.equal((await status(b)).error, "sync-network");
    assert.equal((await status(b)).action, false, "offline: nothing to ask yet");
    await b.rename("Example 1", "Edited while stale"); await b.add(account(4)); await b.remove("Example 2");
  });
  server.log.length = 0;
  await b.call("syncWake"); await settle(); // back online, nothing clicked
  assert.deepEqual([(await status(b)).error, (await status(b)).action], ["sync-password-changed", true]);
  await b.add(account(5)); await b.call("syncWake"); await b.svc.onSyncAlarm(); await b.reason("syncNow"); await settle();
  assert.deepEqual(server.log.filter((l) => !l.startsWith("GET")), [], "a stale device only reads");
  assert.equal([...server.files.values()][0], rotated);
  await b.call("syncAdopt", { password: NEW });
  await b.sync(); await a.sync();
  assert.deepEqual(await b.names(), ["Edited while stale", "Example 4", "Example 5"]);
  assert.deepEqual(await a.names(), await b.names());
});

test("a stale device that had already read the old file cannot replace the rotated one", async () => {
  const { server, a, b } = await pair(account(1));
  const [url] = server.files.keys(), old = server.files.get(url), second = () => Math.floor(server.clock.t / 1000);
  await rekey(a);
  const rotated = server.files.get(url);
  server.files.set(url, old); server.changed.set(url, second() - 10); // B reads this version …
  await offline(server, () => b.add(account(2)));
  server.rules.beforePut = () => { server.files.set(url, rotated); server.changed.set(url, second()); }; // … and A is faster
  server.log.length = 0;
  assert.equal(await b.reason("syncNow"), "sync-password-changed");
  assert.equal(server.log.filter((l) => l.startsWith("PUT")).length, 1, "one attempt, refused by the condition");
  assert.equal(server.files.get(url), rotated);
  await b.call("syncAdopt", { password: NEW }); await b.sync();
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"]);
});

test("a stale device may also disconnect and connect again with the new password: local password and offline entry are kept", async () => {
  const { server, a, b } = await pair(account(1));
  await offline(server, () => b.add(account(2)));
  await rekey(a);
  await b.call("syncStop");
  await b.connect(OTHER, NEW);
  await b.sync();
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"]);
  await reopen(b); await a.sync();
  assert.deepEqual(await a.names(), ["Example 1", "Example 2"]);
});

test("two devices change the shared password: the second one is refused and asked for the first one's", async () => {
  const { a, b } = await pair(account(1));
  await rekey(a);
  assert.equal((await rekey(b, { next: WRONG, confirm: WRONG })).reason, "sync-password-changed");
  assert.deepEqual([await unlocked(b), (await status(b)).action], [true, true]);
  await b.call("syncAdopt", { password: NEW });
  await b.sync();
});

test("a copy of the file under a former password is replaced and brings nothing back", async () => {
  const { server, a, b } = await pair(account(1), account(2));
  const [url] = server.files.keys(), old = server.files.get(url);
  await a.remove("Example 1"); await settle();
  await rekey(a); await settle();
  await b.sync().catch(() => {}); await b.call("syncAdopt", { password: NEW }); await b.sync();
  server.files.set(url, old);
  await b.sync(); await a.sync();
  assert.deepEqual([await a.names(), await b.names()], [["Example 2"], ["Example 2"]]);
  assert.equal(await opens(server, NEW), true);
});

// As the signed test builds 1.2.2.13 to 1.2.2.90 left it: one password for both, no key in the vault.
async function asTestBuild(server, d) {
  const { vault, key, payload } = await stored(d, PW), { shared: _none, ...sync } = payload.sync;
  await d.local.set({ vault: await sealVault(key, { ...payload, sync }, { revision: vault.revision, kdf: vault.kdf }) });
  const [url] = server.files.keys();
  server.files.set(url, await sealShared(key, vault.kdf, sync.state)); server.changed.set(url, 1);
  d.session.map.clear();
}
test("migration from the test builds: the password that opens the copy stays, waiting edits too; then both are independent", async () => {
  const server = fakeWebdav();
  const a = await device(server).setup(PW, account(1));
  await a.call("syncCreate", { ...ACCESS, masterPassword: PW, sharedPassword: PW, sharedConfirm: PW });
  await offline(server, () => a.add(account(2)));
  await asTestBuild(server, a);
  await a.call("unlock", { password: PW }); await settle(); await a.sync();
  assert.deepEqual(await a.names(), ["Example 1", "Example 2"]);
  assert.equal((await status(a)).error, null);
  const b = await device(server).setup(OTHER);
  await b.connect(OTHER, PW);
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"]);
  assert.ok((await a.raw("changePassword", { current: PW, next: LOCAL, confirm: LOCAL })).ok); // explicit, local only
  await a.call("unlock", { password: LOCAL }); await settle(); await a.sync();
  assert.equal(await opens(server, PW), true);
  assert.equal((await status(a)).error, null);
});

test("migration while the shared password had already been changed elsewhere: opens as before and asks for the new one", async () => {
  const server = fakeWebdav();
  const a = await device(server).setup(PW, account(1));
  await a.call("syncCreate", { ...ACCESS, masterPassword: PW, sharedPassword: PW, sharedConfirm: PW });
  await asTestBuild(server, a);
  const b = await device(server).setup(OTHER);
  await b.connect(OTHER, PW); await rekey(b);
  await offline(server, async () => { await a.call("unlock", { password: PW }); await a.add(account(2)); });
  assert.equal(await a.reason("syncNow"), "sync-password-changed");
  await a.call("syncAdopt", { password: NEW }); await a.sync(); await b.sync();
  assert.deepEqual(await b.names(), ["Example 1", "Example 2"]);
  await reopen(a, PW);
});

test("migration: a failed write leaves the vault as it was, and the next unlock tries again", async () => {
  const server = fakeWebdav();
  const a = await device(server).setup(PW, account(1));
  await a.call("syncCreate", { ...ACCESS, masterPassword: PW, sharedPassword: PW, sharedConfirm: PW });
  await asTestBuild(server, a);
  const set = a.local.set, before = structuredClone(a.local.map.get("vault"));
  a.local.set = async (o) => { if (o.vault || o.vault_backup) throw new Error("disk full"); return set.call(a.local, o); };
  await a.call("unlock", { password: PW }); await settle();
  a.local.set = set;
  assert.deepEqual(a.local.map.get("vault"), before);
  assert.equal((await a.list()).length, 1);
  await reopen(a, PW); await a.sync();
  assert.ok((await stored(a, PW)).payload.sync.shared);
});

test("a vault without a shared vault is not written by an unlock (update from 1.2.2)", async () => {
  const a = await device(fakeWebdav()).setup(LOCAL, account(1));
  const before = structuredClone(a.local.map.get("vault"));
  await reopen(a);
  assert.deepEqual(a.local.map.get("vault"), before);
});

test("access given back counts only if it includes the configured server", () => {
  const url = "https://cloud.example.org:8443/dav/x.json";
  for (const p of ["https://cloud.example.org/*", "https://*/*", "*://*/*", "<all_urls>", "*://cloud.example.org/*", "https://*.example.org/*"]) assert.equal(covers(p, url), true, p);
  for (const p of ["https://other.example/*", "https://example.org/*", "http://cloud.example.org/*", "http://*/*", "https://cloud.example.org.evil.example/*", "https://*.cloud.example.org.evil.example/*", "https://evilcloud.example.org/*", "https://*.loud.example.org/*", ""]) assert.equal(covers(p, url), false, p);
});

test("a withdrawn permission: nothing is sent, the user is asked, and no automatic retry", async () => {
  const { server, a } = await pair(account(1));
  server.rules.denied = true; server.log.length = 0;
  assert.equal(await a.reason("syncNow"), "sync-permission");
  assert.equal((await status(a)).action, true);
  assert.deepEqual(server.log, []);
  server.rules.denied = false;
  await a.add(account(2)); await settle();
  assert.deepEqual(server.log, []);
  await a.sync();
  assert.equal((await status(a)).action, false);
});

test("a full server is reported as needing the user and is still tried again; an unreachable one is not reported", async () => {
  const { server, a } = await pair(account(1));
  server.rules.offline = true; await a.reason("syncNow");
  assert.equal((await status(a)).action, false);
  server.rules.offline = false;
  await offline(server, () => a.add(account(2)));
  server.rules.beforePut = () => { server.rules.fail = 507; };
  assert.equal(await a.reason("syncNow"), "sync-full");
  assert.equal((await status(a)).action, true);
  server.rules.fail = 0;
  await a.call("syncWake"); await settle();
  assert.equal((await status(a)).action, false);
});

// docs/USER-GUIDE.md, "Shared vault password forgotten": nothing here uses the shared password or touches the old file.
test("forgotten shared password: verified backup, then a replacement vault in another folder; waiting edits kept, old file untouched", async () => {
  const { server, a, b } = await pair(account(1), account(2));
  const [old] = server.files.keys();
  await offline(server, async () => { await a.add(account(3)); await b.rename("Example 2", "Edited on B"); await b.add(account(4)); });
  const file = server.files.get(old), BACKUP = "synthetic export pw 1", FRESH = "synthetic replacement pw 1";
  for (const d of [a, b]) {
    const { text, count } = await d.call("exportVault", { kind: "encrypted", password: d.pw, exportPassword: BACKUP, confirm: BACKUP });
    const vault = structuredClone(d.local.map.get("vault")), check = await d.call("replacePreview", { text, password: BACKUP, masterPassword: d.pw });
    assert.deepEqual([count, check.counts.duplicate], [(await d.names()).length, count], "the backup holds every entry, the waiting edits too");
    await d.call("replaceCancel");
    assert.deepEqual(d.local.map.get("vault"), vault, "checking changes nothing");
  }
  const folder = { ...ACCESS, address: `${old.slice(0, old.lastIndexOf("/"))}/CTA-new` };
  await a.call("syncStop"); await b.call("syncStop");
  await a.call("syncCreate", { ...folder, masterPassword: LOCAL, sharedPassword: FRESH, sharedConfirm: FRESH });
  const p = await b.call("syncPreview", { ...folder, masterPassword: OTHER, sharedPassword: FRESH });
  await b.call("syncConnect", { token: p.token });
  await b.sync(); await a.sync();
  for (const { rid } of (await a.call("syncInfo")).review) await a.call("syncDecide", { rid, restore: true });
  await a.sync(); await b.sync();
  assert.deepEqual(await a.names(), ["Edited on B", "Example 1", "Example 3", "Example 4"]);
  assert.deepEqual(await b.names(), await a.names());
  assert.equal(server.files.get(old), file);
  assert.equal(server.files.size, 2);
  await reopen(a); await reopen(b);
});

test("every sync command needs a password session", async () => {
  const { a } = await pair();
  const cmds = a.svc.commands.filter((c) => c.startsWith("sync"));
  assert.equal(cmds.length, 11);
  for (const c of cmds) assert.equal(levelOf(c), "password", c);
  await a.call("lock");
  for (const c of ["syncInfo", "syncNow", "syncStop"]) assert.equal((await a.raw(c)).error, "locked");
});

test("the shared file is bounded before any key derivation", async () => {
  const { server } = await pair();
  const f = JSON.parse([...server.files.values()][0]);
  assert.throws(() => parseShared(JSON.stringify({ ...f, kdf: { ...f.kdf, iterations: 1e9 } })));
  assert.throws(() => parseShared(JSON.stringify({ ...f, extra: 1 })));
  assert.throws(() => parseShared(JSON.stringify({ ...f, format: "cta-vault" })));
});
