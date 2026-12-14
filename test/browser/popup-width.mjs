// U2 (A-U4) regression: the desktop popup widens once per opening for the longest account name,
// from 270 px (the 1.1 width, kept when every name fits) up to 360 px; longer names still end in
// "…"; no sideways scrolling; the width does not change while searching; the Android layout keeps
// its full-width overlay. Firefox desktop renders popup.html in a tab, at font size 12 / 16 / 20 px.
//   node test/browser/popup-width.mjs [firefox]
// Synthetic data only; throwaway profile. Writes $RESULTS_DIR/popup-width.json.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/browser/results");
const FIREFOX = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? process.env.FIREFOX_BIN ??
  { win32: "C:/Program Files/Mozilla Firefox/firefox.exe", darwin: "/Applications/Firefox.app/Contents/MacOS/firefox", linux: "firefox" }[process.platform];
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}", UUID = "6f1c2a7e-0b5d-4c3e-9a8f-1d2e3f4a5b70";
const BASE = `moz-extension://${UUID}/`, PW = "popup width master password";
const SETS = {
  short: ["Mail", "GitHub", "Bank"],
  medium: ["Mail", "Nextcloud (team@example.org)"],
  long: ["Mail", "Ein sehr langer Kontoname für Rechnungswesen und Buchhaltung (test@example.org)"],
};

const ff = await launchFirefox({ firefox: FIREFOX, prefs: { "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }),
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false } });
const ev = async (context, fn) => {
  const r = await ff.call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(${fn})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
};
const waitFor = async (ctx, cond, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) { try { if (await ev(ctx, `async () => !!(${cond})`)) return true; } catch { /* loading */ } } return false; };
const send = async (ctx, m) => { const r = await ev(ctx, `async () => browser.runtime.sendMessage(${JSON.stringify(m)})`); if (!r.ok) throw new Error(`${m.cmd}: ${JSON.stringify(r)}`); return r.result; };
const MEASURE = `async () => {
  const names = [...document.querySelectorAll("#list .row .name")];
  return { width: Math.round(document.body.getBoundingClientRect().width), truncated: names.filter((n) => n.scrollWidth > n.clientWidth).length,
    overflowX: document.body.scrollWidth > document.body.clientWidth || document.documentElement.scrollWidth > document.documentElement.clientWidth };
}`;

const result = { startedAt: new Date().toISOString(), firefox: FIREFOX, platform: process.platform, runs: [], problems: [] };
const fail = (m) => { result.problems.push(m); console.log(`FAIL  ${m}`); };
try {
  const s = await ff.call("session.new", { capabilities: {} });
  result.browserVersion = s.capabilities.browserVersion;
  await ff.call("webExtension.install", { extensionData: { type: "path", path: join(root, "src") } });
  const ctx = (await ff.call("browsingContext.create", { type: "tab" })).context;
  const nav = (path) => ff.call("browsingContext.navigate", { context: ctx, url: BASE + path, wait: "complete" });
  await nav("options/options.html");
  await send(ctx, { cmd: "setup", password: PW, confirm: PW });
  let n = 0;
  for (const [set, names] of Object.entries(SETS)) {
    let { revision, accounts } = await send(ctx, { cmd: "listAccounts" });
    for (const a of accounts) ({ revision } = await send(ctx, { cmd: "deleteAccount", id: a.id, revision }));
    for (const name of names) ({ revision } = await send(ctx, { cmd: "addAccount", revision, account: { name, secret: syntheticSecret(990 + n++) } }));
    const byFont = {};
    for (const fontSize of [12, 16, 20]) {
      await nav("options/options.html");
      await ev(ctx, `async () => { const { settings = {} } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, fontSize: ${fontSize}, rowHeight: "auto" } }); }`);
      await nav("popup/popup.html");
      if (!(await waitFor(ctx, `document.querySelectorAll("#list .row").length === ${names.length} && document.documentElement.dataset.platform === "desktop"`))) throw new Error(`popup list (${set} ${fontSize})`);
      await sleep(150);
      const m = await ev(ctx, MEASURE);
      // Search: the width stays while filtering and after clearing.
      await ev(ctx, `async () => { const s = document.getElementById("search"); document.getElementById("searchBtn").click(); s.value = "Mail"; s.dispatchEvent(new Event("input", { bubbles: true })); }`);
      await sleep(200);
      m.searching = (await ev(ctx, MEASURE)).width;
      // Android layout: the full-width overlay ignores the variable.
      await ev(ctx, `async () => { document.documentElement.dataset.platform = "android"; }`);
      await sleep(100);
      m.android = { width: (await ev(ctx, MEASURE)).width, viewport: await ev(ctx, `async () => document.documentElement.clientWidth`) };
      byFont[fontSize] = m;
      const tag = `${set} font ${fontSize}`;
      if (m.overflowX) fail(`${tag}: horizontal scrolling`);
      if (m.searching !== m.width) fail(`${tag}: width changed while searching (${m.width} → ${m.searching})`);
      if (m.android.width !== m.android.viewport) fail(`${tag}: Android layout not full width (${m.android.width} of ${m.android.viewport})`);
      if (m.width < 270 || m.width > 360) fail(`${tag}: width ${m.width} outside 270–360`);
      if (set === "short" && fontSize <= 16 && m.width !== 270) fail(`${tag}: names fit, but the width is ${m.width}, not 270`);
      if (m.width < 360 && m.truncated) fail(`${tag}: a name is cut although the popup could grow (${m.width} px)`);
      if (set === "long" && (m.width !== 360 || !m.truncated)) fail(`${tag}: a very long name should give 360 px with "…" (${m.width}, truncated ${m.truncated})`);
    }
    if (set === "medium" && !(byFont[16].width > 270 && byFont[16].width < 360)) fail(`medium: expected a width between 270 and 360 at 16 px (${byFont[16].width})`);
    if (set === "medium" && !(byFont[12].width <= byFont[16].width && byFont[16].width <= byFont[20].width)) fail(`medium: width does not follow the font size (${[12, 16, 20].map((f) => byFont[f].width).join("/")})`);
    result.runs.push({ set, byFont });
    console.log(`INFO  ${set}: width ${[12, 16, 20].map((f) => byFont[f].width).join("/")} px, truncated ${[12, 16, 20].map((f) => byFont[f].truncated).join("/")}`);
  }
} finally {
  await ff.close().catch(() => {});
}
result.verdict = result.runs.length === Object.keys(SETS).length && !result.problems.length ? "PASS" : "FAIL";
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "popup-width.json"), JSON.stringify(result, null, 2) + "\n");
console.log(`verdict: ${result.verdict}`);
process.exitCode = result.verdict === "PASS" ? 0 : 1;
