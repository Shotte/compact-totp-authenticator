// Installed store update of CTA in Chrome, in a kept throwaway profile with synthetic data (headless).
// Before the store switches: add the old version from the store to that profile by hand (the browser asks
// for confirmation in a visible window), close it, then --mode seed. Once the store serves the new version:
// --mode update. The browser fetches the update itself ("Update" on chrome://extensions).
// node store-update.mjs --mode seed|update --profile <dir> --browser <exe> --id <extension id>
//   --old-version 1.2.2 --new-version 1.3.0 --package <unpacked release package> --out <json>
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { isDeepStrictEqual as same } from "node:util";
import { waitForExit, waitForLockRelease, sleep } from "../../../../test/chromium/cdp.mjs";
import { syntheticSecret } from "../../../../test/helpers/fixtures.mjs";
import { totp } from "../../../../src/lib/totp.js";
import { decodeBase32 } from "../../../../src/lib/base32.js";
import { DEFAULT_SETTINGS, validateSettings } from "../../../../src/lib/settings.js";

const arg = (n) => { const i = process.argv.indexOf(n); if (i < 0) throw new Error(`missing ${n}`); return process.argv[i + 1]; };
const BROWSER = arg("--browser"), ID = arg("--id"), OUT = resolve(arg("--out"));
const OLD = arg("--old-version"), NEW = arg("--new-version"), PACKAGE = resolve(arg("--package"));
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const PW = "store update passphrase 2026 ✓"; // synthetic
const ACCOUNTS = ["Store One", "Store Two", "Store Three"].map((name, i) => ({ name, secret: syntheticSecret(500 + i), algorithm: "SHA-1", digits: 6, period: 30, url: "" }));
const SETTINGS = { ...DEFAULT_SETTINGS, columns: 2, autoLockMinutes: 30, theme: "dark", fontSize: 18, rowHeight: 30,
  customColors: true, fg: "#f0f0f0", bg: "#102030", language: "de", scanMethod: "image", backupReminder: false };
const settingsKept = (stored) => Object.entries(SETTINGS).every(([k, v]) => same(stored?.[k], v) && same(validateSettings(stored)[k], v));
const results = { startedAt: new Date().toISOString(), headless: true, checks: [] };
const record = (id, name, pass, details) => { results.checks.push({ id, name, verdict: pass ? "PASS" : "FAIL", details }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${name}${pass ? "" : `\n      ${JSON.stringify(details).slice(0, 900)}`}`); };
const profile = resolve(arg("--profile")), MODE = arg("--mode"), STATE = `${profile}-before.json`;
const PORT = 9367;
let proc;

async function start() {
  proc = spawn(BROWSER, [`--user-data-dir=${profile}`, "--disable-sync", "--no-first-run", "--no-default-browser-check", "--headless=new",
    `--remote-debugging-port=${PORT}`, "about:blank"], { stdio: "ignore" });
  let ws;
  for (let i = 0; i < 40 && !ws; i++) {
    try { ws = new WebSocket((await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json()).webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); }
    catch { ws = undefined; await sleep(500); }
  }
  if (!ws) throw new Error("DevTools port not reachable");
  const pending = new Map(); let next = 0;
  ws.onmessage = ({ data }) => { const m = JSON.parse(data), p = pending.get(m.id); if (p) { pending.delete(m.id); m.error ? p.j(new Error(`${p.method}: ${m.error.message}`)) : p.r(m.result); } };
  const cdp = (method, params = {}, sessionId) => new Promise((r, j) => { const id = ++next; pending.set(id, { r, j, method });
    setTimeout(() => { if (pending.delete(id)) j(new Error(`${method}: no answer within 30 s`)); }, 30_000).unref(); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  results.browser ??= (await cdp("Browser.getVersion")).product;
  const tab = async (url) => {
    const { targetId } = await cdp("Target.createTarget", { url }), { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true });
    const ev = async (expression) => { const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
    for (let i = 0; i < 50 && await ev("document.readyState").catch(() => "") !== "complete"; i++) await sleep(100);
    await sleep(500);
    return { ev, sessionId };
  };
  const ext = await tab("chrome://extensions/");
  const info = () => ext.ev(`chrome.developerPrivate.getExtensionsInfo({ includeDisabled: true, includeTerminated: true }).then((l) => { const e = l.find((x) => x.id === ${JSON.stringify(ID)});
    return e ? { id: e.id, version: e.version, state: e.state, location: e.location, disableReasons: e.disableReasons, permissions: e.permissions, updateUrl: e.updateUrl } : null; })`);
  const until = async (want, ms) => { let i; for (const end = Date.now() + ms; Date.now() < end; await sleep(500)) { i = await info(); if (want(i)) break; } return i; };
  const app = async () => { const t = await tab(`chrome-extension://${ID}/options/options.html`);
    const msg = (cmd, a = {}) => t.ev(`chrome.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`), store = () => t.ev("chrome.storage.local.get(null)");
    const codes = async () => { const r = await msg("getCodes"); if (!r.ok) return { ok: false, error: r.error };
      const names = new Map((await msg("listAccounts")).result.accounts.map((a) => [a.id, a.name])), bad = [];
      for (const c of r.result.codes) { const src = ACCOUNTS.find((x) => x.name === names.get(c.id));
        if ((await totp(decodeBase32(src.secret), { time: c.validUntil - 1, period: 30, digits: 6, algorithm: "SHA-1" })).code !== c.code) bad.push(src.name); }
      return { ok: !bad.length && r.result.codes.length === ACCOUNTS.length, count: r.result.codes.length, mismatches: bad }; };
    return { ...t, msg, store, codes, names: async () => (await msg("listAccounts")).result.accounts.map((a) => [a.id, a.name]) }; };
  const stop = async () => { await cdp("Browser.close").catch(() => proc.kill()); if (!await waitForExit(proc, 20_000)) proc.kill(); await waitForLockRelease(profile, 5_000); };
  return { ext, until, app, stop };
}

function installedFiles(version) { // the version folder in the profile against the release package
  const base = join(profile, "Default", "Extensions", ID), dir = join(base, readdirSync(base).find((d) => d.startsWith(`${version}_`)));
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
  const files = walk(PACKAGE).map((f) => relative(PACKAGE, f));
  return { files: files.length, differ: files.filter((f) => { try { return sha(join(dir, f)) !== sha(join(PACKAGE, f)); } catch { return true; } }) };
}

try {
  let b = await start();
  await b.ext.ev("chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true })");
  let a, old, before, namesBefore;
  if (MODE === "seed") {
    old = await b.until((i) => i, 15_000);
    record("U-1", `${OLD} installed from the store, enabled`, old?.version === OLD && old.state === "ENABLED" && old.location === "FROM_STORE", { old });
    if (old?.version !== OLD) throw new Error("old version not installed");
    a = await b.app();
    if (!(await a.msg("setup", { password: PW, confirm: PW })).ok) throw new Error("setup");
    let revision = 1; for (const account of ACCOUNTS) revision = (await a.msg("addAccount", { revision, account })).result.revision;
    await a.ev(`chrome.storage.local.set({ settings: ${JSON.stringify(SETTINGS)} })`);
    before = await a.store(); namesBefore = await a.names(); const codesBefore = await a.codes();
    record("U-2", "synthetic vault and non-default settings; codes equal RFC 6238", codesBefore.ok && settingsKept(before.settings), { codesBefore, settings: before.settings });

    writeFileSync(STATE, JSON.stringify({ old, before, namesBefore }));
    await b.stop();
  } else {
    ({ old, before, namesBefore } = JSON.parse(readFileSync(STATE, "utf8")));
    const t = Date.now(); let now = await b.until((i) => i, 15_000);
    results.versionAtStart = now?.version;
    for (let i = 0; i < 4 && now?.version !== NEW; i++) { await b.ext.ev("chrome.developerPrivate.autoUpdate()").catch(() => {}); now = await b.until((x) => x?.version === NEW, 12_000); }
    record("U-3", `the browser fetched ${NEW} from the store; same ID; enabled, no pending question`, now?.version === NEW && now.state === "ENABLED" && now.id === ID, { seconds: Math.round((Date.now() - t) / 1000), now });
    if (now?.version !== NEW) throw new Error("no update");
    record("U-4", "permissions unchanged by the update", same(old.permissions, now.permissions), { old: old.permissions, now: now.permissions });
    const files = installedFiles(NEW);
    record("U-5", "installed files equal the release package except manifest.json, _locales and icons, which the browser rewrites on installation", files.files > 0 && files.differ.every((f) => /^(manifest\.json|_locales[\\/].*|icons[\\/].*\.png)$/.test(f)), files);

    const after = async (id, when) => {
      a = await b.app();
      const status = (await a.msg("getStatus")).result, locked = await a.msg("getCodes"), store = await a.store();
      const wrong = await a.msg("unlock", { password: `${PW}x` }), unlock = await a.msg("unlock", { password: PW });
      const names = await a.names(), codes = await a.codes();
      record(id, `${when}: starts locked; vault and settings unchanged; wrong password refused, right one unlocks; accounts and order unchanged; codes equal RFC 6238`,
        !locked.ok && same(store.vault, before.vault) && settingsKept(store.settings) && !wrong.ok && unlock.ok && same(names, namesBefore) && codes.ok,
        { status, locked: locked.error, vaultSame: same(store.vault, before.vault), settings: settingsKept(store.settings), wrong: wrong.error, unlock: unlock.ok, names, codes });
    };
    await after("U-6", "after the update");
    await b.stop(); b = await start();
    const again = await b.until((i) => i, 15_000);
    record("U-7", `after a browser restart ${NEW} is still installed and enabled`, again?.version === NEW && again.state === "ENABLED", again);
    await after("U-8", "after the restart");
    await b.stop();
  }
} catch (e) { results.error = String(e.stack ?? e); console.log("ERROR", results.error); process.exitCode = 1; proc?.kill(); await sleep(2000); }
results.finishedAt = new Date().toISOString();
writeFileSync(OUT, `${JSON.stringify(results, null, 1)}\n`);
if (results.checks.some((c) => c.verdict !== "PASS")) process.exitCode = 1;
process.exit();
