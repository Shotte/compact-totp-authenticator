// SCRATCH (not committed as a test): RC1 1-6 B-10 with REAL Windows key presses (os-input.ps1 'key',
// sent only while this Firefox is the foreground window): in the import preview table, Tab moves from
// "Alle auswählen" to the first box, Space toggles it and toggles it back. Signed 1.1.90, fresh
// throwaway profile, plaintext synthetic fixture. Usage:
// node test/browser/rc1-b10-space-scratch.mjs <1.1.90.xpi> <out.json>
import { writeFileSync, readFileSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { startOsInput } from "./os-input.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const [XPI, OUT] = process.argv.slice(2);
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const PW = "RC1-Testpasswort-2026"; // synthetic
const AM = "ChromeUtils.importESModule(\"resource://gre/modules/AddonManager.sys.mjs\").AddonManager";
const out = { checks: [] };
const record = (id, name, pass, details) => { out.checks.push({ id, name, verdict: pass ? "PASS" : "FAIL", details }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${name}`, JSON.stringify(details)); };
const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", port: 9346, prefs: {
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
let osInput;
try {
  const inst = await ev(top, `async () => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(${JSON.stringify(resolve(XPI))});
    const i = await ${AM}.getInstallForFile(f); const a = await i.install();
    const uuids = JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids", "{}"));
    return { version: a.version, signedState: a.signedState, uuid: uuids[${JSON.stringify(EXT_ID)}], firefox: Services.appinfo.version, pid: Services.appinfo.processID }; }`);
  out.install = inst;
  const BASE = `moz-extension://${inst.uuid}/`;
  const opt = (await call("browsingContext.create", { type: "tab" })).context; // newest tab = selected tab
  await call("browsingContext.navigate", { context: opt, url: BASE + "options/options.html", wait: "complete" });
  await sleep(800);
  await ev(opt, `async () => browser.runtime.sendMessage({ cmd: "setup", password: ${JSON.stringify(PW)}, confirm: ${JSON.stringify(PW)} })`);
  await call("browsingContext.navigate", { context: opt, url: BASE + "options/options.html#general", wait: "complete" });
  await call("browsingContext.reload", { context: opt, wait: "complete" });
  await sleep(1000);
  const fixture = join(root, "test/fixtures/legacy-synthetic.json");
  await ev(opt, `async () => { const dt = new DataTransfer(); dt.items.add(new File([${JSON.stringify(readFileSync(fixture, "utf8"))}], "legacy-synthetic.json", { type: "application/json" }));
    const i = document.getElementById("importFile"); i.files = dt.files; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); return true; }`);
  let shown = false;
  for (let i = 0; i < 60 && !shown; i++) { await sleep(250); shown = await ev(opt, `async () => { const p = document.getElementById("preview"); return !!p && !p.hidden && p.getClientRects().length > 0 && !!p.querySelector("tbody input[type=checkbox]"); }`); }
  if (!shown) throw new Error("import preview with boxes not shown");
  const cur = () => ev(opt, `async () => { const a = document.activeElement; return { id: a.id || null, label: a.getAttribute("aria-label"), type: a.type ?? null, checked: a.checked ?? null, hasFocus: document.hasFocus() }; }`);
  osInput = await startOsInput(join(here, "os-input.ps1"), inst.pid);
  const focus = await osInput.send("focus");
  await sleep(500);
  await ev(opt, `async () => { document.getElementById("importSelectAll").scrollIntoView({ block: "center" }); document.getElementById("importSelectAll").focus(); return true; }`);
  await sleep(300);
  const start = await cur();
  const tab = await osInput.send("key 9"); await sleep(400);
  const afterTab = await cur();
  const sp1 = await osInput.send("key 32"); await sleep(400);
  const afterSpace1 = await cur();
  const sp2 = await osInput.send("key 32"); await sleep(400);
  const afterSpace2 = await cur();
  const delivered = [tab, sp1, sp2].every((r) => r === "OK") && start.hasFocus;
  const details = { focus, start, input: [tab, sp1, sp2], afterTab, afterSpace1, afterSpace2 };
  if (!delivered) out.checks.push({ id: "B-10-space", verdict: "HARNESS-ERROR", details });
  else record("B-10-space", "real keys: Tab from 'Alle auswählen' reaches the first box; Space toggles it, Space again toggles it back",
    afterTab.type === "checkbox" && afterSpace1.label === afterTab.label && afterSpace1.checked === !afterTab.checked && afterSpace2.checked === afterTab.checked, details);
} catch (e) {
  console.error(e); out.error = String(e?.stack ?? e);
} finally {
  osInput?.close();
  try { await ff.close(); } catch { /* gone */ }
  out.finishedAt = new Date().toISOString();
  writeFileSync(OUT, JSON.stringify(out, null, 2));
}
