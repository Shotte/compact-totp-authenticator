// #31 mechanism probe: are writes lost when the event page suspends while they are in flight,
// and does the harness guard (delivery.mjs) prevent that?
// The options page sends N writes (addAccount, each after a listAccounts read). Meanwhile the
// privileged chrome scope keeps forcing suspensions (terminateBackground, the call the idle
// timer makes). Phase "unguarded" sends raw messages; phase "guarded" uses createMsg with the
// guard. Every delivery error and its stored outcome is classified, never repeated blindly.
//   node test/browser/delivery-probe.mjs [firefox] [writes=150]
// Synthetic data only; throwaway profile. Writes $RESULTS_DIR/delivery-probe.json.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { createMsg, guardSources } from "./delivery.mjs";
import { syntheticAccounts } from "../helpers/fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "docs/evidence/ci-31");
const args = process.argv.slice(2);
const FIREFOX = args.find((a) => !/^\d+$/.test(a)) ?? process.env.FIREFOX_BIN ??
  { win32: "C:/Program Files/Mozilla Firefox/firefox.exe", darwin: "/Applications/Firefox.app/Contents/MacOS/firefox", linux: "firefox" }[process.platform];
const N = Number(args.find((a) => /^\d+$/.test(a)) ?? 150);
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}", UUID = "6f1c2a7e-0b5d-4c3e-9a8f-1d2e3f4a5b6c";
const PW = "delivery probe master password";
const PREFS = {
  "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }),
  "extensions.background.idle.timeout": 3000, // as in run-browser-tests.mjs
  "browser.shell.checkDefaultBrowser": false,
  "datareporting.policy.dataSubmissionEnabled": false,
};
const GUARD = guardSources(EXT_ID);
const TERMINATE = `async () => { const e = WebExtensionPolicy.getByID(${JSON.stringify(EXT_ID)})?.extension;
  if (e?.backgroundState !== "running") return e?.backgroundState ?? "none";
  await e.terminateBackground({ disableResetIdleForTest: true }); return e.backgroundState; }`;

const ff = await launchFirefox({ firefox: FIREFOX, prefs: PREFS });
const evalIn = async (context, fn) => {
  const r = await ff.call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(${fn})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
};
const result = { startedAt: new Date().toISOString(), firefox: FIREFOX, platform: process.platform, writes: N, phases: {} };
try {
  const s = await ff.call("session.new", { capabilities: {} });
  result.browserVersion = s.capabilities.browserVersion;
  await ff.call("webExtension.install", { extensionData: { type: "path", path: join(root, "src") } });
  const opt = (await ff.call("browsingContext.create", { type: "tab" })).context;
  await ff.call("browsingContext.navigate", { context: opt, url: `moz-extension://${UUID}/options/options.html`, wait: "complete" });
  const chrome = (await ff.call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0]?.context;
  const raw = (m) => evalIn(opt, `async () => browser.runtime.sendMessage(${JSON.stringify(m)})`);
  const guarded = createMsg({ send: (ctx, m) => evalIn(ctx, `async () => browser.runtime.sendMessage(${JSON.stringify(m)})`), sleep,
    guard: { enter: () => evalIn(chrome, GUARD.enter), exit: () => evalIn(chrome, GUARD.exit), state: () => evalIn(chrome, GUARD.state) } });
  const unguarded = async (ctx, cmd, a = {}) => {
    try { return await raw({ cmd, ...a }); } catch (e) {
      if (/Receiving end does not exist/.test(e.message)) return { ok: false, error: "delivery" };
      throw e;
    }
  };

  for (const [phase, send] of [["unguarded", unguarded], ["guarded", guarded]]) {
    await evalIn(opt, `async () => { await browser.storage.local.remove(["vault", "vault_backup", "vault_next", "vault_previous"]); await browser.storage.session.clear(); }`);
    const st = await send(opt, "setup", { password: PW, confirm: PW });
    if (!st.ok) throw new Error(`${phase}: setup failed ${JSON.stringify(st)}`);
    const before = (await evalIn(chrome, GUARD.stats)).cancels.length;
    let stop = false, forced = 0;
    const startKiller = () => { stop = false; return (async () => { while (!stop) { if ((await evalIn(chrome, TERMINATE)) === "stopped") forced++; await sleep(15); } })(); };
    let killer = startKiller();
    const errors = [];
    const t0 = Date.now();
    for (const [i, a] of syntheticAccounts(N).entries()) {
      const list = await send(opt, "listAccounts");
      if (!list.ok) { errors.push({ i, cmd: "listAccounts", error: list.error }); continue; }
      const rev = list.result.revision;
      const r = await send(opt, "addAccount", { revision: rev, account: { name: a.name, secret: a.secret } });
      if (r.ok) continue;
      stop = true; await killer; // classify against storage without further forced suspensions
      const now = (await send(opt, "listAccounts")).result;
      errors.push({ i, cmd: "addAccount", error: r.error,
        outcome: now?.revision === rev + 1 && now.accounts.at(-1)?.name === a.name ? "stored despite the error" : now?.revision === rev ? "not stored" : "UNEXPLAINED" });
      killer = startKiller();
    }
    stop = true; await killer; await sleep(100);
    const final = (await send(opt, "listAccounts")).result;
    const stats = await evalIn(chrome, GUARD.stats);
    result.phases[phase] = { ms: Date.now() - t0, forcedSuspensions: forced, deliveryErrors: errors.length, errors,
      stored: final?.accounts.length ?? null, cancelledWhileInFlight: stats.cancels.length - before, guardInflightAfter: stats.inflight };
    console.log(`${phase}: ${forced} forced suspensions, ${errors.length} delivery errors, ${final?.accounts.length} stored, ${stats.cancels.length - before} suspensions cancelled while in flight`);
  }
} finally {
  await ff.close().catch(() => {});
}
const g = result.phases.guarded, u = result.phases.unguarded;
result.verdict = !g ? "ERROR" : g.deliveryErrors === 0 && g.stored === N && g.guardInflightAfter === 0 && !g.errors.some((e) => e.outcome === "UNEXPLAINED") ? "PASS" : "FAIL";
result.mechanismReproduced = (u?.deliveryErrors ?? 0) > 0;
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, `delivery-probe-${process.platform}.json`), JSON.stringify(result, null, 2) + "\n");
console.log(`verdict: ${result.verdict}; mechanism reproduced without the guard: ${result.mechanismReproduced}`);
process.exitCode = result.verdict === "PASS" ? 0 : 1;
