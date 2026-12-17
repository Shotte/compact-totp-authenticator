// Local repro (not committed) for the C3-4 failure on PR #134: idle-lock checkbox click and an
// immediate minutes change. N rounds; records the enforced values, the display copy and the form.
// Synthetic vault only. Usage: node test/browser/c34-race-scratch.mjs <rounds> <out.json>
import { writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const [ROUNDS = "20", OUT] = process.argv.slice(2);
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}", UUID = "11111111-2222-4333-8444-555555555555";
const PW = "RC1-Testpasswort-2026";
const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", port: 9338, prefs: {
  "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }), "intl.locale.requested": "de",
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false } });
const call = (m, p) => ff.call(m, p);
async function ev(ctx, src) {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
}
const msg = (ctx, cmd, args = {}) => ev(ctx, `async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`);
async function waitFor(ctx, cond, ms = 5000) { const end = Date.now() + ms; while (Date.now() < end) { try { if (await ev(ctx, `async () => (${cond})`)) return true; } catch { /* nav */ } await sleep(50); } return false; }
async function clickAt(ctx, sel) {
  await ev(ctx, `async () => { const el = document.querySelector(${JSON.stringify(sel)}); const p = el.closest("[role=tabpanel]"); if (p?.hidden) document.getElementById(p.getAttribute("aria-labelledby")).click(); el.scrollIntoView({ block: "center" }); }`);
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: false, expression: `document.querySelector(${JSON.stringify(sel)})`, resultOwnership: "root" });
  await call("input.performActions", { context: ctx, actions: [{ type: "pointer", id: "mouse", parameters: { pointerType: "mouse" }, actions: [
    { type: "pointerMove", x: 0, y: 0, origin: { type: "element", element: { sharedId: r.result.sharedId } } }, { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] });
}
const rounds = [];
try {
  await call("session.new", { capabilities: {} });
  await call("webExtension.install", { extensionData: { type: "path", path: join(root, "src") } });
  const opt = (await call("browsingContext.create", { type: "tab" })).context;
  const BASE = `moz-extension://${UUID}/`;
  await call("browsingContext.navigate", { context: opt, url: BASE + "options/options.html", wait: "complete" });
  await sleep(500);
  await msg(opt, "setup", { password: PW, confirm: PW });
  for (let i = 0; i < Number(ROUNDS); i++) {
    await ev(opt, `async () => browser.permissions.remove({ permissions: ["idle"] })`);
    await msg(opt, "setSecuritySettings", { autoLockMinutes: 15, idleLock: false, idleLockMinutes: 5 });
    await call("browsingContext.navigate", { context: opt, url: BASE + "options/options.html", wait: "complete" });
    await waitFor(opt, "document.body.dataset.state === 'unlocked'");
    await clickAt(opt, "[name=idleLock]");
    const granted = process.env.NO_WAIT ? "not-awaited" : await waitFor(opt, `browser.permissions.contains({ permissions: ["idle"] })`, 10_000);
    await ev(opt, `async () => { const f = document.getElementById("settingsForm").elements.idleLockMinutes; f.value = "1"; f.dispatchEvent(new Event("change", { bubbles: true })); }`);
    await sleep(3000);
    const enforced = (await msg(opt, "getSecuritySettings")).result;
    const display = await ev(opt, `async () => { const s = (await browser.storage.local.get("settings")).settings; return { idleLock: s?.idleLock, idleLockMinutes: s?.idleLockMinutes }; }`);
    const form = await ev(opt, `async () => { const f = document.getElementById("settingsForm").elements; return { idleLock: f.idleLock.checked, idleLockMinutes: f.idleLockMinutes.value,
      status: [...document.querySelectorAll("[role=status], .status")].map((e) => e.textContent.trim()).filter(Boolean).slice(0, 3) }; }`);
    const perm = await ev(opt, `async () => browser.permissions.contains({ permissions: ["idle"] })`);
    const r = { i, granted, enforced: { idleLock: enforced.idleLock, idleLockMinutes: enforced.idleLockMinutes }, display, form, permission: perm };
    r.outcome = enforced.idleLock && enforced.idleLockMinutes === 1 ? "as-intended" : enforced.idleLock ? "minutes-lost" : "idle-lock-OFF";
    r.formMatchesEnforced = form.idleLock === enforced.idleLock && Number(form.idleLockMinutes) === enforced.idleLockMinutes;
    rounds.push(r);
    console.log(i, r.outcome, "formMatches", r.formMatchesEnforced, JSON.stringify(r.form.status));
  }
} catch (e) { console.error(e); rounds.push({ error: String(e?.stack ?? e) }); }
finally { try { await ff.close(); } catch { /* gone */ } }
const count = (o) => rounds.filter((r) => r.outcome === o).length;
const summary = { rounds: rounds.length, asIntended: count("as-intended"), minutesLost: count("minutes-lost"), idleLockOff: count("idle-lock-OFF"), formMismatch: rounds.filter((r) => r.formMatchesEnforced === false).length };
console.log(JSON.stringify(summary));
if (OUT) writeFileSync(OUT, JSON.stringify({ summary, rounds }, null, 2));
