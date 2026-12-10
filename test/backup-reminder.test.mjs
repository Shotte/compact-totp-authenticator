// Backup reminder (#106, D-K1/D-K2): due logic with an injected clock, the metadata written
// only by a verified encrypted export, tampering limited to showing or hiding the notice, and
// the on/off setting. Synthetic data only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createService } from "../src/lib/service.js";
import { backupReminderDue, validBackupInfo, BACKUP_REMINDER_MS } from "../src/lib/backup-reminder.js";
import { validateSettings, DEFAULT_SETTINGS } from "../src/lib/settings.js";
import { syntheticAccounts } from "./helpers/fixtures.mjs";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";

const PW = "correct horse battery staple", EXP = "export passphrase for tests";
const DAY = 24 * 60 * 60 * 1000;
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r.result; };
const err = (r) => { assert.equal(r.ok, false, JSON.stringify(r)); return r.reason ? `${r.error}:${r.reason}` : r.error; };

async function vault(n = 2) {
  const env = { session: fakeArea(), local: fakeArea(), alarms: fakeAlarms(), clk: clock() };
  env.svc = createService({ session: env.session, local: env.local, alarms: env.alarms, now: env.clk.now });
  env.call = (cmd, args = {}) => env.svc.handle({ cmd, ...args });
  ok(await env.call("setup", { password: PW, confirm: PW }));
  let revision = 1;
  for (const a of syntheticAccounts(n)) ({ revision } = ok(await env.call("addAccount", { revision, account: a })));
  env.revision = revision;
  env.info = async () => (await env.local.get("backupInfo")).backupInfo;
  return env;
}
const encrypted = (env, extra = {}) => env.call("exportVault",
  { kind: "encrypted", password: PW, exportPassword: EXP, confirm: EXP, ...extra });

test("due: never exported and the vault has entries; nothing due for an empty vault or when off", () => {
  const now = 1_800_000_000_000;
  assert.equal(backupReminderDue({ enabled: true, info: undefined, revision: 3, count: 1, now }), true);
  assert.equal(backupReminderDue({ enabled: true, info: undefined, revision: 1, count: 0, now }), false);
  assert.equal(backupReminderDue({ enabled: false, info: undefined, revision: 3, count: 1, now }), false);
});

test("due: only when older than 30 days AND the vault changed since the export", () => {
  const now = 1_800_000_000_000;
  const at = (age, revision) => ({ exportedAt: now - age, revision });
  const due = (info, revision = 5) => backupReminderDue({ enabled: true, info, revision, count: 2, now });
  assert.equal(due(at(BACKUP_REMINDER_MS, 4)), true, "exactly 30 days and changed");
  assert.equal(due(at(BACKUP_REMINDER_MS - 1, 4)), false, "changed but younger than 30 days");
  assert.equal(due(at(400 * DAY, 5)), false, "old but unchanged");
  assert.equal(due(at(-DAY, 4)), false, "export time in the future (clock moved back): hidden, never an error");
});

test("tampering: malformed metadata counts as no export (shows the notice), never throws", () => {
  const now = 1_800_000_000_000;
  for (const info of [null, "x", {}, { exportedAt: "1", revision: 1 }, { exportedAt: 1, revision: 0 },
    { exportedAt: 1.5, revision: 2 }, { exportedAt: -1, revision: 2 }, { exportedAt: 1, revision: Number.MAX_VALUE }]) {
    assert.equal(validBackupInfo(info), null, JSON.stringify(info));
    assert.equal(backupReminderDue({ enabled: true, info, revision: 2, count: 1, now }), true);
  }
  assert.deepEqual(validBackupInfo({ exportedAt: 5, revision: 2, extra: "dropped" }), { exportedAt: 5, revision: 2 });
});

test("service: a verified encrypted export records time and revision, nothing else", async () => {
  const env = await vault(3);
  assert.equal(await env.info(), undefined);
  env.clk.advance(60_000); // inside the auto-lock window
  ok(await encrypted(env));
  assert.deepEqual(await env.info(), { exportedAt: env.clk.now(), revision: env.revision });
  assert.equal(backupReminderDue({ enabled: true, info: await env.info(), revision: env.revision, count: 3,
    now: env.clk.now() + 365 * DAY }), false, "unchanged vault: no reminder however old");
});

test("service: plain and legacy exports and failed exports never write the metadata", async () => {
  const env = await vault(2);
  ok(await env.call("exportVault", { kind: "plain", password: PW, confirmed: true }));
  ok(await env.call("exportVault", { kind: "legacy", password: PW, confirmed: true }));
  assert.equal(err(await encrypted(env, { password: "wrong master password!" })), "invalid:current-password");
  assert.equal(err(await encrypted(env, { confirm: EXP + "x" })), "invalid:password-mismatch");
  const subtle = globalThis.crypto.subtle, realEncrypt = subtle.encrypt.bind(subtle);
  let corrupt = true;
  subtle.encrypt = async (...a) => { // the export does not decrypt back: no file, no metadata
    const out = new Uint8Array(await realEncrypt(...a));
    if (corrupt) { corrupt = false; out[0] ^= 1; }
    return out.buffer;
  };
  try { assert.equal(err(await encrypted(env)), "invalid:export-verify"); } finally { subtle.encrypt = realEncrypt; }
  ok(await env.call("lock"));
  assert.equal(err(await encrypted(env)), "locked:none");
  assert.equal(await env.info(), undefined);
});

test("service: tampered or unwritable metadata never touches the vault or blocks an export", async () => {
  const env = await vault(2);
  await env.local.set({ backupInfo: { exportedAt: "garbage", revision: -1, secret: "x" } });
  const { vault: before } = await env.local.get("vault");
  assert.equal(ok(await env.call("listAccounts")).accounts.length, 2);
  ok(await encrypted(env));
  assert.deepEqual(await env.info(), { exportedAt: env.clk.now(), revision: env.revision }, "replaced, not merged");
  assert.deepEqual((await env.local.get("vault")).vault, before, "export and metadata never write the vault");
  const set = env.local.set;
  env.local.set = async (obj) => { if ("backupInfo" in obj) throw new Error("quota"); return set(obj); };
  assert.equal(ok(await encrypted(env)).count, 2, "the finished file is still handed out");
  env.local.set = set;
});

test("settings: backupReminder defaults to on and accepts only booleans", () => {
  assert.equal(DEFAULT_SETTINGS.backupReminder, true);
  assert.equal(validateSettings({}).backupReminder, true);
  assert.equal(validateSettings({ backupReminder: false }).backupReminder, false);
  for (const v of ["false", 0, null, {}]) assert.equal(validateSettings({ backupReminder: v }).backupReminder, true);
});
