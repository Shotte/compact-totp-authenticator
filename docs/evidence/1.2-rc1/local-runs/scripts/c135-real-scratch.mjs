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
  const ffPid = await ev(top, `async () => Services.appinfo.processID`);
  osInput = await startOsInput(join(here, "os-input.ps1"), ffPid);
  const dpr = await ev(top, `async () => window.devicePixelRatio`);
  const os = (action, sx, sy) => osInput.send([action, Math.round(sx * dpr), Math.round(sy * dpr), 0].join(" "));
  for (let i = 0; i < Number(ROUNDS); i++) {
    const r = { i };
    await openSettings();
    r.before = await state();
    // real click on the idle-lock checkbox (content coordinates + content window screen offset)
    const box = await ev(opt, `async () => { const e = document.querySelector("[name=idleLock]").getBoundingClientRect(); return { x: window.mozInnerScreenX + e.x + e.width / 2, y: window.mozInnerScreenY + e.y + e.height / 2 }; }`);
    r.inputBox = [await os("focus", 0, 0), await os("toolbar", box.x, box.y)];
    // the permission prompt (PopupNotifications doorhanger)
    let prompt = null;
    for (let k = 0; k < 50 && !prompt; k++) {
      await sleep(150);
      prompt = await ev(top, `async () => { const p = document.getElementById("notification-popup"); if (p?.state !== "open") return null;
        const n = p.querySelector("popupnotification:not([hidden])"); const b = n?.querySelector(".popup-notification-primary-button"); if (!b) return null; const r = b.getBoundingClientRect();
        return { id: n.id, text: n.textContent.replace(/\\s+/g, " ").trim().slice(0, 300), button: b.label, x: window.mozInnerScreenX + r.x + r.width / 2, y: window.mozInnerScreenY + r.y + r.height / 2 }; }`);
    }
    r.prompt = prompt && { id: prompt.id, text: prompt.text, button: prompt.button };
    if (prompt) { await sleep(500); r.inputAllow = await os("click", prompt.x, prompt.y); lastInput = Date.now(); }
    r.granted = await waitFor(opt, `browser.permissions.contains({ permissions: ["idle"] })`, 10000);
    await sleep(2500); // the page saves after the grant
    r.afterClick = await state();
    // minutes to 1 (as the number field's change event does)
    await ev(opt, `async () => { const f = document.getElementById("settingsForm").elements.idleLockMinutes; f.value = "1"; f.dispatchEvent(new Event("change", { bubbles: true })); return true; }`);
    await sleep(2500);
    r.afterMinutes = await state();
    await openSettings(); // reopen Settings
    r.reopened = await state();
    const e = r.reopened.enforced;
    const inputOk = r.inputBox.every((x) => x === "OK");
    r.verdict = !inputOk ? "HARNESS-ERROR (real click not delivered)" : r.granted && e?.idleLock === true && e?.idleLockMinutes === 1 && r.reopened.form.idleLock === true && r.reopened.form.idleLockMinutes === "1" && r.reopened.display.idleLock === true ? "PASS" : "FAIL";
    console.log(i, r.verdict, JSON.stringify({ prompt: r.prompt?.button, input: [...r.inputBox, r.inputAllow], afterClick: r.afterClick.enforced, reopened: e, status: r.afterClick.statusMessages }));
    out.rounds.push(r);
    if (r.verdict !== "PASS") break;
    if (i < Number(ROUNDS) - 1) { // reset for the next round: idle lock off and permission removed
      await msg("setSecuritySettings", { autoLockMinutes: 15, idleLock: false, idleLockMinutes: 5 });
      await ev(opt, `async () => browser.permissions.remove({ permissions: ["idle"] })`);
    }
  }
  osInput.close(); osInput = null;
  // real Windows idle: no input from here; idle lock 1 min, auto-lock 15 min (does not interfere)
  if (out.rounds.at(-1)?.verdict === "PASS") {
    const t0 = Date.now(), before = await state();
    let locked = false, lockedAt = null; const trace = [];
    while (Date.now() - t0 < 8 * 60_000 && !locked) {
      await sleep(10_000);
      const st = await msg("status");
      locked = st.result?.unlocked === false; if (locked) lockedAt = Date.now() - t0;
      const q = await ev(opt, `async () => ({ q60: await browser.idle.queryState(60), q300: await browser.idle.queryState(300) })`);
      trace.push({ s: Math.round((Date.now() - t0) / 1000), winIdleS: winIdle(), ...q, unlocked: st.result?.unlocked });
      console.log(JSON.stringify(trace.at(-1)));
    }
    out.idleTrace = trace;
    const sessionKeys = await ev(opt, `async () => Object.keys(await browser.storage.session.get(null))`);
    out.idle = { before: before.enforced, sessionBefore: before.session, locked, lockedAfterMs: lockedAt, sessionKeysAfter: sessionKeys,
      secondsSinceLastRealInput: Math.round((t0 + (lockedAt ?? 0) - lastInput) / 1000), verdict: locked ? "PASS" : "FAIL" };
    console.log("idle", JSON.stringify(out.idle));
  }
} catch (e) {
  console.error(e); out.error = String(e?.stack ?? e);
} finally {
  osInput?.close();
  try { await ff.close(); } catch { /* gone */ }
  out.finishedAt = new Date().toISOString();
  writeFileSync(OUT, JSON.stringify(out, null, 2));
}
