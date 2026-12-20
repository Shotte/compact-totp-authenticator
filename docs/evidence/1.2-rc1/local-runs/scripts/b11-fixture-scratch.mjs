// SCRATCH: builds the S24 B-11 fixture: an encrypted CTA backup with 6 synthetic accounts (long names),
// made by the signed 1.1.90 in a headless throwaway profile. Usage: node ... <xpi> <out.json>
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { launchFirefox, sleep } from "./bidi.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";
const [XPI, OUT] = process.argv.slice(2);
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const PW = "B11-Synthetic-Master-2026", EXP = "B11-Testsicherung-2026";
const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", port: 9348, args: ["-headless"], prefs: { "extensions.autoDisableScopes": 0 } });
const call = (m, p) => ff.call(m, p);
await call("session.new", { capabilities: {} });
const ev = async (ctx, src) => { const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` }); if (r.type === "exception") throw new Error(r.exceptionDetails.text); return JSON.parse(r.result.value); };
try {
  const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
  const uuid = await ev(top, `async () => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(${JSON.stringify(resolve(XPI))});
    const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs"); const i = await AddonManager.getInstallForFile(f); await i.install();
    return JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids", "{}"))[${JSON.stringify(EXT_ID)}]; }`);
  const opt = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: opt, url: `moz-extension://${uuid}/options/options.html`, wait: "complete" });
  await sleep(800);
  const msg = (cmd, a = {}) => ev(opt, `async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`);
  await msg("setup", { password: PW, confirm: PW });
  const names = ["B11 Sehr langer Kontoname für die Prüfung bei größter Schrift", "B11 Beta", "B11 Gamma Mail Konto mit langem Namen", "B11 Delta", "B11 Epsilon Cloud", "B11 Zeta"];
  for (const [i, name] of names.entries()) { const rev = (await msg("listAccounts")).result.revision; await msg("addAccount", { revision: rev, account: { name, secret: syntheticSecret(200 + i), url: i % 2 ? "" : "https://example.test/login" } }); }
  const r = await msg("exportVault", { password: PW, kind: "encrypted", exportPassword: EXP, confirm: EXP });
  if (!r?.ok) throw new Error(JSON.stringify(r));
  writeFileSync(OUT, r.result.text);
  console.log("written", OUT, Object.keys(r.result));
} finally { await ff.close().catch(() => {}); }
