// #100 regression: the font-size setting must scale the popup's account rows on Firefox for
// Android, with touch targets of at least 48 CSS px, while the desktop popup keeps its sizes.
// Firefox desktop renders the popup document in a tab in the Android layout (data-platform =
// "android", CSS only) and in the desktop layout, for font size 12 / 16 / 20 px, at the Gecko text
// scale Firefox for Android takes from the Android font size (100 % and 200 %) and at 412 / 320
// CSS px. Gate (Android layout):
// - name and code sizes and the row height grow with the setting (the code may stop growing only
//   where the narrow-screen cap applies);
// - every row is at least 48 px high;
// - nothing scrolls sideways, and an 8-digit code stays inside the viewport;
// - at 16 px and 100 % the 1.1.0 sizes are kept (name 1.05 rem, code 1.6 rem, row minimum 64 px).
// Desktop gate: name font = the setting, row height = rowHeightPx() (unchanged behaviour).
//   node test/browser/popup-font-scale.mjs [firefox]
// Synthetic data only; throwaway profile. Writes $RESULTS_DIR/popup-font-scale.json.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";
import { rowHeightPx } from "../../src/lib/appearance.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/browser/results");
const FIREFOX = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? process.env.FIREFOX_BIN ??
  { win32: "C:/Program Files/Mozilla Firefox/firefox.exe", darwin: "/Applications/Firefox.app/Contents/MacOS/firefox", linux: "firefox" }[process.platform];
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}", UUID = "6f1c2a7e-0b5d-4c3e-9a8f-1d2e3f4a5b6e";
const BASE = `moz-extension://${UUID}/`, PW = "popup font scale master password";
const FONTS = [12, 16, 20], SCALES = [100, 200], WIDTHS = [412, 320];
const SVC = "(typeof Services !== \"undefined\" ? Services : ChromeUtils.importESModule(\"resource://gre/modules/Services.sys.mjs\").Services)";

const ff = await launchFirefox({ firefox: FIREFOX, prefs: { "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }),
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false, "browser.zoom.siteSpecific": false } });
const ev = async (context, fn) => {
  const r = await ff.call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(${fn})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
};
const waitFor = async (ctx, cond, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) { try { if (await ev(ctx, `async () => !!(${cond})`)) return true; } catch { /* loading */ } } return false; };
const send = (ctx, m) => ev(ctx, `async () => browser.runtime.sendMessage(${JSON.stringify(m)})`);
const MEASURE = `async () => {
  const rows = [...document.querySelectorAll("#list .row")];
  const px = (el) => parseFloat(getComputedStyle(el).fontSize);
  const code8 = rows.map((r) => r.querySelector(".code")).find((c) => c && c.textContent.replace(/\\D/g, "").length === 8);
  return {
    platform: document.documentElement.dataset.platform, rows: rows.length,
    nameFont: px(rows[0].querySelector(".name")), codeFont: px(rows[0].querySelector(".code")),
    rowHeights: rows.map((r) => Math.round(r.getBoundingClientRect().height * 10) / 10),
    overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    code8Right: code8 ? Math.round(code8.getBoundingClientRect().right) : null, viewport: innerWidth,
  };
}`;

const result = { startedAt: new Date().toISOString(), firefox: FIREFOX, platform: process.platform, runs: [], problems: [] };
const fail = (m) => { result.problems.push(m); console.log(`FAIL  ${m}`); };
try {
  const s = await ff.call("session.new", { capabilities: {} });
  result.browserVersion = s.capabilities.browserVersion;
  await ff.call("webExtension.install", { extensionData: { type: "path", path: join(root, "src") } });
  const chrome = (await ff.call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0]?.context;
  if (!chrome) throw new Error("privileged chrome scope needed for the text scale");
  const ctx = (await ff.call("browsingContext.create", { type: "tab" })).context;
  const nav = (path) => ff.call("browsingContext.navigate", { context: ctx, url: BASE + path, wait: "complete" });
  await nav("options/options.html");
  let r = await send(ctx, { cmd: "setup", password: PW, confirm: PW });
  if (!r.ok) throw new Error(`setup: ${JSON.stringify(r)}`);
  let rev = (await send(ctx, { cmd: "listAccounts" })).result.revision;
  for (const [i, account] of [{ name: "Example Mail" }, { name: "Ein sehr langer Kontoname für Rechnungswesen und Buchhaltung" }, { name: "Eight digits", digits: 8 }].entries()) {
    r = await send(ctx, { cmd: "addAccount", revision: rev, account: { secret: syntheticSecret(980 + i), ...account } });
    if (!r.ok) throw new Error(`addAccount: ${JSON.stringify(r)}`);
    rev = r.result.revision;
  }
  for (const scale of SCALES) {
    const zoom = `async () => { for (const w of ${SVC}.wm.getEnumerator("navigator:browser")) for (const b of w.gBrowser.browsers) b.browsingContext.textZoom = ${scale / 100}; }`;
    for (const width of WIDTHS) for (const layout of ["android", "desktop"]) {
      const byFont = {};
      for (const fontSize of FONTS) {
        await nav("options/options.html");
        await ev(ctx, `async () => { const { settings = {} } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, fontSize: ${fontSize}, rowHeight: "auto" } }); }`);
        // setViewport is refused for privileged (moz-extension) documents: switch to about:blank first.
        await ff.call("browsingContext.navigate", { context: ctx, url: "about:blank", wait: "complete" });
        await ff.call("browsingContext.setViewport", { context: ctx, viewport: { width, height: 800 } });
        await nav("popup/popup.html");
        if (!(await waitFor(ctx, `document.querySelectorAll("#list .row").length === 3 && document.documentElement.dataset.platform`))) throw new Error(`popup list (${layout} ${fontSize})`);
        await ev(chrome, zoom);
        await ev(ctx, `async () => { document.documentElement.dataset.platform = ${JSON.stringify(layout)}; }`);
        await sleep(150);
        byFont[fontSize] = await ev(ctx, MEASURE);
      }
      result.runs.push({ scale, width, layout, byFont });
      const tag = `scale ${scale}% width ${width} ${layout}`;
      const [a, b, c] = FONTS.map((f) => byFont[f]);
      if (layout === "android") {
        if (!(a.nameFont < b.nameFont && b.nameFont < c.nameFont)) fail(`${tag}: name font does not grow with the setting (${a.nameFont} / ${b.nameFont} / ${c.nameFont})`);
        if (!(a.codeFont <= b.codeFont && b.codeFont <= c.codeFont)) fail(`${tag}: code font shrinks with a larger setting (${a.codeFont} / ${b.codeFont} / ${c.codeFont})`);
        const capPx = (width - 72) / 5.5;
        if (a.codeFont < capPx - 0.5 && !(a.codeFont < b.codeFont)) fail(`${tag}: code font ignores the setting below the cap (${a.codeFont} / ${b.codeFont})`);
        if (!(Math.max(...a.rowHeights) < Math.max(...c.rowHeights))) fail(`${tag}: row height does not grow with the setting`);
        for (const [f, m] of Object.entries(byFont)) {
          if (Math.min(...m.rowHeights) < 48) fail(`${tag} font ${f}: a row is below 48 px (${Math.min(...m.rowHeights)})`);
          if (m.overflowX) fail(`${tag} font ${f}: horizontal scrolling`);
          if (m.code8Right === null || m.code8Right > m.viewport) fail(`${tag} font ${f}: the 8-digit code leaves the viewport (${m.code8Right} > ${m.viewport})`);
        }
        if (scale === 100) { // the 1.1.0 sizes at the default
          if (Math.abs(b.nameFont - 16.8) > 0.1) fail(`${tag}: default name font ${b.nameFont} px, expected 16.8 (1.05 rem)`);
          if (Math.abs(b.codeFont - Math.min(25.6, capPx)) > 0.2) fail(`${tag}: default code font ${b.codeFont} px, expected ${Math.min(25.6, capPx).toFixed(1)}`);
          if (Math.min(...b.rowHeights) < 64) fail(`${tag}: default row below the 1.1.0 minimum of 64 px`);
        }
      } else if (scale === 100) {
        for (const f of FONTS) {
          const m = byFont[f];
          if (m.nameFont !== f) fail(`${tag} font ${f}: desktop name font ${m.nameFont} px, expected ${f}`);
          if (m.rowHeights.some((h) => Math.abs(h - rowHeightPx(f, "auto")) > 0.5)) fail(`${tag} font ${f}: desktop row height ${m.rowHeights[0]}, expected ${rowHeightPx(f, "auto")}`);
        }
      }
      console.log(`INFO  ${tag}: name ${FONTS.map((f) => byFont[f].nameFont).join("/")} px, code ${FONTS.map((f) => byFont[f].codeFont).join("/")} px, rows ${FONTS.map((f) => Math.max(...byFont[f].rowHeights)).join("/")} px`);
    }
  }
} finally {
  await ff.close().catch(() => {});
}
result.verdict = result.runs.length === SCALES.length * WIDTHS.length * 2 && !result.problems.length ? "PASS" : "FAIL";
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "popup-font-scale.json"), JSON.stringify(result, null, 2) + "\n");
console.log(`verdict: ${result.verdict}`);
process.exitCode = result.verdict === "PASS" ? 0 : 1;
