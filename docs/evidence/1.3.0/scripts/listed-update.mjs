// Post-publication check of a listed AMO release (manual tool, not part of CI). Firefox release,
// headless with MOZ_HEADLESS=1, throwaway profiles, synthetic data only.
// Phase A, installed check: the local AMO-signed XPI installed permanently from the file;
//   signedState >= 2; a synthetic vault; codes equal RFC 6238; lock and unlock.
// Phase B, real listed update: the previous listed version installed from its AMO download URL,
//   a synthetic vault with non-default order and lock settings (idle permission granted), then
//   AddonManager.findUpdates against AMO's own update service (listed packages have no
//   update_url). The update must install the new version with the published hash and keep the
//   vault, order and settings.
// Phase C, browser restart: the same profile closed and started again after the update.
// Copy of the 1.2.2 script (../../1.2.2/scripts/), plus the popup settings of 1.2.2 and check B-6 (no new permission).
// The WebDriver BiDi remote agent points the add-on update URLs at a dummy server (also on the
// default branch); phase B sets Firefox's own values and refuses to continue otherwise.
// Usage (1.2.0 example):
//   MOZ_HEADLESS=1 node docs/evidence/1.3.0/scripts/listed-update.mjs --local-xpi dist/signing/1.2.0/signed/compact_totp_authenticator-1.2.0.xpi \
//     --old-url https://addons.mozilla.org/firefox/downloads/file/5377971/compact_totp_authenticator-1.1.0.xpi \
//     --old-version 1.1.0 --old-sha256 b74ab3a4… --new-version 1.2.0 --new-sha256 c9269ea6… --out listed-update.json
// Evidence of the 1.2.0 run: docs/evidence/1.2.0/RELEASE-1.2.0.md.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { isDeepStrictEqual as same } from "node:util";
import { launchFirefox, sleep } from "../../../../test/browser/bidi.mjs";
import { syntheticSecret } from "../../../../test/helpers/fixtures.mjs";
import { totp } from "../../../../src/lib/totp.js";
import { decodeBase32 } from "../../../../src/lib/base32.js";
import { DEFAULT_SETTINGS, validateSettings } from "../../../../src/lib/settings.js";

const argv = process.argv.slice(2);
const arg = (name) => { const i = argv.indexOf(name); if (i < 0 || !argv[i + 1]) throw new Error(`missing ${name}`); return argv[i + 1]; };
const LOCAL_XPI = resolve(arg("--local-xpi")); // absolute, native separators (nsIFile)
const OUT = resolve(arg("--out"));
const OLD_URL = arg("--old-url"), OLD_VERSION = arg("--old-version"), NEW_VERSION = arg("--new-version");
const OLD_HASH = arg("--old-sha256").toLowerCase(), NEW_HASH = arg("--new-sha256").toLowerCase();
const AMO_FILES = /^https:\/\/addons\.mozilla\.org\//;
if (!AMO_FILES.test(OLD_URL)) throw new Error("--old-url must be an addons.mozilla.org download URL");
const FIREFOX = process.env.FIREFOX_BIN ?? "C:/Program Files/Mozilla Firefox/firefox.exe";
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const PW = "listed update passphrase 2026 ✓"; // synthetic
const ACCOUNTS = ["Listed One", "Listed Two", "Listed Three"].map((name, i) => ({ name, secret: syntheticSecret(400 + i), algorithm: "SHA-1", digits: 6, period: 30, url: "" }));
const SETTINGS = { ...DEFAULT_SETTINGS, columns: 2, listMaxHeight: 300, autoLockMinutes: 30, idleLock: true, idleLockMinutes: 3, theme: "dark", fontSize: 18,
  rowHeight: 30, customColors: true, fg: "#f0f0f0", bg: "#102030", language: "de", scanMethod: "image", backupReminder: false };
const settingsKept = (stored) => Object.entries(SETTINGS).every(([k, v]) => same(stored?.[k], v) && same(validateSettings(stored)[k], v));
const SVC = "(typeof Services !== \"undefined\" ? Services : ChromeUtils.importESModule(\"resource://gre/modules/Services.sys.mjs\").Services)";
const AM = "ChromeUtils.importESModule(\"resource://gre/modules/AddonManager.sys.mjs\").AddonManager";
const EP = "ChromeUtils.importESModule(\"resource://gre/modules/ExtensionPermissions.sys.mjs\").ExtensionPermissions";
const PREFS = { "extensions.update.enabled": true, "extensions.autoDisableScopes": 0, "intl.locale.requested": "de",
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false,
  "toolkit.telemetry.reportingpolicy.firstRun": false, "browser.startup.homepage_override.mstone": "ignore" };

const results = { startedAt: new Date().toISOString(), checks: [] };
const record = (id, name, pass, details) => { results.checks.push({ id, name, verdict: pass ? "PASS" : "FAIL", details }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${name}`); };
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

async function session(port, profile) {
  const ff = await launchFirefox({ firefox: FIREFOX, prefs: PREFS, port, profile });
  const call = (m, p) => ff.call(m, p);
  const s = await call("session.new", { capabilities: {} });
  results.browser ??= s.capabilities.browserVersion;
  const evalIn = async (ctx, src) => {
    const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
    if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
    return JSON.parse(r.result.value);
  };
  const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
  const info = () => evalIn(top, `async () => { const a = await ${AM}.getAddonByID(${JSON.stringify(EXT_ID)}); if (!a) return null;
    const uuids = JSON.parse(${SVC}.prefs.getStringPref("extensions.webextensions.uuids", "{}"));
    const f = ${SVC}.dirsvc.get("ProfD", Ci.nsIFile); f.append("extensions"); f.append(${JSON.stringify(EXT_ID + ".xpi")});
    return { id: a.id, version: a.version, isActive: a.isActive, temporary: a.temporarilyInstalled, signedState: a.signedState, uuid: uuids[${JSON.stringify(EXT_ID)}] ?? null, file: f.path }; }`);
  let page;
  const open = async (uuid) => { page = (await call("browsingContext.create", { type: "tab" })).context;
    await call("browsingContext.navigate", { context: page, url: `moz-extension://${uuid}/options/options.html`, wait: "complete" }); await sleep(500); };
  const msg = async (cmd, a = {}) => { for (let i = 1; ; i++) { try { return await evalIn(page, `async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`); }
    catch (e) { if (i >= 5) throw e; await sleep(500); } } };
  const codesOk = async () => {
    const r = await msg("getCodes"); if (!r.ok) return { ok: false, error: r.error };
    const byId = new Map((await msg("listAccounts")).result.accounts.map((a) => [a.id, a]));
    const bad = [];
    for (const c of r.result.codes) { const a = byId.get(c.id), src = ACCOUNTS.find((x) => x.name === a.name);
      if ((await totp(decodeBase32(src.secret), { time: c.validUntil - 1, period: 30, digits: 6, algorithm: "SHA-1" })).code !== c.code) bad.push(a.name); }
    return { ok: bad.length === 0 && r.result.codes.length === ACCOUNTS.length, count: r.result.codes.length, mismatches: bad };
  };
  const vault = async () => { if (!(await msg("setup", { password: PW, confirm: PW })).ok) throw new Error("setup");
    let revision = 1; for (const account of ACCOUNTS) revision = (await msg("addAccount", { revision, account })).result.revision; return revision; };
  return { ff, call, evalIn, top, info, open, msg, codesOk, vault, page: () => page };
}

let ff;
try {
  // Phase A: installed check of the local signed XPI.
  {
    const s = await session(9371); ff = s.ff;
    const inst = await s.evalIn(s.top, `async () => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(${JSON.stringify(LOCAL_XPI)});
      const i = await ${AM}.getInstallForFile(f); if (i.error) return { error: i.error }; const a = await i.install(); return { version: a.version }; }`);
    const a = await s.info();
    record("A-1", `local signed ${NEW_VERSION} installed permanently from the file, active, signedState >= 2`,
      a?.version === NEW_VERSION && a.isActive && a.temporary === false && a.signedState >= 2, { install: inst, addon: a });
    await s.open(a.uuid);
    await s.vault();
    const codes = await s.codesOk();
    const lock = await s.msg("lock"), locked = await s.msg("getCodes"), wrong = await s.msg("unlock", { password: PW + "x" }), unlock = await s.msg("unlock", { password: PW });
    record("A-2", "synthetic vault: codes equal RFC 6238; locked refuses codes; wrong password refused; master password unlocks",
      codes.ok && lock.ok && !locked.ok && !wrong.ok && unlock.ok && (await s.codesOk()).ok, { codes, lock: lock.ok, lockedCodes: locked.ok, wrong: wrong.ok, unlock: unlock.ok });
    await ff.close(); ff = undefined;
  }
  // Phase B: listed 1.1.0 from AMO, update through AMO's update service.
  {
    const s = await session(9372); ff = s.ff;
    // The remote agent points the add-on update URLs at a dummy server; set Firefox 162's own
    // defaults (read from browser/omni.ja, defaults/preferences/firefox.js) as user values.
    const AMO_Q = "/update/VersionCheck.php?reqVersion=%REQ_VERSION%&id=%ITEM_ID%&version=%ITEM_VERSION%&maxAppVersion=%ITEM_MAXAPPVERSION%&status=%ITEM_STATUS%&appID=%APP_ID%&appVersion=%APP_VERSION%&appOS=%APP_OS%&appABI=%APP_ABI%&locale=%APP_LOCALE%&currentAppVersion=%CURRENT_APP_VERSION%&updateType=%UPDATE_TYPE%&compatMode=%COMPATIBILITY_MODE%";
    await s.evalIn(s.top, `async () => { const P = ${SVC}.prefs;
      P.setCharPref("extensions.update.url", ${JSON.stringify("https://versioncheck.addons.mozilla.org" + AMO_Q)});
      P.setCharPref("extensions.update.background.url", ${JSON.stringify("https://versioncheck-bg.addons.mozilla.org" + AMO_Q)});
      return true; }`);
    results.updateService = await s.evalIn(s.top, `async () => ${SVC}.prefs.getCharPref("extensions.update.url")`);
    if (!results.updateService.startsWith("https://versioncheck.addons.mozilla.org/")) throw new Error("update URL is not AMO: " + results.updateService);
    console.log("update service: " + results.updateService);
    const inst = await s.evalIn(s.top, `async () => { const i = await ${AM}.getInstallForURL(${JSON.stringify(OLD_URL)}, { telemetryInfo: { source: "test" } });
      try { const a = await i.install(); return { version: a.version }; } catch (e) { return { error: String(e?.message ?? e), state: i.state, err: i.error }; } }`);
    const before = await s.info();
    const oldHash = before && sha(before.file);
    record("B-1", `listed ${OLD_VERSION} installed from its AMO download URL, permanent, signedState >= 2, file hash = AMO ${OLD_VERSION}`,
      before?.version === OLD_VERSION && before.isActive && before.temporary === false && before.signedState >= 2 && oldHash === OLD_HASH, { install: inst, addon: before, sha256: oldHash });
    await s.open(before.uuid);
    console.log("step: vault"); let revision = await s.vault();
    console.log("step: move"); const ids = (await s.msg("listAccounts")).result.accounts.map((a) => a.id);
    revision = (await s.msg("moveAccount", { id: ids.at(-1), toIndex: 0, revision })).result.revision; // non-default order
    console.log("step: idle-permission"); await s.evalIn(s.top, `async () => { const p = ${EP}; await p.add(${JSON.stringify(EXT_ID)}, { permissions: ["idle"], origins: [] }); return true; }`);
    console.log("step: settings"); await s.evalIn(s.page(), `async () => browser.storage.local.set({ settings: ${JSON.stringify(SETTINGS)} })`);
    const listBefore = (await s.msg("listAccounts")).result;
    const storeBefore = await s.evalIn(s.page(), "async () => browser.storage.local.get()");
    const idleStore = () => s.evalIn(s.top, `async () => (await ${EP}.get(${JSON.stringify(EXT_ID)})).permissions.includes("idle")`);
    const idleBefore = await idleStore();
    const granted = () => s.evalIn(s.page(), "async () => browser.permissions.getAll()");
    const grantedBefore = await granted();
    const idlePageBefore = await s.evalIn(s.page(), "async () => browser.permissions.contains({ permissions: ['idle'] })");
    console.log("step: findUpdates"); const upd = await s.evalIn(s.top, `async () => { const AM = ${AM}; const a = await AM.getAddonByID(${JSON.stringify(EXT_ID)});
      const url = ${SVC}.prefs.getCharPref("extensions.update.url", "");
      const install = await new Promise((res) => a.findUpdates({ onUpdateAvailable: (_a, i) => res(i), onNoUpdateAvailable: () => res(null) }, AM.UPDATE_WHEN_USER_REQUESTED));
      if (!install) return { found: false, updateService: url };
      globalThis.__ctaInstall = install; globalThis.__ctaPrompts = null;
      // Firefox calls the handler for every install and asks the user only if this comparison is not empty (AddonManager.sys.mjs).
      const { ExtensionData } = ChromeUtils.importESModule("resource://gre/modules/Extension.sys.mjs");
      const n = (d) => d.origins.length + d.permissions.length + d.data_collection.length;
      install.promptHandler = async ({ existingAddon, addon }) => {
        const o = existingAddon.userPermissions, w = addon.userPermissions;
        const control = n(ExtensionData.comparePermissions(o, { ...w, permissions: [...w.permissions, "tabs"] })) > 0;
        globalThis.__ctaPrompts = control ? n(ExtensionData.comparePermissions(o, w)) : "control failed"; };
      return { found: true, version: install.version, sourceURI: install.sourceURI?.spec, hash: install.hash, updateService: url }; }`);
    console.log("step: found " + JSON.stringify(upd));
    // Start the install without awaiting it in the evaluation; progress is polled below.
    if (upd.found) await s.evalIn(s.top, "async () => { globalThis.__ctaInstall.install().catch(() => {}); return true; }");
    console.log("step: wait-after"); let after; for (let i = 0; i < 60; i++) { after = await s.info(); if (after?.version === NEW_VERSION && after.isActive) break; await sleep(250); }
    const newHash = after?.version === NEW_VERSION ? sha(after.file) : null;
    record("B-2", `AMO update service offers ${NEW_VERSION}; installed from addons.mozilla.org; signedState >= 2; installed file hash = published ${NEW_VERSION} hash`,
      upd.found === true && after?.version === NEW_VERSION && after.isActive && after.signedState >= 2 && AMO_FILES.test(upd.sourceURI ?? "") && newHash === NEW_HASH,
      { update: upd, addon: after, sha256: newHash });
    record("B-3", "extension ID and moz-extension UUID unchanged; still a permanent install", after?.id === before.id && after.uuid === before.uuid && after.temporary === false, { before, after });
    await s.open(after.uuid);
    await sleep(800);
    const storeAfter = await s.evalIn(s.page(), "async () => browser.storage.local.get()");
    const idleAfter = await s.evalIn(s.page(), "async () => browser.permissions.contains({ permissions: ['idle'] })");
    const idleStoreAfter = await idleStore();
    const vaultSame = same(storeAfter.vault, storeBefore.vault);
    const allSettingsKept = settingsKept(storeAfter.settings);
    record("B-4", "vault unchanged; all settings kept, lock and appearance (non-default values); idle permission still granted",
      vaultSame && allSettingsKept && idleBefore === true && idleStoreAfter === true && idleAfter === true,
      { settings: storeAfter.settings, vaultSame, allSettingsKept, idleBefore, idlePageBefore, idleStoreAfter, idleAfter, newKeys: Object.keys(storeAfter).filter((k) => !(k in storeBefore)) });
    const grantedAfter = await granted(), prompts = await s.evalIn(s.top, "async () => globalThis.__ctaPrompts");
    const flat = (p) => Object.fromEntries(["permissions", "origins", "data_collection"].map((k) => [k, (p[k] ?? []).filter((x) => x !== "idle").sort()])); // idle: B-4 (the running 1.2.2 does not know it yet)
    record("B-6", "the update asks for no permission; granted permissions, hosts and data types are the same as before",
      prompts === 0 && same(flat(grantedAfter), flat(grantedBefore)), { prompts, before: flat(grantedBefore), after: flat(grantedAfter) });
    const wrong = await s.msg("unlock", { password: PW + "x" }), unlock = await s.msg("unlock", { password: PW });
    const listAfter = (await s.msg("listAccounts")).result;
    const codes = await s.codesOk();
    record("B-5", "after the update: wrong password refused, same master password unlocks; accounts and order unchanged; codes equal RFC 6238",
      !wrong.ok && unlock.ok && same(listAfter.accounts.map((a) => [a.id, a.name]), listBefore.accounts.map((a) => [a.id, a.name])) && codes.ok,
      { order: listAfter.accounts.map((a) => a.name), codes });
    // Phase C: close Firefox and start it again with the same profile.
    const profile = ff.profile;
    await ff.close({ keepProfile: true }); ff = undefined;
    const c = await session(9373, profile); ff = c.ff;
    let addon; for (let i = 0; i < 40; i++) { addon = await c.info(); if (addon?.isActive) break; await sleep(250); }
    await c.open(addon.uuid);
    const status = (await c.msg("status")).result, lockedCodes = await c.msg("getCodes");
    const store = await c.evalIn(c.page(), "async () => browser.storage.local.get()");
    const wrong2 = await c.msg("unlock", { password: PW + "x" }), unlock2 = await c.msg("unlock", { password: PW });
    const list2 = (await c.msg("listAccounts")).result, codes2 = await c.codesOk();
    record("C-1", `browser restart: ${NEW_VERSION} still installed, active, permanent, signedState >= 2, same file and UUID; starts locked`,
      addon.version === NEW_VERSION && addon.isActive && addon.temporary === false && addon.signedState >= 2 && addon.uuid === before.uuid &&
        sha(addon.file) === NEW_HASH && status?.initialized === true && status.unlocked === false && lockedCodes.ok === false && lockedCodes.error === "locked",
      { addon, status, lockedCodes: lockedCodes.error });
    record("C-2", "after the restart: vault and all settings unchanged; wrong password refused, master password unlocks; accounts and order unchanged; codes equal RFC 6238",
      same(store.vault, storeBefore.vault) && settingsKept(store.settings) && !wrong2.ok && unlock2.ok &&
        same(list2.accounts.map((a) => [a.id, a.name]), listBefore.accounts.map((a) => [a.id, a.name])) && codes2.ok,
      { settings: store.settings, order: list2.accounts.map((a) => a.name), codes: codes2 });
  }
} catch (e) {
  console.error(e); record("ERR", "aborted", false, { error: String(e?.stack ?? e) });
} finally {
  try { await ff?.close(); } catch { /* gone */ }
  results.finishedAt = new Date().toISOString();
  writeFileSync(OUT, JSON.stringify(results, null, 2));
}
