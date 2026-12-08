// Evidence copy for docs/evidence/1.1-rc3/RC3.md §4.1. Run it from test/chromium/ (relative imports).
// C4-3 diagnostic (not part of the suite): event order of "lock during an export" in Chromium.
// Same race as chromium-suite.mjs C4-3, with timestamps on one clock (Date.now in page and
// service worker share the system clock). Conditions: options tab in front; after a toolbar
// popup was opened and closed by the harness; options tab in the background; window minimized.
// Visible window, throwaway profile, synthetic data only.
// Usage: node test/chromium/c43-diag.mjs <browser.exe> <rounds> <out.json>
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchChromium, sleep } from "./cdp.mjs";
import { syntheticAccounts } from "../helpers/fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const [BROWSER, ROUNDS = "10", OUTFILE = "c43-diag.json"] = process.argv.slice(2);
const PW = "Synthetic-Chromium-Suite-2026", EXP = "Synthetic-Export-Pass-2026";
if (spawnSync(process.execPath, [join(root, "scripts/build-targets.mjs"), "chromium"]).status !== 0) throw new Error("build failed");

const br = await launchChromium({ browser: BROWSER, extensionDir: join(root, "dist/targets/chromium") });
const out = { browser: br.version, startedAt: new Date().toISOString(), rounds: Number(ROUNDS), conditions: {} };
try {
  let opt = await br.openTab("options/options.html");
  for (let i = 0; i < 20 && !(await opt.ev("typeof browser !== 'undefined' && !!browser.runtime?.id").catch(() => false)); i++) await sleep(300);
  const msg = (cmd, a = {}) => opt.ev(`browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`);
  const ok = (r, w) => { if (!r.ok) throw new Error(`${w}: ${JSON.stringify(r)}`); return r.result; };
  ok(await msg("setup", { password: PW, confirm: PW }), "setup");
  let { revision } = ok(await msg("listAccounts"), "list");
  for (const a of syntheticAccounts(3)) revision = ok(await msg("addAccount", { revision, account: a }), "add").revision;

  // Service worker: timestamp of every removal of the session record (= lock took effect in storage).
  const sw = (await br.targets()).find((t) => t.type === "service_worker" && t.url.startsWith("chrome-extension://"));
  const swSession = await br.attach(sw.targetId);
  const swEv = (e) => br.evaluate(swSession, e);
  await swEv(`(globalThis.__c43 = [], chrome.storage.session.onChanged.addListener((c) => { if (c.session && !c.session.newValue) globalThis.__c43.push(Date.now()); }), true)`);

  // Export alone (no lock): how long the PBKDF2 work takes.
  const solo = [];
  for (let i = 0; i < 3; i++) solo.push(await opt.ev(`(async () => { const t = Date.now(); const e = await browser.runtime.sendMessage({ cmd: "exportVault", password: ${JSON.stringify(PW)}, kind: "encrypted", exportPassword: ${JSON.stringify(EXP)}, confirm: ${JSON.stringify(EXP)} }); return { ok: e.ok, ms: Date.now() - t }; })()`));
  out.exportAloneMs = solo;

  const race = (delay) => opt.ev(`(async () => {
    const t0 = Date.now(), T = {};
    const p = browser.runtime.sendMessage({ cmd: "exportVault", password: ${JSON.stringify(PW)}, kind: "encrypted", exportPassword: ${JSON.stringify(EXP)}, confirm: ${JSON.stringify(EXP)} })
      .then((e) => { T.exportReply = Date.now() - t0; return e; });
    await new Promise((r) => setTimeout(r, ${delay}));
    T.timerFired = Date.now() - t0;
    T.lockSent = T.timerFired;
    const l = await browser.runtime.sendMessage({ cmd: "lock" });
    T.lockReply = Date.now() - t0;
    const e = await p;
    return { delay: ${delay}, t0, ...T, ok: e.ok, error: e.error ?? null, hasResult: !!e.result, lockOk: l.ok, visibility: document.visibilityState, focus: document.hasFocus() };
  })()`);

  async function popupOpenClose() {
    const before = new Set((await br.targets()).map((t) => t.targetId));
    await br.cdp("Target.activateTarget", { targetId: opt.targetId }).catch(() => {});
    await opt.ev("browser.windows.getCurrent().then((w) => browser.windows.update(w.id, { focused: true }).then(() => browser.action.openPopup({ windowId: w.id }))).then(() => true)").catch(() => {});
    for (let i = 0; i < 50; i++) {
      const t = (await br.targets()).find((x) => !before.has(x.targetId) && x.url.endsWith("/popup/popup.html"));
      if (t) { await sleep(1500); await br.cdp("Target.closeTarget", { targetId: t.targetId }).catch(() => {}); await sleep(300); return true; }
      await sleep(100);
    }
    return false;
  }
  const { windowId } = await br.cdp("Browser.getWindowForTarget", { targetId: opt.targetId });
  const conditions = {
    foreground: async () => { await br.cdp("Target.activateTarget", { targetId: opt.targetId }); },
    afterPopupClosed: async () => ({ popupOpened: await popupOpenClose() }),
    backgroundTab: async () => { const t = await br.openTab("options/options.html"); await br.cdp("Target.activateTarget", { targetId: t.targetId }); await sleep(1500); return { otherTab: t.targetId }; },
    minimized: async () => { await br.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "minimized" } }); await sleep(1500); },
  };
  for (const [name, prepare] of Object.entries(conditions)) {
    const races = [];
    for (let round = 0; round < out.rounds; round++) {
      for (const delay of [20, 80, 200]) {
        const prep = await prepare();
        await swEv("(globalThis.__c43.length = 0, true)");
        const r = await race(delay);
        const removed = await swEv("globalThis.__c43.slice()");
        races.push({ round, ...r, prep, swSessionRemoved: removed.map((t) => t - r.t0),
          lockSentAfterExportReply: r.exportReply <= r.lockSent });
        if (prep?.otherTab) await br.cdp("Target.closeTarget", { targetId: prep.otherTab }).catch(() => {});
        if (name === "minimized") await br.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
        ok(await msg("unlock", { password: PW }), "unlock");
      }
    }
    const notLocked = races.filter((r) => r.ok);
    out.conditions[name] = {
      races: races.length, lockedInside: races.length - notLocked.length, exportReturned: notLocked.length,
      exportReturnedWithLockSentBeforeReply: notLocked.filter((r) => !r.lockSentAfterExportReply).length,
      maxTimerLateMs: Math.max(...races.map((r) => r.timerFired - r.delay)),
      raceDetails: races,
    };
    console.log(name, JSON.stringify({ ...out.conditions[name], raceDetails: undefined }));
  }
} finally {
  out.finishedAt = new Date().toISOString();
  writeFileSync(OUTFILE, JSON.stringify(out, null, 2) + "\n");
  await br.close?.().catch?.(() => {});
}
