// Encrypted export exchange between Chrome (Chromium build) and Firefox (src/), both ways, with
// the unchanged cta-export v1 format. Throwaway profiles, synthetic data. About 2 minutes.
// Usage: node test/chromium/export-exchange.mjs [chrome-path] [firefox-path]
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchChromium } from "./cdp.mjs";
import { launchFirefox } from "../browser/bidi.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const [CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe", FIREFOX = "C:/Program Files/Mozilla Firefox/firefox.exe"] = process.argv.slice(2);
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/chromium/results");
const MP = "Synthetic-Exchange-Master-2026", EXP = "Synthetic-Exchange-Export-2026";
const results = { startedAt: new Date().toISOString(), checks: [] };
const record = (id, name, verdict, details) => { results.checks.push({ id, name, verdict, details }); console.log(verdict.padEnd(6), id, name, JSON.stringify(details)); };
const NAMES = { chrome: ["Chrome Mail", "Chrome Bank"], firefox: ["Firefox Forum", "Firefox Cloud", "Firefox VPN"] };

if (spawnSync(process.execPath, [join(root, "scripts/build-targets.mjs"), "chromium"]).status !== 0) throw new Error("build failed");

// One messaging function per browser: send(cmd, args) -> { ok, result | error }.
async function chrome() {
  const br = await launchChromium({ browser: CHROME, extensionDir: join(root, "dist/targets/chromium") });
  const opt = await br.openTab("options/options.html");
  return { name: br.version, send: (cmd, a = {}) => opt.ev(`browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })})`), close: () => br.close() };
}
async function firefox() {
  const UUID = "6f1c2a7e-0b5d-4c3e-9a8f-1d2e3f4a5b6e", ID = "{f587432b-b553-483e-b08d-4feac6378113}";
  const ff = await launchFirefox({ firefox: FIREFOX, port: 9342, prefs: { "extensions.webextensions.uuids": JSON.stringify({ [ID]: UUID }), "browser.shell.checkDefaultBrowser": false } });
  const s = await ff.call("session.new", { capabilities: {} });
  await ff.call("webExtension.install", { extensionData: { type: "path", path: join(root, "src") } });
  const ctx = (await ff.call("browsingContext.create", { type: "tab" })).context;
  await ff.call("browsingContext.navigate", { context: ctx, url: `moz-extension://${UUID}/options/options.html`, wait: "complete" });
  const send = async (cmd, a = {}) => {
    const r = await ff.call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `browser.runtime.sendMessage(${JSON.stringify({ cmd, ...a })}).then((v) => JSON.stringify(v))` });
    if (r.type === "exception") throw new Error(r.exceptionDetails.text);
    return JSON.parse(r.result.value);
  };
  return { name: `Firefox ${s.capabilities.browserVersion}`, send, close: () => ff.close() };
}
const ok = (r, what) => { if (!r.ok) throw new Error(`${what}: ${JSON.stringify(r)}`); return r.result; };
async function seed(b, names, base) {
  ok(await b.send("setup", { password: MP, confirm: MP }), "setup");
  let revision = 1;
  for (const [i, name] of names.entries()) revision = ok(await b.send("addAccount", { revision, account: { name, secret: syntheticSecret(base + i) } }), "add").revision;
}
async function exportFrom(b) { return ok(await b.send("exportVault", { password: MP, kind: "encrypted", exportPassword: EXP, confirm: EXP }), "export").text; }
async function restoreInto(b, text) {
  const pre = ok(await b.send("replacePreview", { text, password: EXP, masterPassword: MP }), "replacePreview");
  ok(await b.send("replaceApply", { token: pre.token }), "replaceApply");
  const list = ok(await b.send("listAccounts"), "list").accounts;
  const codes = ok(await b.send("getCodes"), "codes").codes;
  return { names: list.map((a) => a.name).sort(), codes: codes.length };
}

let c, f;
try {
  c = await chrome(); f = await firefox();
  results.browsers = [c.name, f.name];
  await seed(c, NAMES.chrome, 800);
  await seed(f, NAMES.firefox, 900);
  const fromChrome = await exportFrom(c), fromFirefox = await exportFrom(f);
  const fmt = (t) => { const j = JSON.parse(t); return { format: j.format, version: j.version }; };
  record("X0", "both exports use the same format", JSON.stringify(fmt(fromChrome)) === JSON.stringify(fmt(fromFirefox)) ? "PASS" : "FAIL", { chrome: fmt(fromChrome), firefox: fmt(fromFirefox) });
  const inFirefox = await restoreInto(f, fromChrome);
  record("X1", "Chrome export restored in Firefox (check, preview, replace, codes)", JSON.stringify(inFirefox.names) === JSON.stringify([...NAMES.chrome].sort()) && inFirefox.codes === 2 ? "PASS" : "FAIL", inFirefox);
  const inChrome = await restoreInto(c, fromFirefox);
  record("X2", "Firefox export restored in Chrome (check, preview, replace, codes)", JSON.stringify(inChrome.names) === JSON.stringify([...NAMES.firefox].sort()) && inChrome.codes === 3 ? "PASS" : "FAIL", inChrome);
} catch (e) {
  record("ERR", "harness error", "ERROR", { message: e.message });
} finally {
  results.finishedAt = new Date().toISOString();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "export-exchange.json"), JSON.stringify(results, null, 2) + "\n");
  await c?.close(); await f?.close();
  process.exitCode = results.checks.every((x) => x.verdict === "PASS") ? 0 : 1;
}
