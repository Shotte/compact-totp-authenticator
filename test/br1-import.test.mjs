// BR1 (#17, A-R1, D-I1, D-I2; owner approval 2026-12-14): selective, append-only import of an
// encrypted cta-export into a non-empty vault, on the checked-backup token of #25 V2. Also the
// selection for plaintext imports. Synthetic secrets only; real PBKDF2.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createService, REPLACE_TTL_MS } from "../src/lib/service.js";
import { syntheticSecret } from "./helpers/fixtures.mjs";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";

const PW = "destination master password", OLD = "backup source master pass", EXP = "export password for the test";
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r.result; };
const err = (r) => { assert.equal(r.ok, false, JSON.stringify(r)); return r.reason ? `${r.error}:${r.reason}` : r.error; };
function makeEnv() {
  const env = { session: fakeArea(), local: fakeArea(), alarms: fakeAlarms(), clk: clock() };
  env.svc = createService({ session: env.session, local: env.local, alarms: env.alarms, now: env.clk.now });
  env.call = (cmd, args = {}) => env.svc.handle({ cmd, ...args });
  return env;
}
async function vault(password, accounts) {
  const env = makeEnv();
  ok(await env.call("setup", { password, confirm: password }));
  let revision = 1;
  for (const account of accounts) ({ revision } = ok(await env.call("addAccount", { revision, account })));
  return env;
}
const list = async (env) => ok(await env.call("listAccounts")).accounts;
const acct = (name, i, extra = {}) => ({ name, secret: syntheticSecret(i), ...extra });
// Backup: two new accounts (one a favorite), one duplicate of the destination, one conflict
// (same secret as a destination account, other digits), one name clash.
const BACKUP = [acct("Backup Mail", 1), acct("Backup Bank", 2), acct("Shared", 3), acct("Clash", 4, { digits: 8 }), acct("Current Chat", 5)];
const CURRENT = [acct("Current Chat", 10), acct("Shared here", 3), acct("Other digits", 4)];
let backupText;
async function backup() {
  if (!backupText) {
    const src = await vault(OLD, BACKUP);
    const l = ok(await src.call("listAccounts"));
    ok(await src.call("setFavorite", { id: l.accounts[1].id, favorite: true, revision: l.revision })); // "Backup Bank"
    backupText = ok(await src.call("exportVault", { kind: "encrypted", password: OLD, exportPassword: EXP, confirm: EXP })).text;
  }
  return backupText;
}
async function checked() {
  const env = await vault(PW, CURRENT);
  env.p = ok(await env.call("replacePreview", { text: await backup(), password: EXP, masterPassword: PW }));
  return env;
}
const byName = (p, name) => p.rows.find((r) => r.name === name);

test("check: the preview rows show new, duplicate, conflict and name-conflict, without secrets", async () => {
  const env = await checked();
  const st = Object.fromEntries(env.p.rows.map((r) => [r.name, r.status]));
  assert.deepEqual(st, { "Backup Bank": "new", "Backup Mail": "new", Shared: "duplicate", Clash: "conflict", "Current Chat": "name-conflict" });
  const text = JSON.stringify(env.p);
  for (const a of BACKUP) assert.equal(text.includes(a.secret), false);
});

test("add selected: only the ticked rows are appended, existing accounts unchanged, favorites stay first", async () => {
  const env = await checked();
  const before = await list(env);
  const pick = [byName(env.p, "Backup Bank").index, byName(env.p, "Current Chat").index];
  const r = ok(await env.call("replaceAdd", { token: env.p.token, selected: pick }));
  assert.equal(r.imported, 2);
  const after = await list(env);
  assert.deepEqual(after.map((a) => [a.name, a.favorite === true]),
    [["Backup Bank", true], ["Current Chat", false], ["Shared here", false], ["Other digits", false], ["Current Chat", false]]);
  for (const b of before) assert.deepEqual(after.find((a) => a.id === b.id), b, `${b.name} unchanged`);
  assert.equal(err(await env.call("replaceAdd", { token: env.p.token, selected: pick })), "conflict", "single use");
});

test("duplicates and conflicts are never imported, even when their index is sent", async () => {
  const env = await checked();
  const bad = [byName(env.p, "Shared").index, byName(env.p, "Clash").index];
  assert.equal(err(await env.call("replaceAdd", { token: env.p.token, selected: bad })), "invalid:import-nothing");
  assert.equal((await list(env)).length, 3, "nothing written");
});

test("empty or malformed selection: refused, nothing written", async () => {
  for (const selected of [[], [-1], ["1"], [1.5], "all"]) {
    const env = await checked();
    const e = err(await env.call("replaceAdd", { token: env.p.token, selected }));
    assert.ok(["invalid:import-nothing", "invalid:import-selection"].includes(e), `${JSON.stringify(selected)}: ${e}`);
    assert.equal((await list(env)).length, 3);
  }
});

test("wrong export password or wrong master password at the check: nothing staged, nothing written", async () => {
  const env = await vault(PW, CURRENT);
  const text = await backup();
  assert.equal(err(await env.call("replacePreview", { text, password: "wrong export password", masterPassword: PW })), "invalid:import-decrypt");
  assert.equal(err(await env.call("replacePreview", { text, password: EXP, masterPassword: "wrong master password" })), "invalid:current-password");
  assert.equal((await env.session.get("pendingReplace")).pendingReplace, undefined);
  assert.equal((await list(env)).length, 3);
});

test("concurrent write after the check: the stale preview is refused, the other change kept", async () => {
  const env = await checked();
  const l = ok(await env.call("listAccounts"));
  ok(await env.call("addAccount", { revision: l.revision, account: acct("Added elsewhere", 20) }));
  assert.equal(err(await env.call("replaceAdd", { token: env.p.token, selected: [byName(env.p, "Backup Mail").index] })), "conflict");
  assert.deepEqual((await list(env)).map((a) => a.name).at(-1), "Added elsewhere");
});

test("expiry and lock: an expired check or a lock in between writes nothing", async () => {
  const env = await checked();
  env.clk.advance(REPLACE_TTL_MS);
  assert.equal(err(await env.call("replaceAdd", { token: env.p.token, selected: [0] })), "invalid:replace-expired");
  const env2 = await checked();
  ok(await env2.call("lock"));
  ok(await env2.call("unlock", { password: PW }));
  assert.equal(err(await env2.call("replaceAdd", { token: env2.p.token, selected: [0] })), "conflict");
  assert.equal((await list(env2)).length, 3);
});

test("replaceAdd needs a password session (default deny)", async () => {
  const { levelOf } = await import("../src/lib/service.js");
  assert.equal(levelOf("replaceAdd"), "password");
});

test("the 1,000-account limit holds for the result of an addition (shared append helper)", async () => {
  const env = await checked(); // 3 accounts; 999 more would exceed the limit
  const text = Array.from({ length: 999 }, (_, i) => `otpauth://totp/N${i}?secret=${syntheticSecret(5000 + i)}`).join("\n");
  const pre = ok(await env.call("importPreview", { text }));
  assert.equal(err(await env.call("importApply", { revision: pre.revision, fileHash: pre.fileHash, text, masterPassword: PW })), "invalid:import-too-many");
  assert.equal((await list(env)).length, 3);
});

test("plaintext import: the selection applies there too; absent selection keeps the 1.1 behaviour", async () => {
  const env = await vault(PW, CURRENT);
  const text = [acct("Plain A", 30), acct("Plain B", 31), acct("Plain C", 32)].map((a) => `otpauth://totp/${encodeURIComponent(a.name)}?secret=${a.secret}`).join("\n");
  let pre = ok(await env.call("importPreview", { text }));
  ok(await env.call("importApply", { revision: pre.revision, fileHash: pre.fileHash, text, masterPassword: PW, selected: [1] }));
  assert.deepEqual((await list(env)).map((a) => a.name).slice(3), ["Plain B"]);
  pre = ok(await env.call("importPreview", { text }));
  const r = ok(await env.call("importApply", { revision: pre.revision, fileHash: pre.fileHash, text, masterPassword: PW }));
  assert.equal(r.imported, 2, "all importable rows; Plain B is now a duplicate");
});
