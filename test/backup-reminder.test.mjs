// Backup reminder (#106, D-K1/D-K2): due logic with an injected clock, the metadata recorded
// only after the user confirms that a verified encrypted export was saved (a started download
// proves nothing, owner correction 2026-12-10), tampering limited to showing or hiding the
// notice, and the on/off setting. Synthetic data only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createService } from "../src/lib/service.js";
import { backupReminderDue, validBackupInfo, recordBackup, BACKUP_REMINDER_MS } from "../src/lib/backup-reminder.js";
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

test("regression: starting an encrypted export alone records nothing; the reminder stays due", async () => {
  const env = await vault(3);
  env.clk.advance(60_000); // inside the auto-lock window
  const r = ok(await encrypted(env));
  assert.deepEqual(r.backup, { exportedAt: env.clk.now(), revision: env.revision }, "mark of this export, nothing else");
  assert.equal(await env.info(), undefined, "the download was only handed to the browser");
  assert.equal(backupReminderDue({ enabled: true, info: await env.info(), revision: env.revision, count: 3,
    now: env.clk.now() }), true, "ignoring the confirmation keeps the reminder due");
});

test("confirmation records the mark and resets the reminder; malformed marks are refused", async () => {
  const env = await vault(3);
  const { backup } = ok(await encrypted(env));
  for (const bad of [undefined, null, {}, { exportedAt: 1, revision: 0 }]) assert.equal(await recordBackup(env.local, bad), false);
  assert.equal(await env.info(), undefined);
  assert.equal(await recordBackup(env.local, { ...backup, extra: "dropped" }), true);
  assert.deepEqual(await env.info(), backup);
  assert.equal(backupReminderDue({ enabled: true, info: await env.info(), revision: env.revision, count: 3,
    now: env.clk.now() + 365 * DAY }), false, "unchanged vault: no reminder however old");
});

test("confirmation of an older export never covers a newer vault state or a newer record", async () => {
  const env = await vault(2);
  const { backup: old } = ok(await encrypted(env));
  const [extra] = syntheticAccounts(3).slice(2);
  const { revision } = ok(await env.call("addAccount", { revision: env.revision, account: extra }));
  assert.ok(await recordBackup(env.local, old), "late confirmation of the earlier file");
  const due = (now) => backupReminderDue({ enabled: true, info: old, revision, count: 3, now });
  assert.equal((await env.info()).revision, old.revision, "the record keeps the exported revision");
  assert.equal(due(old.exportedAt + BACKUP_REMINDER_MS), true, "the newer state is due after 30 days");
  env.clk.advance(60_000);
  const { backup: newer } = ok(await encrypted(env));
  assert.ok(await recordBackup(env.local, newer));
  assert.equal(await recordBackup(env.local, old), false, "an older mark does not replace a newer record");
  assert.deepEqual(await env.info(), newer);
});

test("service: plain, legacy and failed exports offer no mark and never write the metadata", async () => {
  const env = await vault(2);
  assert.equal(ok(await env.call("exportVault", { kind: "plain", password: PW, confirmed: true })).backup, undefined);
  assert.equal(ok(await env.call("exportVault", { kind: "legacy", password: PW, confirmed: true })).backup, undefined);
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

test("tampered metadata never touches the vault or blocks an export; a confirmation replaces it", async () => {
  const env = await vault(2);
  await env.local.set({ backupInfo: { exportedAt: "garbage", revision: -1, secret: "x" } });
  const { vault: before } = await env.local.get("vault");
  assert.equal(ok(await env.call("listAccounts")).accounts.length, 2);
  const { backup } = ok(await encrypted(env));
  assert.ok(await recordBackup(env.local, backup));
  assert.deepEqual(await env.info(), backup, "replaced, not merged");
  assert.deepEqual((await env.local.get("vault")).vault, before, "export and metadata never write the vault");
});

test("settings: backupReminder defaults to on and accepts only booleans", () => {
  assert.equal(DEFAULT_SETTINGS.backupReminder, true);
  assert.equal(validateSettings({}).backupReminder, true);
  assert.equal(validateSettings({ backupReminder: false }).backupReminder, false);
  for (const v of ["false", 0, null, {}]) assert.equal(validateSettings({ backupReminder: v }).backupReminder, true);
});

test("after a confirmed backup: unchanged stays quiet, a later change is due only from day 30", async () => {
  const env = await vault(2);
  const { backup } = ok(await encrypted(env));
  assert.ok(await recordBackup(env.local, backup));
  const info = await env.info();
  const due = (revision, now) => backupReminderDue({ enabled: true, info, revision, count: 3, now });
  assert.equal(due(backup.revision, backup.exportedAt + 365 * DAY), false, "no change since the backup: never due");
  const [extra] = syntheticAccounts(3).slice(2);
  const { revision } = ok(await env.call("addAccount", { revision: env.revision, account: extra }));
  assert.equal(due(revision, backup.exportedAt + BACKUP_REMINDER_MS - 1), false, "changed, but younger than 30 days");
  assert.equal(due(revision, backup.exportedAt + BACKUP_REMINDER_MS), true, "changed and 30 days old");
});

// Page wiring (options.js): the confirmation line belongs to exactly one export. Static checks,
// because the page needs a browser; the browser behaviour is in the acceptance list (A-5c to A-5e).
test("page: a new export attempt and a lock drop the confirmation; only a held mark is recorded", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../src/options/options.js", import.meta.url), "utf8");
  const body = (name) => { const i = src.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return src.slice(i, src.indexOf("\n}\n", i)); };
  const exp = body("submitExport");
  assert.ok(exp.indexOf("dropBackupConfirm()") >= 0 && exp.indexOf("dropBackupConfirm()") < exp.indexOf('call("exportVault"'),
    "the old line is gone before the next export runs, so a failed or plain export cannot leave it");
  assert.match(body("showLocked"), /dropBackupConfirm\(\)/, "a lock drops the line");
  const conf = body("confirmBackup");
  assert.ok(conf.indexOf("if (!mark) return") >= 0 && conf.indexOf("if (!mark) return") < conf.indexOf("recordBackup("), "no mark, no record");
  assert.match(conf, /t\("backupRecorded"\)/);
  assert.equal(src.split("recordBackup(").length - 1, 1, "the page records a backup in confirmBackup only");
});

test("locales: the approved confirmation wording in all eight languages", async () => {
  const { readFileSync } = await import("node:fs");
  const msg = (l) => JSON.parse(readFileSync(new URL(`../src/_locales/${l}/messages.json`, import.meta.url), "utf8"));
  const de = msg("de"), en = msg("en");
  assert.equal(de.backupConfirmQuestion.message, "Hast du die Sicherungsdatei an einem sicheren Ort gespeichert?");
  assert.equal(de.backupConfirmButton.message, "Ja, gespeichert");
  assert.equal(de.backupRecorded.message, "Sicherung vermerkt");
  assert.equal(en.backupConfirmButton.message, "Yes, saved");
  for (const l of ["de", "en", "fr", "es", "pt_BR", "nl", "pl", "it"]) {
    const m = msg(l);
    for (const k of ["backupConfirmQuestion", "backupConfirmButton", "backupRecorded"]) assert.ok(m[k]?.message?.trim(), `${l} ${k}`);
  }
});
