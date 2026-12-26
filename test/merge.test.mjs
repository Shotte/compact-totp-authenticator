// Merge rules of the shared vault (#24) with simulated devices. Synthetic data only.
import test from "node:test";
import assert from "node:assert/strict";
import { emptyState, capture, merge, join, place, project, sameState, decideReview, validateState, configOf, configHash, MAX_EDITS } from "../src/lib/merge.js";
import { between, isKey } from "../src/lib/order.js";
import { moveAccount, setFavorite } from "../src/lib/accounts.js";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const secret = (n) => { let s = ""; for (let i = 0; i < 16; i++) { s = B32[n % 32] + s; n = Math.floor(n / 32); } return s; };
const account = (n, over = {}) => ({ name: `Example ${n}`, url: "", secret: secret(n), algorithm: "SHA-1", digits: 6, period: 30, ...over });
let ids = 0;
const newId = () => `id-${String(++ids).padStart(6, "0")}`;

// A device: its vault entries plus the state of its last sync. The server holds one state.
const device = (accounts = []) => ({ accounts, state: emptyState() });
async function sync(d, server) {
  const local = await capture(d.state, d.accounts, { at: 1, newId });
  const merged = place(server.state ? merge(local.state, server.state) : local.state, local.accounts.map((a) => a.id));
  validateState(JSON.parse(JSON.stringify(merged)));
  d.state = merged;
  d.accounts = project(merged);
  server.state = structuredClone(merged);
}
const names = (d) => d.accounts.map((a) => a.name).sort();
const reviewNames = (d) => Object.values(d.state.review).map((r) => r.account.name).sort();
async function pair(...accounts) {
  const server = {}, a = device(accounts.map((x) => ({ id: newId(), ...x }))), b = device();
  await sync(a, server); await sync(b, server);
  return { server, a, b };
}
const edit = (d, i, patch) => { d.accounts = d.accounts.map((x, n) => (n === i ? { ...x, ...patch } : x)); };

test("two devices add different entries: both have all, in the same order", async () => {
  const { server, a, b } = await pair(account(1));
  a.accounts = [...a.accounts, { id: newId(), ...account(2) }];
  b.accounts = [{ id: newId(), ...account(3) }, ...b.accounts];
  await sync(a, server); await sync(b, server); await sync(a, server);
  assert.deepEqual(names(a), ["Example 1", "Example 2", "Example 3"]);
  assert.deepEqual(names(b), names(a));
  assert.deepEqual(b.accounts, a.accounts);
  assert.deepEqual(reviewNames(a), []);
  assert.ok(sameState(a.state, b.state));
});

test("one device edits, the other does not: the edit arrives without a question", async () => {
  const { server, a, b } = await pair(account(1), account(2));
  edit(a, 0, { name: "Renamed" });
  await sync(a, server); await sync(b, server);
  assert.deepEqual(names(b), ["Example 2", "Renamed"]);
  assert.deepEqual(reviewNames(b), []);
});

test("both edit the same entry: one version applies everywhere, the other is kept for review", async () => {
  for (const order of ["ab", "ba"]) {
    const { server, a, b } = await pair(account(1));
    edit(a, 0, { name: "From A" }); edit(b, 0, { name: "From B" });
    for (const d of order === "ab" ? [a, b, a] : [b, a, b]) await sync(d, server);
    assert.ok(sameState(a.state, b.state));
    assert.deepEqual([...names(a), ...reviewNames(a)].sort(), ["From A", "From B"]);
  }
});

test("a changed secret on both devices: neither secret is lost", async () => {
  const { server, a, b } = await pair(account(1));
  edit(a, 0, { secret: secret(100) }); edit(b, 0, { secret: secret(200) });
  await sync(a, server); await sync(b, server); await sync(a, server);
  const all = [...a.accounts, ...Object.values(a.state.review).map((r) => r.account)].map((x) => x.secret).sort();
  assert.deepEqual(all, [secret(100), secret(200)].sort());
});

test("the same edit on both devices, or only the favorite mark, asks nothing", async () => {
  const { server, a, b } = await pair(account(1), account(2));
  edit(a, 0, { name: "Same" }); edit(b, 0, { name: "Same" });
  edit(a, 1, { favorite: true }); // b leaves it alone
  await sync(a, server); await sync(b, server); await sync(a, server);
  assert.deepEqual(reviewNames(a), []);
  assert.equal(b.accounts.find((x) => x.name === "Example 2").favorite, true);
  assert.ok(sameState(a.state, b.state));
});

test("an offline device does not bring a deleted entry back", async () => {
  const { server, a, b } = await pair(account(1), account(2));
  a.accounts = a.accounts.slice(1);
  await sync(a, server);
  b.accounts = [...b.accounts, { id: newId(), ...account(3) }]; // offline work elsewhere
  await sync(b, server); await sync(a, server);
  assert.deepEqual(names(a), ["Example 2", "Example 3"]);
  assert.deepEqual(names(b), names(a));
  assert.deepEqual(reviewNames(b), []);
});

test("deleted here, edited offline there: deletion wins, the edited version waits for review", async () => {
  for (const order of ["ab", "ba"]) {
    const { server, a, b } = await pair(account(1), account(2));
    a.accounts = a.accounts.slice(1);
    edit(b, 0, { name: "Edited offline" });
    for (const d of order === "ab" ? [a, b, a] : [b, a, b]) await sync(d, server);
    assert.deepEqual(names(a), ["Example 2"]);
    assert.deepEqual(reviewNames(a), ["Edited offline"]);
    assert.ok(sameState(a.state, b.state));
  }
});

test("a stale server file neither removes new entries nor restores deleted ones", async () => {
  const { server, a, b } = await pair(account(1), account(2));
  const stale = structuredClone(server.state);
  a.accounts = [...a.accounts.slice(1), { id: newId(), ...account(3) }];
  await sync(a, server); await sync(b, server);
  server.state = stale;
  await sync(b, server);
  assert.deepEqual(names(b), ["Example 2", "Example 3"]);
  assert.deepEqual(Object.values(server.state.entries).map((e) => e.account.name).sort(), names(b));
});

test("the same TOTP configuration on two devices becomes one entry; another name is kept for review", async () => {
  const server = {}, a = device([{ id: newId(), ...account(1) }]), b = device([{ id: newId(), ...account(1, { name: "Other name" }) }, { id: newId(), ...account(2) }]);
  await sync(a, server); await sync(b, server); await sync(a, server);
  assert.equal(a.accounts.length, 2);
  assert.deepEqual(reviewNames(a), ["Other name"]);
  assert.ok(sameState(a.state, b.state));
});

test("review: restore after a deletion, as an update, and dismiss; the decision reaches the other device", async () => {
  const { server, a, b } = await pair(account(1), account(2));
  a.accounts = a.accounts.slice(1);
  edit(b, 0, { name: "Edited offline" });
  await sync(a, server); await sync(b, server);
  let [rid] = Object.keys(b.state.review);
  Object.assign(b, decideReview(b.state, b.accounts, rid, true, newId));
  await sync(b, server); await sync(a, server);
  assert.deepEqual(names(a), ["Edited offline", "Example 2"]);
  assert.equal(a.accounts.at(-1).name, "Edited offline"); // restored entries follow at the end
  assert.deepEqual(reviewNames(a), []);

  a.accounts = moveAccount(a.accounts, a.accounts[1].id, 0);
  edit(a, 0, { name: "A2" }); edit(b, b.accounts.findIndex((x) => x.id === a.accounts[0].id), { name: "B2" });
  await sync(a, server); await sync(b, server);
  [rid] = Object.keys(b.state.review);
  const lost = b.state.review[rid].account.name;
  Object.assign(b, decideReview(b.state, b.accounts, rid, true, newId));
  await sync(b, server); await sync(a, server);
  assert.equal(a.accounts.length, 2);
  assert.ok(names(a).includes(lost));

  edit(a, 0, { name: "A3" }); edit(b, b.accounts.findIndex((x) => x.id === a.accounts[0].id), { name: "B3" });
  await sync(a, server); await sync(b, server);
  Object.assign(b, decideReview(b.state, b.accounts, Object.keys(b.state.review)[0], false, newId));
  await sync(b, server); await sync(a, server); await sync(b, server);
  assert.deepEqual([reviewNames(a), reviewNames(b)], [[], []]);
  assert.equal(decideReview(b.state, b.accounts, "unknown", true, newId), null);
});

test("an entry with a deleted ID in the vault was restored on purpose and returns as a new one", async () => {
  const { server, a, b } = await pair(account(1));
  const before = a.accounts;
  a.accounts = [];
  await sync(a, server);
  a.accounts = before; // previous vault restored
  await sync(a, server); await sync(b, server);
  assert.deepEqual(names(b), ["Example 1"]);
  assert.notEqual(b.accounts[0].id, before[0].id);
});

test("a deletion marker holds no secret, only the hash of the configuration", async () => {
  const { server, a } = await pair(account(1));
  const gone = a.accounts[0];
  a.accounts = [];
  await sync(a, server);
  assert.ok(!JSON.stringify(server.state).includes(gone.secret));
  assert.equal(Object.values(server.state.deleted)[0].k, await configHash(gone));
});

test("a very old version falls out of the history: kept for review, never lost", async () => {
  const { server, a, b } = await pair(account(1));
  for (let i = 0; i <= MAX_EDITS; i++) { edit(a, 0, { name: `Edit ${i}` }); await sync(a, server); }
  assert.equal(Object.values(a.state.entries)[0].v.length, MAX_EDITS);
  await sync(b, server);
  assert.deepEqual(names(b), [`Edit ${MAX_EDITS}`]);
  assert.deepEqual(reviewNames(b), ["Example 1"]);
});

test("validateState refuses damaged and foreign data", async () => {
  const { server } = await pair(account(1));
  const ok = () => structuredClone(server.state);
  validateState(ok());
  const id = Object.keys(server.state.entries)[0];
  for (const damage of [
    (s) => { delete s.closed; }, (s) => { s.entries = []; }, (s) => { s.entries[id].v = []; },
    (s) => { s.entries[id].v = ["x"]; }, (s) => { s.entries[id].account.secret = "not base32!"; },
    (s) => { s.entries[id].account.digits = 9; }, (s) => { s.deleted[id] = { v: s.entries[id].v, at: 1, merged: true }; },
    (s) => { s.deleted.other = { v: s.entries[id].v, at: 1 }; }, (s) => { s.closed = ["x"]; },
    (s) => { s.entries[id].pos.p = "1000000"; }, (s) => { s.entries[id].pos.p += "0"; }, (s) => { s.entries[id].pos.e = "x"; }, (s) => { s.entries[id].pos = null; },
    (s) => { Object.defineProperty(s.entries, "__proto__", { value: s.entries[id], enumerable: true, configurable: true }); },
  ]) { const s = ok(); damage(s); assert.throws(() => validateState(s)); }
  assert.throws(() => validateState(null));
});

const order = (d) => d.accounts.map((a) => a.name.replace("Example ", "")).join(" ");
const move = (d, n, to) => { d.accounts = moveAccount(d.accounts, d.accounts.find((a) => a.name === `Example ${n}`).id, to); };
const five = () => pair(...[1, 2, 3, 4, 5].map((n) => account(n)));
const add = (d, n) => { d.accounts = [...d.accounts, { id: newId(), ...account(n) }]; };

test("order: a move on either device arrives on the other; only the moved entry changes", async () => {
  const { server, a, b } = await five();
  assert.equal(order(b), "1 2 3 4 5");
  const before = structuredClone(server.state.entries);
  move(a, 5, 0); await sync(a, server); await sync(b, server);
  assert.equal(order(b), "5 1 2 3 4");
  assert.equal(Object.keys(before).filter((id) => server.state.entries[id].pos.p !== before[id].pos.p).length, 1);
  move(b, 1, 3); await sync(b, server); await sync(a, server);
  assert.equal(order(a), "5 2 3 1 4");
  assert.deepEqual([a.accounts, reviewNames(a)], [b.accounts, []]);
});

test("order: new entries follow at the end after a manual sort, also when both devices add offline", async () => {
  const { server, a, b } = await five();
  move(a, 1, 4); add(a, 6); add(a, 7); add(b, 8); add(b, 9);
  await sync(a, server); await sync(b, server); await sync(a, server);
  assert.equal(order(a), "2 3 4 5 1 6 7 8 9");
  assert.deepEqual(b.accounts, a.accounts);
});

test("order: moves of different entries on two offline devices both count, with a deletion and an addition", async () => {
  for (const seq of ["ab", "ba"]) {
    const { server, a, b } = await five();
    move(a, 5, 0); a.accounts = a.accounts.filter((x) => x.name !== "Example 3");
    move(b, 1, 3); add(b, 6);
    for (const d of seq === "ab" ? [a, b, a] : [b, a, b]) await sync(d, server);
    assert.equal(order(a), "5 2 4 1 6");
    assert.deepEqual([b.accounts, reviewNames(b)], [a.accounts, []]);
  }
});

test("order: the same entry moved on both devices ends in one place, a moved entry deleted elsewhere stays deleted", async () => {
  const { server, a, b } = await five();
  move(a, 3, 0); move(b, 3, 4);
  await sync(a, server); await sync(b, server); await sync(a, server);
  assert.deepEqual(a.accounts, b.accounts);
  assert.ok(["3 1 2 4 5", "1 2 4 5 3"].includes(order(a)));
  a.accounts = a.accounts.filter((x) => x.name !== "Example 4"); move(b, 4, 0);
  await sync(a, server); await sync(b, server); await sync(a, server);
  assert.ok(!order(b).includes("4"));
  assert.deepEqual([a.accounts, reviewNames(a)], [b.accounts, []]); // moving alone asks nothing
});

test("order: favorites stay first, a new favorite goes to the end of the favorites on both devices", async () => {
  const { server, a, b } = await five();
  const favorite = (d, n, on) => { d.accounts = setFavorite(d.accounts, d.accounts.find((x) => x.name === `Example ${n}`).id, on); };
  favorite(a, 4, true); favorite(a, 2, true); await sync(a, server); await sync(b, server);
  assert.equal(order(b), "4 2 1 3 5");
  favorite(b, 4, false); add(b, 6); await sync(b, server); await sync(a, server);
  assert.equal(order(a), "2 4 1 3 5 6");
});

test("order: a joining device takes the shared order; its own entries follow in their order", async () => {
  const { server, a } = await five();
  move(a, 5, 0); await sync(a, server);
  const mine = [8, 2, 7, 5, 6].map((n) => ({ id: newId(), ...account(n) }));
  const joined = await join(server.state, mine, { at: 1, newId });
  assert.equal(order(joined), "5 1 2 3 4 8 7 6");
});

test("order: states without positions stay readable; the first sync writes one order for all", async () => {
  const { server, a, b } = await five();
  const strip = (s) => { for (const e of Object.values(s.entries)) delete e.pos; };
  for (const s of [server.state, a.state, b.state]) strip(s);
  validateState(structuredClone(server.state));
  move(a, 5, 0); add(b, 6); // b had an order of its own before
  b.accounts = moveAccount(b.accounts, b.accounts[1].id, 0);
  await sync(a, server); await sync(b, server); await sync(a, server);
  assert.equal(order(a), "5 1 2 3 4 6");
  assert.deepEqual(b.accounts, a.accounts);
  strip(server.state);
  assert.equal(order(await join(server.state, [{ id: newId(), ...account(7) }], { at: 1, newId })).split(" ").at(-1), "7");
});

test("order: there is always a key between two keys, and keys stay short", () => {
  let lo = "10000000", hi = "10000001";
  for (let i = 0; i < 300; i++) { const p = between(lo, hi); assert.ok(isKey(p) && lo < p && p < hi, `${lo} ${p} ${hi}`); if (i % 3) hi = p; else lo = p; }
  assert.ok(between("0zzzzzzz", "10000000") > "0zzzzzzz");
  assert.ok(between("10000000", "1000000001") < "1000000001");
  assert.ok(lo.length < 90, String(lo.length));
});

// Random histories: four devices, random edits, offline phases, stale server copies.
test("property: devices converge, deletions hold, and no version disappears silently", async () => {
  let seed = 24;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
  for (let run = 0; run < 150; run++) {
    const server = {}, devices = Array.from({ length: 4 }, () => device()), copies = [];
    const written = new Map(); // config of every entry ever created -> true
    const removed = new Set(); // configs a user deleted or replaced
    let n = run * 1000;
    for (let step = 0; step < 60; step++) {
      const d = devices[rnd(4)], i = d.accounts.length ? rnd(d.accounts.length) : -1;
      const op = rnd(10);
      if (op <= 1) { const x = { id: newId(), ...account(++n) }; d.accounts = [...d.accounts, x]; written.set(configOf(x), true); }
      else if (op === 2 && i >= 0) edit(d, i, { name: `Name ${++n}` });
      else if (op === 3 && i >= 0) { removed.add(configOf(d.accounts[i])); edit(d, i, { secret: secret(++n) }); written.set(configOf(d.accounts[i]), true); }
      else if (op === 4 && i >= 0) { removed.add(configOf(d.accounts[i])); d.accounts = d.accounts.filter((_, k) => k !== i); }
      else if (op === 8 && i >= 0) { const same = d.accounts.map((x, k) => k).filter((k) => d.accounts[k].favorite === d.accounts[i].favorite); d.accounts = moveAccount(d.accounts, d.accounts[i].id, same[rnd(same.length)]); }
      else if (op === 9 && i >= 0) d.accounts = setFavorite(d.accounts, d.accounts[i].id, d.accounts[i].favorite !== true);
      else if (op === 5 && copies.length && rnd(4) === 0) server.state = structuredClone(copies[rnd(copies.length)]); // rollback
      else { await sync(d, server); copies.push(structuredClone(server.state)); }
    }
    for (let round = 0; round < 3; round++) for (const d of devices) await sync(d, server);
    for (const d of devices) {
      assert.ok(sameState(d.state, server.state), `run ${run}: states differ`);
      assert.deepEqual(d.accounts, devices[0].accounts, `run ${run}: order differs`);
      assert.equal(new Set(d.accounts.map(configOf)).size, d.accounts.length);
    }
    const live = new Set(devices[0].accounts.map(configOf));
    const kept = new Set(Object.values(server.state.review).map((r) => configOf(r.account)));
    for (const c of written.keys()) assert.ok(live.has(c) || kept.has(c) || removed.has(c), `run ${run}: ${c} lost`);
    const again = merge(server.state, server.state);
    assert.ok(sameState(again, server.state));
  }
});

test("property: merge is commutative", async () => {
  const { a, b, server } = await pair(account(1), account(2), account(3));
  edit(a, 0, { name: "A" }); edit(b, 0, { name: "B" }); b.accounts = b.accounts.slice(0, 2);
  a.accounts = [...a.accounts, { id: newId(), ...account(9, { name: "x" }) }]; b.accounts = [...b.accounts, { id: newId(), ...account(9, { name: "y" }) }];
  const x = (await capture(a.state, a.accounts, { at: 1, newId })).state, y = (await capture(b.state, b.accounts, { at: 2, newId })).state;
  assert.ok(sameState(merge(x, y), merge(y, x)));
  assert.ok(sameState(merge(merge(x, y), y), merge(x, y)));
  assert.ok(sameState(merge(merge(x, server.state), y), merge(x, merge(server.state, y))));
});
