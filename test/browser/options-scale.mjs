// G-13 regression (Android device test 2026-12-04): the settings page at large text and narrow
// screens. Firefox desktop with the Gecko text scale that Firefox for Android sets from the
// Android font size (font.size.systemFontScale; 200 = Android's maximum of 2.0), at narrow CSS
// widths (Android display size makes the CSS viewport narrower). Each width is measured twice:
// - in the Android layout (data-platform="android", CSS only; the Android JS paths run in the
//   emulator check M-scale);
// - in the desktop layout.
// Every tab, the locked view, and the open manual-entry form are measured with
// test/helpers/reflow.mjs.
// Gate (Android layout, 320 CSS px and wider): no horizontal scrolling, nothing past the
// viewport, no clipped control, no hidden horizontal scroller. The desktop layout and 280 px are
// reported only (the desktop page is not a narrow-screen target; its zoom checks are T-5).
//   node test/browser/options-scale.mjs [firefox] [--lang de|en|es|fr|it|nl|pl|pt_BR]
// --lang applies the manual language setting (R1.9) before measuring (default: browser language).
// Synthetic data only; throwaway profile. Writes $RESULTS_DIR/options-scale.json.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { REFLOW, reflowOk } from "../helpers/reflow.mjs";
import { syntheticSecret } from "../helpers/fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "test/browser/results");
const argv = process.argv.slice(2);
const li = argv.indexOf("--lang");
const LANG = li >= 0 ? argv[li + 1] : null;
const FIREFOX = argv.find((a, i) => !a.startsWith("--") && argv[i - 1] !== "--lang") ?? process.env.FIREFOX_BIN ??
  { win32: "C:/Program Files/Mozilla Firefox/firefox.exe", darwin: "/Applications/Firefox.app/Contents/MacOS/firefox", linux: "firefox" }[process.platform];
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}", UUID = "6f1c2a7e-0b5d-4c3e-9a8f-1d2e3f4a5b6c";
const BASE = `moz-extension://${UUID}/`, PW = "options scale master password";
const SCALES = [100, 200], WIDTHS = [412, 360, 320, 280], GATE_MIN_WIDTH = 320;
const SVC = "(typeof Services !== \"undefined\" ? Services : ChromeUtils.importESModule(\"resource://gre/modules/Services.sys.mjs\").Services)";

const ff = await launchFirefox({ firefox: FIREFOX, prefs: { "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }),
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false,
  "browser.zoom.siteSpecific": false } });
const ev = async (context, fn) => {
  const r = await ff.call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(${fn})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
};
const waitFor = async (ctx, cond, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) { try { if (await ev(ctx, `async () => !!(${cond})`)) return true; } catch { /* loading */ } } return false; };
const send = (ctx, m) => ev(ctx, `async () => browser.runtime.sendMessage(${JSON.stringify(m)})`);
const result = { startedAt: new Date().toISOString(), firefox: FIREFOX, platform: process.platform, runs: [] };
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
  for (const [i, n] of ["Example Mail", "Ein sehr langer Kontoname für Rechnungswesen und Buchhaltung", "Git Host"].entries()) {
    r = await send(ctx, { cmd: "addAccount", revision: rev, account: { name: n, url: "accounts.example.org", secret: syntheticSecret(970 + i) } });
    if (!r.ok) throw new Error(`addAccount: ${JSON.stringify(r)}`);
    rev = r.result.revision;
  }
  if (LANG) await ev(ctx, `async () => { const { settings = {} } = await browser.storage.local.get("settings");
    await browser.storage.local.set({ settings: { ...settings, language: ${JSON.stringify(LANG)} } }); }`);
  result.language = LANG ?? "auto";
  for (const scale of SCALES) {
    const zoom = `async () => { for (const w of ${SVC}.wm.getEnumerator("navigator:browser")) for (const b of w.gBrowser.browsers) b.browsingContext.textZoom = ${scale / 100}; }`;
    for (const width of WIDTHS) for (const layout of ["android", "desktop"]) {
      // setViewport is refused for privileged (moz-extension) documents: switch to about:blank first.
      await ff.call("browsingContext.navigate", { context: ctx, url: "about:blank", wait: "complete" });
      await ff.call("browsingContext.setViewport", { context: ctx, viewport: { width, height: 800 } });
      const views = {};
      for (const locked of [true, false]) {
        await send(ctx, locked ? { cmd: "lock" } : { cmd: "unlock", password: PW }).catch(() => {});
        await nav("options/options.html");
        await waitFor(ctx, `document.body.dataset.state === ${JSON.stringify(locked ? "locked" : "unlocked")}`);
        await ev(chrome, zoom); // text-only zoom, as Firefox for Android applies the Android font size
        if (layout === "android") await ev(ctx, `async () => { document.documentElement.dataset.platform = "android"; }`);
        await sleep(150);
        if (locked) { views.locked = await ev(ctx, REFLOW); continue; }
        for (const tab of await ev(ctx, `async () => [...document.querySelectorAll('[role="tab"]')].map((t) => t.id)`)) {
          await ev(ctx, `async () => { document.getElementById(${JSON.stringify(tab)}).click(); document.querySelectorAll("details").forEach((d) => { d.open = true; }); }`);
          await sleep(150);
          views[tab.replace("tab-", "")] = await ev(ctx, REFLOW);
        }
      }
      const ok = Object.values(views).every(reflowOk);
      result.runs.push({ scale, width, layout, ok, gated: layout === "android" && width >= GATE_MIN_WIDTH, views });
      const bad = Object.entries(views).filter(([, v]) => !reflowOk(v)).map(([k, v]) =>
        `${k}: ${[v.overflowX && "page-overflow", ...v.beyond.map((b) => `beyond ${b.el}`), ...v.clipped.map((c) => `clipped ${c.el}`), ...v.scrollers.map((c) => `scroller ${c.el}`)].filter(Boolean).slice(0, 6).join(", ")}`);
      console.log(`${ok ? "PASS" : layout === "android" && width >= GATE_MIN_WIDTH ? "FAIL" : "INFO"}  scale ${scale}% width ${width} ${layout} (body ${views.locked.fontPx}px)${bad.length ? " | " + bad.join(" | ") : ""}`);
    }
  }
} finally {
  await ff.close().catch(() => {});
}
result.verdict = result.runs.length && result.runs.filter((x) => x.gated).every((x) => x.ok) ? "PASS" : "FAIL";
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, LANG ? `options-scale-${LANG}.json` : "options-scale.json"), JSON.stringify(result, null, 2) + "\n");
console.log(`verdict: ${result.verdict}`);
process.exitCode = result.verdict === "PASS" ? 0 : 1;
