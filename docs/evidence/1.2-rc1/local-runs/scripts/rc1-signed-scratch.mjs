// RC1 local check (not committed): signed XPIs, headless Firefox, signature checks on.
// 1-7: otpauth link list export from signed 1.1.90 and round trip into an empty vault.
// 4-3: an encrypted 1.2 backup with a favorite is refused by signed 1.1.0; without favorite it restores.
// Synthetic data only. Usage: node test/browser/rc1-signed-scratch.mjs <1.1.0.xpi> <1.1.90.xpi> <out.json>
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isDeepStrictEqual as same } from "node:util";
import { launchFirefox, sleep } from "./bidi.mjs";
import { exportRoundTripAccounts } from "../helpers/fixtures.mjs";
import { totp } from "../../src/lib/totp.js";
import { decodeBase32 } from "../../src/lib/base32.js";

const [OLD, NEW, OUT] = process.argv.slice(2).map((p) => resolve(p)); // nsIFile needs a native path
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const PW = "RC1-Testpasswort-2026", EXP = "RC1-Exportpasswort-2026"; // synthetic
const ACCOUNTS = exportRoundTripAccounts().slice(0, 3);
const AM = "ChromeUtils.importESModule(\"resource://gre/modules/AddonManager.sys.mjs\").AddonManager";
const SVC = "(typeof Services !== \"undefined\" ? Services : ChromeUtils.importESModule(\"resource://gre/modules/Services.sys.mjs\").Services)";
const results = [];
const record = (id, name, pass, details) => { results.push({ id, name, verdict: pass ? "PASS" : "FAIL", details }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${name}`); };

const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", port: 9337, prefs: {
  "extensions.autoDisableScopes": 0, "browser.shell.checkDefaultBrowser": false,
  "datareporting.policy.dataSubmissionEnabled": false, "toolkit.telemetry.reportingpolicy.firstRun": false } });
const call = (m, p) => ff.call(m, p);
await call("session.new", { capabilities: {} });
async function evalIn(ctx, src) {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
}
const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
let page;
async function install(path) {
  const r = await evalIn(top, `async () => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(${JSON.stringify(path)});
    const i = await ${AM}.getInstallForFile(f); if (i.error) return { error: i.error }; const a = await i.install();
    const uuids = JSON.parse(${SVC}.prefs.getStringPref("extensions.webextensions.uuids", "{}"));
    return { version: a.version, signedState: a.signedState, temporary: a.temporarilyInstalled, uuid: uuids[${JSON.stringify(EXT_ID)}] }; }`);
  page ??= (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: page, url: `moz-extension://${r.uuid}/options/options.html`, wait: "complete" });
  await sleep(500);
  return r;
}
const uninstall = async () => { await evalIn(top, `async () => { const a = await ${AM}.getAddonByID(${JSON.stringify(EXT_ID)}); await a.uninstall(); return true; }`); page = undefined; }; // Firefox closes the extension tab
async function msg(cmd, args = {}) {
  for (let i = 1; ; i++) {
    try { return await evalIn(page, `async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`); }
    catch (e) { if (i >= 5) throw e; await sleep(500); }
  }
}
const list = async () => (await msg("listAccounts")).result;
const params = (a) => ({ name: a.name, secret: a.secret, algorithm: a.algorithm, digits: a.digits, period: a.period });
async function codesOk() { // as update-test.mjs codesMatch: RFC 6238 at the extension's own window
  const r = (await msg("getCodes")).result.codes, l = (await list()).accounts, bad = [];
  for (const c of r) {
    const a = l.find((x) => x.id === c.id), src = ACCOUNTS.find((x) => x.name === a?.name);
    const want = src && (await totp(decodeBase32(src.secret), { time: c.validUntil - 1, period: a.period, digits: a.digits, algorithm: a.algorithm })).code;
    if (!src || want !== c.code) bad.push(a?.name ?? c.id);
  }
  return { count: r.length, bad };
}

try {
  // signed 1.1.90, vault with three accounts, one favorite
  const n = await install(NEW);
  await msg("setup", { password: PW, confirm: PW });
  let rev = 1;
  for (const account of ACCOUNTS) rev = (await msg("addAccount", { revision: rev, account })).result.revision;
  const ids = (await list()).accounts.map((a) => a.id);
  rev = (await msg("setFavorite", { id: ids[1], favorite: true, revision: rev })).result.revision;
  const favOrder = (await list()).accounts.map((a) => a.name);
  const withFav = (await msg("exportVault", { kind: "encrypted", password: PW, exportPassword: EXP, confirm: EXP })).result.text;
  const uris = (await msg("exportVault", { kind: "uris", password: PW, confirmed: true })).result;
  const noConfirm = await msg("exportVault", { kind: "uris", password: PW });
  rev = (await msg("setFavorite", { id: ids[1], favorite: false, revision: rev })).result.revision;
  const noFav = (await msg("exportVault", { kind: "encrypted", password: PW, exportPassword: EXP, confirm: EXP })).result.text;
  const lines = uris.text.trim().split(/\r?\n/);
  record("RC1-signed-new", "signed 1.1.90 installs permanently with signature checks on", n.version === "1.1.90" && n.signedState >= 2 && n.temporary === false, n);
  record("1-7-export", "link list export: confirmation required, one otpauth:// URI per account, no CTA metadata (favorite, order, website)",
    noConfirm.ok === false && lines.length === 3 && lines.every((l) => l.startsWith("otpauth://totp/")) && !/favorite|url=|website/i.test(uris.text),
    { file: uris.name, lines: lines.length, withoutConfirmation: noConfirm.error, favoriteFirst: favOrder[0] === ACCOUNTS[1].name });
  // round trip into an empty vault (fresh install of the same signed build)
  await uninstall();
  const n2 = await install(NEW);
  const fresh = (await msg("status")).result;
  await msg("setup", { password: PW, confirm: PW });
  const p = (await msg("importPreview", { text: uris.text })).result;
  const a = await msg("importApply", { revision: p.revision, fileHash: p.fileHash, text: uris.text, masterPassword: PW, names: {} });
  const plain = JSON.parse((await msg("exportVault", { kind: "plain", password: PW, confirmed: true })).result.text).accounts;
  const codes = await codesOk();
  record("1-7-roundtrip", "link list read back into an empty vault: 3 accounts, secrets and parameters identical, codes equal RFC 6238",
    fresh.initialized === false && a.ok && plain.length === 3 &&
      same(plain.map(params).sort((x, y) => x.name.localeCompare(y.name)), ACCOUNTS.map(params).sort((x, y) => x.name.localeCompare(y.name))) && codes.count === 3 && codes.bad.length === 0,
    { emptyBefore: fresh.initialized === false, preview: p.rows?.map((r) => r.status), imported: a.result?.imported ?? a.error, codes, reinstall: n2.version });
  // 4-3: signed 1.1.0
  await uninstall();
  const o = await install(OLD);
  await msg("setup", { password: PW, confirm: PW });
  const refused = await msg("importExport", { text: withFav, password: EXP, masterPassword: PW });
  const afterRefused = (await list()).accounts.length;
  const ok = await msg("importExport", { text: noFav, password: EXP, masterPassword: PW });
  const restored = (await list()).accounts.map((x) => x.name);
  record("4-3", "CTA 1.1.0 (signed) refuses a 1.2 backup with a favorite and writes nothing; the same backup without favorite restores completely",
    o.version === "1.1.0" && o.signedState >= 2 && refused.ok === false && afterRefused === 0 && ok.ok === true && restored.length === 3,
    { oldVersion: o.version, refusedWith: refused.error, accountsAfterRefusal: afterRefused, restored: restored.length });
} catch (e) {
  console.error(e); record("ERR", "aborted", false, { error: String(e?.stack ?? e) });
} finally {
  try { await ff.close(); } catch { /* gone */ }
}
writeFileSync(OUT, JSON.stringify({ startedAt: new Date().toISOString(), firefox: "release, headless", results }, null, 2));
process.exitCode = results.some((r) => r.verdict !== "PASS") ? 1 : 0;
