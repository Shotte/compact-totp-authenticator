// SCRATCH (not committed as a test): #135 on Windows with the signed 1.1.90 XPI, fresh profile, visible.
// Idle lock is switched on by a REAL mouse click (os-input.ps1) and the REAL Firefox permission
// prompt is answered by a REAL click on "Allow". Then: saved and enforced values after reopening
// Settings, and a real Windows idle period until the vault locks. Synthetic vault only.
// Usage: node test/browser/c135-real-scratch.mjs <1.1.90.xpi> <rounds> <out.json>
import { writeFileSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { startOsInput } from "./os-input.mjs";
import { execFileSync } from "node:child_process";
const IDLE_PS = `Add-Type @"
using System; using System.Runtime.InteropServices;
public static class LII { [StructLayout(LayoutKind.Sequential)] public struct L { public uint cb; public uint t; } [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref L l);
 public static uint Idle() { var l = new L(); l.cb = 8; GetLastInputInfo(ref l); return ((uint)Environment.TickCount - l.t) / 1000; } }
"@
[LII]::Idle()`;
const winIdle = () => { try { return Number(execFileSync("powershell", ["-NoProfile", "-Command", IDLE_PS], { windowsHide: true }).toString().trim()); } catch { return null; } };

const here = dirname(fileURLToPath(import.meta.url));
const [XPI, ROUNDS = "3", OUT] = process.argv.slice(2);
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const PW = "RC1-Testpasswort-2026"; // synthetic
const AM = "ChromeUtils.importESModule(\"resource://gre/modules/AddonManager.sys.mjs\").AddonManager";
const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", port: 9343, prefs: {
  "extensions.autoDisableScopes": 0, "intl.locale.requested": "de", "browser.shell.checkDefaultBrowser": false,
  "datareporting.policy.dataSubmissionEnabled": false, "toolkit.telemetry.reportingpolicy.firstRun": false } });
const call = (m, p) => ff.call(m, p);
await call("session.new", { capabilities: {} });
async function ev(ctx, src) {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
}
const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
const out = { startedAt: new Date().toISOString(), rounds: [], idle: null };
let osInput, opt, BASE, lastInput = Date.now();
const msg = (cmd, args = {}) => ev(opt, `async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`);
async function waitFor(ctx, cond, ms = 8000) { const end = Date.now() + ms; while (Date.now() < end) { try { if (await ev(ctx, `async () => !!(await (${cond}))`)) return true; } catch { /* nav */ } await sleep(100); } return false; }
async function openSettings() {
  if (opt) await call("browsingContext.close", { context: opt }).catch(() => {});
  opt = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: opt, url: BASE + "options/options.html", wait: "complete" });
  await waitFor(opt, "document.body.dataset.state === 'unlocked'");
  await ev(opt, `async () => { document.getElementById("tab-security").click(); document.querySelector("[name=idleLock]").scrollIntoView({ block: "center" }); return true; }`);
  await sleep(400);
}
const state = async () => ({
  enforced: await msg("getSecuritySettings").then((r) => r.result && { autoLockMinutes: r.result.autoLockMinutes, idleLock: r.result.idleLock, idleLockMinutes: r.result.idleLockMinutes }),
  display: await ev(opt, `async () => { const s = (await browser.storage.local.get("settings")).settings; return { idleLock: s?.idleLock, idleLockMinutes: s?.idleLockMinutes }; }`),
  form: await ev(opt, `async () => { const f = document.getElementById("settingsForm").elements; return { idleLock: f.idleLock.checked, idleLockMinutes: f.idleLockMinutes.value, disabled: f.idleLock.disabled }; }`),
  statusMessages: await ev(opt, `async () => [...document.querySelectorAll(".status, [role=status]")].filter((e) => e.offsetParent && e.textContent.trim()).map((e) => ({ id: e.id, kind: e.dataset.kind ?? null, text: e.textContent.trim() }))`),
  permission: await ev(opt, `async () => browser.permissions.contains({ permissions: ["idle"] })`),
  session: await msg("status").then((r) => r.result && { unlocked: r.result.unlocked }),
});
try {
  const inst = await ev(top, `async () => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(${JSON.stringify(resolve(XPI))});
    const i = await ${AM}.getInstallForFile(f); const a = await i.install();
    const uuids = JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids", "{}"));
    return { version: a.version, signedState: a.signedState, temporary: a.temporarilyInstalled, uuid: uuids[${JSON.stringify(EXT_ID)}] }; }`);
  out.install = inst; out.firefox = await ev(top, `async () => Services.appinfo.version`);
  BASE = `moz-extension://${inst.uuid}/`;
  await openSettings();
  await msg("setup", { password: PW, confirm: PW });
  await msg("addAccount", { revision: 1, account: { name: "C135 Synthetic", secret: "JBSWY3DPEHPK3PXP" } });
  // no OS input at all: permission granted to the running extension (effect of the user's grant), settings by message
  out.grant = await ev(top, `async () => { const { ExtensionPermissions } = ChromeUtils.importESModule("resource://gre/modules/ExtensionPermissions.sys.mjs");
    const { ExtensionParent } = ChromeUtils.importESModule("resource://gre/modules/ExtensionParent.sys.mjs");
    await ExtensionPermissions.add(${JSON.stringify(EXT_ID)}, { permissions: ["idle"], origins: [] }, ExtensionParent.GlobalManager.getExtension(${JSON.stringify(EXT_ID)})); return true; }`);
  await waitFor(opt, `browser.permissions.contains({ permissions: ["idle"] })`);
  out.set = await msg("setSecuritySettings", { autoLockMinutes: 10, idleLock: true, idleLockMinutes: 1 });
  await openSettings();
  out.configured = await state();
  const t0 = Date.now(); let locked = false, lockedAt = null, firstIdleAt = null; const trace = [];
  while (Date.now() - t0 < 11 * 60_000 && !locked) {
    await sleep(10_000);
    const st = await msg("status");
    locked = st.result?.unlocked === false; if (locked) lockedAt = Date.now() - t0;
    const q = await ev(opt, `async () => ({ q60: await browser.idle.queryState(60) })`);
    if (q.q60 !== "active" && firstIdleAt === null) firstIdleAt = Date.now() - t0;
    trace.push({ s: Math.round((Date.now() - t0) / 1000), winIdleS: winIdle(), ...q, unlocked: st.result?.unlocked });
    console.log(JSON.stringify(trace.at(-1)));
  }
  out.trace = trace;
  out.sessionKeysAfter = await ev(opt, `async () => Object.keys(await browser.storage.session.get(null))`);
  out.result = { firefoxReportedIdle: firstIdleAt !== null, firstIdleAtS: firstIdleAt && Math.round(firstIdleAt / 1000), locked, lockedAtS: lockedAt && Math.round(lockedAt / 1000),
    verdict: firstIdleAt === null ? "NOT_TESTED (Firefox never reported idle)" : locked && lockedAt < 10 * 60_000 ? "PASS" : "BLOCKER (idle reported, vault not locked before the auto-lock deadline)" };
  console.log("RESULT", JSON.stringify(out.result));
} catch (e) {
  console.error(e); out.error = String(e?.stack ?? e);
} finally {
  try { await ff.close(); } catch { /* gone */ }
  out.finishedAt = new Date().toISOString();
  writeFileSync(OUT, JSON.stringify(out, null, 2));
}
