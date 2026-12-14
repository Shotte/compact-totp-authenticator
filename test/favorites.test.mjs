// U1 favorites and ordering (CTA 1.2.0, A-U2, A-U3, D-U1, docs/UI-PROPOSAL-1.2-LOCAL.md §1):
// the favorites block, moves inside a block, the popup order in every sort mode, export and
// restore, and the password-only write rule. Synthetic data only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setFavorite, moveAccount, sortForView, updateAccount, matchesQuery } from "../src/lib/accounts.js";
import { portable, plainExport, accountsFromPortable } from "../src/lib/export.js";
import { createService } from "../src/lib/service.js";
import { openVault } from "../src/lib/vault.js";
import { deriveKey } from "../src/lib/kdf.js";
import { toB64 } from "../src/lib/crypto.js";
import { syntheticSecret } from "./helpers/fixtures.mjs";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";

const acc = (id, name, favorite) => ({ id, name, url: "", secret: syntheticSecret(id.charCodeAt(0)), algorithm: "SHA-1", digits: 6, period: 30, ...(favorite ? { favorite: true } : {}) });
const ids = (list) => list.map((a) => a.id).join("");

test("setFavorite: a new favorite ends the favorites block, a removed one starts the rest", () => {
  const list = [acc("a", "A", true), acc("b", "B"), acc("c", "C"), acc("d", "D")];
  const on = setFavorite(list, "c", true);
  assert.equal(ids(on), "acbd");
  assert.equal(on[1].favorite, true);
  const off = setFavorite(on, "a", false);
  assert.equal(ids(off), "cabd");
  assert.equal("favorite" in off[1], false, "unmarked accounts carry no flag");
  assert.throws(() => setFavorite(list, "b", "yes"), { reason: "favorite" });
  assert.throws(() => setFavorite(list, "zz", true), { reason: "unknown-account" });
});

test("moveAccount stays inside its block; editing keeps the flag", () => {
  const list = [acc("a", "A", true), acc("b", "B", true), acc("c", "C"), acc("d", "D")];
  assert.equal(ids(moveAccount(list, "b", 0)), "bacd");
  assert.equal(ids(moveAccount(list, "d", 2)), "abdc");
  assert.throws(() => moveAccount(list, "b", 2), { reason: "index" }, "favorite into the rest");
  assert.throws(() => moveAccount(list, "c", 1), { reason: "index" }, "rest into the favorites");
  assert.equal(updateAccount(list, "a", { name: "A2" })[0].favorite, true);
});

test("sortForView: favorites first in every sort mode, the mode applies inside each block; search keeps it", () => {
  const list = [acc("a", "Zeta"), acc("b", "beta", true), acc("c", "Alpha"), acc("d", "Delta", true)];
  assert.equal(ids(sortForView(list, "manual")), "bdac");
  assert.equal(ids(sortForView(list, "alpha")), "bdca");
  assert.equal(ids(sortForView(list, "revalpha")), "dbac");
  assert.equal(ids(sortForView(list, "alpha").filter((x) => matchesQuery(x.name, "ta"))), "bda");
  assert.equal(ids(list), "abcd", "the input is not changed");
});

test("export: only the encrypted payload carries favorite, only where set; restore groups favorites first", () => {
  const list = [acc("a", "A"), acc("b", "B", true)];
  assert.deepEqual(Object.keys(portable(list)[1]), ["name", "secret", "url", "algorithm", "digits", "period"], "1.1 shape by default");
  assert.equal(portable(list, { favorites: true })[1].favorite, true);
  assert.equal("favorite" in portable(list, { favorites: true })[0], false, "no favorite:false key");
  assert.equal(JSON.stringify(plainExport(list, "x")).includes("favorite"), false, "plaintext never");
  let n = 0;
  const back = accountsFromPortable(portable(list, { favorites: true }), () => `id${n++}`);
  assert.deepEqual(back.map((a) => [a.name, a.favorite === true]), [["B", true], ["A", false]]);
});

// Service level: password-only writes, the popup order, persistence, the biometric view.
const PW = "correct horse battery staple", EXPORT_PW = "export passphrase for tests";
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r.result; };
const err = (r) => { assert.equal(r.ok, false, JSON.stringify(r)); return r.reason ? `${r.error}:${r.reason}` : r.error; };
async function ready() {
  const env = { session: fakeArea(), local: fakeArea(), alarms: fakeAlarms(), clk: clock() };
  env.svc = createService({ session: env.session, local: env.local, alarms: env.alarms, now: env.clk.now });
  env.call = (cmd, args = {}) => env.svc.handle({ cmd, ...args });
  ok(await env.call("setup", { password: PW, confirm: PW }));
  let revision = 1;
  for (const [i, name] of ["Gamma", "Alpha", "Beta"].entries()) {
    ({ revision } = ok(await env.call("addAccount", { revision, account: { name, secret: syntheticSecret(70 + i) } })));
  }
  return env;
}
const list = async (env) => ok(await env.call("listAccounts"));
const names = (xs) => xs.map((x) => x.name);

test("service: setFavorite reorders the vault, getCodes carries the flag, a cross-block move is refused", async () => {
  const env = await ready();
  let l = await list(env);
  ok(await env.call("setFavorite", { id: l.accounts[2].id, favorite: true, revision: l.revision }));
  l = await list(env);
  assert.deepEqual(names(l.accounts), ["Beta", "Gamma", "Alpha"]);
  // the flag only where set: the 1.1 shape of every other account stays the same
  assert.deepEqual(l.accounts.map((a) => a.favorite), [true, undefined, undefined]);
  assert.equal("favorite" in l.accounts[1], false);
  assert.equal(err(await env.call("moveAccount", { id: l.accounts[2].id, toIndex: 0, revision: l.revision })), "invalid:index");
  assert.equal(err(await env.call("setFavorite", { id: l.accounts[0].id, favorite: 1, revision: l.revision })), "invalid:favorite");
  const codes = ok(await env.call("getCodes")).codes;
  assert.deepEqual(names(sortForView(codes, "alpha")), ["Beta", "Alpha", "Gamma"], "popup: favorite first, then A–Z");
  assert.equal(JSON.stringify(codes).includes(syntheticSecret(70)), false, "no secret in codes");
  // Survives lock and unlock, and an encrypted export with restore by replacement.
  ok(await env.call("lock")); ok(await env.call("unlock", { password: PW }));
  assert.equal((await list(env)).accounts[0].favorite, true);
  const exp = ok(await env.call("exportVault", { password: PW, kind: "encrypted", exportPassword: EXPORT_PW, confirm: EXPORT_PW }));
  l = await list(env);
  ok(await env.call("setFavorite", { id: l.accounts[0].id, favorite: false, revision: l.revision }));
  const rp = ok(await env.call("replacePreview", { text: exp.text, password: EXPORT_PW, masterPassword: PW }));
  ok(await env.call("replaceApply", { token: rp.token }));
  assert.deepEqual((await list(env)).accounts.map((a) => [a.name, a.favorite]), [["Beta", true], ["Gamma", undefined], ["Alpha", undefined]]);
  const { vault } = await env.local.get("vault");
  assert.equal((await openVault(await deriveKey(PW, vault.kdf), vault)).accounts[0].favorite, true, "stored in the vault");
});

test("service: a biometric session sees favorites read-only and cannot change them", async () => {
  const env = await ready();
  let l = await list(env);
  ok(await env.call("setFavorite", { id: l.accounts[1].id, favorite: true, revision: l.revision }));
  const prf = crypto.getRandomValues(new Uint8Array(32));
  ok(await env.call("bioEnrol", { masterPassword: PW, credentialId: "Y3JlZGVudGlhbC0x", prfSalt: toB64(crypto.getRandomValues(new Uint8Array(32))), prf: toB64(prf) }));
  ok(await env.call("lock"));
  assert.equal(ok(await env.call("bioUnlock", { prf: toB64(prf) })).level, "biometric");
  const codes = ok(await env.call("getCodes")).codes;
  assert.deepEqual(codes.map((c) => [c.name, c.favorite]), [["Alpha", true], ["Gamma", undefined], ["Beta", undefined]]);
  for (const [cmd, args] of [["setFavorite", { id: codes[1].id, favorite: true, revision: l.revision + 1 }], ["moveAccount", { id: codes[2].id, toIndex: 1, revision: l.revision + 1 }]]) {
    assert.equal(err(await env.call(cmd, args)), "locked:password-required", cmd);
  }
});

test("options page: the star is a toggle with aria-pressed, arrows stop at the block border, 8 locales have the label", () => {
  const js = readFileSync(new URL("../src/options/options.js", import.meta.url), "utf8");
  assert.match(js, /mutate\("setFavorite", \{ id: a\.id, favorite: !a\.favorite \}/);
  assert.match(js, /star\.setAttribute\("aria-pressed"/);
  assert.match(js, /!list\[i - 1\]\.favorite !== !a\.favorite/);
  assert.match(js, /!list\[i \+ 1\]\.favorite !== !a\.favorite/);
  for (const l of ["de", "en", "es", "fr", "it", "nl", "pl", "pt_BR"]) {
    const m = JSON.parse(readFileSync(new URL(`../src/_locales/${l}/messages.json`, import.meta.url), "utf8"));
    assert.ok(m.favorite?.message, l);
    assert.match(m.sortNote.message, /★/, l);
  }
  const popup = readFileSync(new URL("../src/popup/popup.js", import.meta.url), "utf8");
  assert.equal(/favorite|★/.test(popup), false, "owner choice U1-a (1): no mark in the popup");
});
