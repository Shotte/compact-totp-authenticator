// SCRATCH (not committed as a test): #135 local repeat in the owner's existing test profile with the
// signed 1.1.90. Passive only: no OS input, no settings or permission changes. Relaunches the profile
// with the BiDi endpoint after the owner closed it, waits for the owner to unlock, verifies permission
// and effective settings, then records Windows idle time, Firefox idle state, idle events delivered to
// the extension, and the vault state. Never removes the profile; leaves Firefox running at the end.
// Usage: node test/browser/c135-local-scratch.mjs <profileDir> <out.json>
import { writeFileSync, unlinkSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { launchFirefox, sleep } from "./bidi.mjs";

const IDLE_PS = `Add-Type @"
using System; using System.Runtime.InteropServices;
public static class LII { [StructLayout(LayoutKind.Sequential)] public struct L { public uint cb; public uint t; } [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref L l);
 public static uint Idle() { var l = new L(); l.cb = 8; GetLastInputInfo(ref l); return ((uint)Environment.TickCount - l.t) / 1000; } }
"@
[LII]::Idle()`;
const winIdle = () => { try { return Number(execFileSync("powershell", ["-NoProfile", "-Command", IDLE_PS], { windowsHide: true }).toString().trim()); } catch { return null; } };

const [PROFILE, OUT] = process.argv.slice(2);
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const out = { startedAt: new Date().toISOString(), profile: PROFILE, phase: "wait-close" };
const save = () => writeFileSync(OUT, JSON.stringify(out, null, 2));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// 1. The owner closes the profile's Firefox; the lock file becomes deletable.
const lock = join(PROFILE, "parent.lock");
for (let i = 0; existsSync(lock); i++) {
  try { unlinkSync(lock); } catch { if (i % 30 === 0) log("waiting: Firefox with this profile still open"); await sleep(1000); }
  if (i > 4 * 3600) throw new Error("profile still in use after 4 h");
}
const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", port: 9345, profile: PROFILE, prefs: {} });
await sleep(3000);
try { unlinkSync(join(PROFILE, "user.js")); } catch { /* none */ } // the launcher writes an empty one
const call = (m, p) => ff.call(m, p);
await call("session.new", { capabilities: {} });
async function ev(ctx, src) {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
}
const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
const uuid = await ev(top, `async () => JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids", "{}"))[${JSON.stringify(EXT_ID)}]`);
out.firefox = await ev(top, `async () => Services.appinfo.version`);
out.addon = await ev(top, `async () => { const a = await ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs").AddonManager.getAddonByID(${JSON.stringify(EXT_ID)}); return { version: a.version, signedState: a.signedState, active: a.isActive }; }`);
const obs = (await call("browsingContext.create", { type: "tab", background: true })).context;
await call("browsingContext.navigate", { context: obs, url: `moz-extension://${uuid}/options/options.html`, wait: "complete" });
const board = (await call("browsingContext.create", { type: "tab" })).context;
const show = (text, color = "#333") => call("browsingContext.navigate", { context: board, url: "data:text/html;charset=utf-8," + encodeURIComponent(
  `<title>CTA #135 Logging</title><body style="font:28px system-ui;padding:40px;color:${color}"><h1>CTA #135 Leerlauf-Logging</h1><p>${text}</p></body>`), wait: "complete" }).catch(() => {});
const msg = (cmd) => ev(obs, `async () => browser.runtime.sendMessage({ cmd: ${JSON.stringify(cmd)} })`);
// Idle events delivered to the extension (same detection interval as the background page).
const ensureListener = () => ev(obs, `async () => { if (!browser.idle) return "no browser.idle"; if (window.__c135) return "kept";
  window.__c135 = []; browser.idle.onStateChanged.addListener((s) => window.__c135.push({ state: s, at: Date.now() })); return "added"; }`);
const snapshot = async () => ({
  permission: await ev(obs, `async () => browser.permissions.contains({ permissions: ["idle"] })`),
  enforced: await msg("getSecuritySettings").then((r) => r.result && { autoLockMinutes: r.result.autoLockMinutes, idleLock: r.result.idleLock, idleLockMinutes: r.result.idleLockMinutes }),
  unlocked: await msg("status").then((r) => r.result?.unlocked),
});
out.addonInfo = out.addon; out.phase = "wait-unlock"; save();

// 2. The owner unlocks and (if needed) sets the values in the UI; we only read.
await show("Firefox läuft mit Logging. Bitte den Testtresor entsperren (Popup). Leerlauf-Sperre 1 Minute, automatische Sperre 10 Minuten.");
let pre;
for (let i = 0; ; i++) {
  pre = await snapshot().catch((e) => ({ error: String(e) }));
  const ok = pre.unlocked === true && pre.permission === true && pre.enforced?.idleLock === true && pre.enforced.idleLockMinutes === 1 && pre.enforced.autoLockMinutes === 10;
  if (ok) break;
  if (i % 15 === 0) { log("pre-check not met:", JSON.stringify(pre)); await show(`Noch nicht bereit: ${pre.unlocked ? "" : "Tresor entsperren. "}${pre.permission ? "" : "Berechtigung „idle“ fehlt. "}${pre.enforced && !(pre.enforced.idleLock && pre.enforced.idleLockMinutes === 1 && pre.enforced.autoLockMinutes === 10) ? `Einstellungen: Leerlauf ${pre.enforced.idleLock ? "an" : "aus"}/${pre.enforced.idleLockMinutes} min, Auto-Sperre ${pre.enforced.autoLockMinutes} min. ` : ""}`, "#a60"); }
  await sleep(2000);
}
out.precheck = pre; out.listener = await ensureListener(); out.phase = "measure"; save();
await sleep(3000); // let the owner's last click settle
await show("BEREIT. Jetzt 2 Minuten weder Maus noch Tastatur berühren. Diese Seite meldet das Ergebnis.", "#060");
log("READY", JSON.stringify(pre));

// 3. Passive measurement: every 5 s, until locked or 11 min.
const t0 = Date.now(); const trace = []; out.trace = trace;
let firstIdleAt = null, lockedAt = null;
while (Date.now() - t0 < 11 * 60_000) {
  await sleep(5000);
  const s = Math.round((Date.now() - t0) / 1000);
  const row = { s, winIdleS: winIdle() };
  try {
    row.listener = await ensureListener();
    Object.assign(row, await ev(obs, `async () => ({ q60: await browser.idle.queryState(60), events: window.__c135.length })`));
    row.unlocked = (await msg("status")).result?.unlocked;
  } catch (e) { row.error = String(e); }
  if (row.q60 && row.q60 !== "active" && firstIdleAt === null) firstIdleAt = s;
  if (row.unlocked === false && lockedAt === null) lockedAt = s;
  trace.push(row); log(JSON.stringify(row)); save();
  if (lockedAt !== null) break;
  if (firstIdleAt !== null && s - firstIdleAt >= 60) break; // idle seen for a minute without a lock: enough to classify
}
out.events = await ev(obs, `async () => (window.__c135 ?? []).map((e) => ({ ...e, atS: Math.round((e.at - ${t0}) / 1000) }))`).catch((e) => String(e));
out.after = await snapshot().catch((e) => ({ error: String(e) }));
out.after.sessionKeys = await ev(obs, `async () => Object.keys(await browser.storage.session.get(null))`).catch((e) => String(e));
const idleEvent = Array.isArray(out.events) && out.events.some((e) => e.state !== "active");
const reported = firstIdleAt !== null || idleEvent;
out.result = { firefoxReportedIdle: reported, firstIdleQueryS: firstIdleAt, idleEventDelivered: idleEvent, lockedAtS: lockedAt,
  maxWinIdleS: Math.max(...trace.map((r) => r.winIdleS ?? 0)),
  verdict: !reported ? "NOT_TESTED (Firefox stayed active)" : lockedAt !== null && lockedAt < 10 * 60 ? "PASS" : "BLOCKER (Firefox reported idle, vault not locked)" };
out.phase = "done"; out.finishedAt = new Date().toISOString(); save();
log("RESULT", JSON.stringify(out.result));
await show(`Fertig: ${out.result.verdict}. Firefox bleibt offen.`, out.result.verdict === "PASS" ? "#060" : "#a00");
process.exit(0); // leaves Firefox and the profile as they are
