// #166: every encrypted backup CTA creates can be restored by CTA, also above the 1,000-entry limit
// of files from other sources. The vault is filled as in the issue: import 1,000, add one by hand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createService } from "../src/lib/service.js";
import { MAX_BACKUP_BYTES } from "../src/lib/legacy.js";
import { MAX_EXPORT_BYTES } from "../src/lib/export.js";
import { syntheticSecret } from "./helpers/fixtures.mjs";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";

const PW = "synthetic master password", EXP = "synthetic export password";
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300)); return r.result; };
async function vault(accounts = []) {
  const svc = createService({ session: fakeArea(), local: fakeArea(), alarms: fakeAlarms(), now: clock().now });
  const call = (cmd, args = {}) => svc.handle({ cmd, ...args });
  ok(await call("setup", { password: PW, confirm: PW }));
  let revision = 1;
  for (const account of accounts) ({ revision } = ok(await call("addAccount", { revision, account })));
  return { call, count: async () => ok(await call("listAccounts")).accounts.length, revision };
}
const uris = (n) => Array.from({ length: n }, (_, i) => `otpauth://totp/Synthetic%20${i}?secret=${syntheticSecret(i)}`).join("\n");
const LOCAL = [{ name: "Local only", secret: syntheticSecret(90_000) }, { name: "Also in the backup", secret: syntheticSecret(5) }];

for (const n of [1000, 1001]) {
  test(`${n} entries: export, check, restore into an empty vault, replace and add in a populated one`, async () => {
    const src = await vault();
    const text = uris(1000);
    const pre = ok(await src.call("importPreview", { text }));
    let { revision } = ok(await src.call("importApply", { revision: pre.revision, fileHash: pre.fileHash, text, masterPassword: PW }));
    for (let i = 1000; i < n; i++) ({ revision } = ok(await src.call("addAccount", { revision, account: { name: `Synthetic ${i}`, secret: syntheticSecret(i) } })));
    const file = ok(await src.call("exportVault", { kind: "encrypted", password: PW, exportPassword: EXP, confirm: EXP }));
    assert.equal(file.count, n);
    const check = async (v) => ok(await v.call("replacePreview", { text: file.text, password: EXP, masterPassword: PW }));

    const empty = await vault();
    let p = await check(empty);
    assert.equal(p.backupCount, n);
    ok(await empty.call("replaceApply", { token: p.token }));
    assert.equal(await empty.count(), n);

    const replaced = await vault(LOCAL);
    p = await check(replaced);
    ok(await replaced.call("replaceApply", { token: p.token }));
    assert.equal(await replaced.count(), n);

    const added = await vault(LOCAL);
    p = await check(added);
    const selected = p.rows.filter((r) => r.status === "new").map((r) => r.index);
    assert.equal(ok(await added.call("replaceAdd", { token: p.token, selected })).imported, n - 1); // one duplicate
    assert.equal(await added.count(), n + 1);
  });
}

test("the page hands every backup of a permitted size to the check", () => assert.equal(MAX_BACKUP_BYTES, MAX_EXPORT_BYTES));

test("files from other sources keep the limit of 1,000 entries", async () => {
  const v = await vault();
  const r = await v.call("importPreview", { text: uris(1001) });
  assert.equal(r.reason, "too-many");
});
