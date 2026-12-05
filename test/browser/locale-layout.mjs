// B-5 / R1.7: layout check of every bundled locale (Firefox, BiDi). For each language the
// manual language setting is applied, then these views are measured:
// - the popup: locked, unlocked with long account names, and the scan chooser, at the desktop
//   width and as the Android layout (data-platform="android", 360 and 320 px; an approximation
//   of the device);
// - the options page with each tab at 1024, 414 and 360 px.
// Reported per view:
// - horizontal page overflow;
// - elements whose text is clipped (scrollWidth > clientWidth with hidden overflow);
// - elements reaching past the viewport.
// German is the approved, device-tested baseline. A finding in another language that German
// does not have is a candidate for review, not an automatic failure.
//   node test/browser/locale-layout.mjs [firefox]
// Synthetic data only; throwaway profile. Writes $RESULTS_DIR/locale-layout.json.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { LOCALES } from "../../src/lib/i18n.js";
import { syntheticSecret } from "../helpers/fixtures.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = process.env.RESULTS_DIR ? resolve(process.env.RESULTS_DIR) : join(root, "docs/evidence/1.1-c");
const FIREFOX = process.argv[2] ?? process.env.FIREFOX_BIN ??
  { win32: "C:/Program Files/Mozilla Firefox/firefox.exe", darwin: "/Applications/Firefox.app/Contents/MacOS/firefox", linux: "firefox" }[process.platform];
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}", UUID = "6f1c2a7e-0b5d-4c3e-9a8f-1d2e3f4a5b6c";
const BASE = `moz-extension://${UUID}/`, PW = "locale layout master password";
const ff = await launchFirefox({ firefox: FIREFOX, prefs: { "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }),
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false } });
const ev = async (context, fn) => {
  const r = await ff.call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(${fn})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
};
const waitFor = async (ctx, cond, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) { try { if (await ev(ctx, `async () => !!(${cond})`)) return true; } catch { /* loading */ } } return false; };
const send = (ctx, m) => ev(ctx, `async () => browser.runtime.sendMessage(${JSON.stringify(m)})`);
// Measurement inside the page: visible elements with their own text.
const MEASURE = `async () => {
  const vw = innerWidth, out = { overflowX: document.scrollingElement.scrollWidth - vw, clipped: [], beyond: [] };
  const name = (el) => el.dataset.i18n || el.closest("[data-i18n]")?.dataset.i18n || el.id || el.className || el.tagName;
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || el.closest("[hidden]") || getComputedStyle(el).visibility === "hidden") continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const cs = getComputedStyle(el), text = el.textContent.trim().slice(0, 60);
    if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== "visible") out.clipped.push({ key: name(el), text, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth });
    if (r.right > vw + 1) out.beyond.push({ key: name(el), text, right: Math.round(r.right), viewport: vw });
  }
  return out;
}`;

const result = { startedAt: new Date().toISOString(), firefox: FIREFOX, platform: process.platform, locales: {} };
try {
  const s = await ff.call("session.new", { capabilities: {} });
  result.browserVersion = s.capabilities.browserVersion;
  await ff.call("webExtension.install", { extensionData: { type: "path", path: join(root, "src") } });
  const opt = (await ff.call("browsingContext.create", { type: "tab" })).context;
  const pop = (await ff.call("browsingContext.create", { type: "tab" })).context;
  const nav = (ctx, path) => ff.call("browsingContext.navigate", { context: ctx, url: BASE + path, wait: "complete" });
  // setViewport is refused for privileged (moz-extension) documents: switch to about:blank first.
  const viewport = async (ctx, width, height = 700) => {
    await ff.call("browsingContext.navigate", { context: ctx, url: "about:blank", wait: "complete" });
    await ff.call("browsingContext.setViewport", { context: ctx, viewport: { width, height } });
  };
  await nav(opt, "options/options.html");
  let r = await send(opt, { cmd: "setup", password: PW, confirm: PW });
  if (!r.ok) throw new Error(`setup: ${JSON.stringify(r)}`);
  let rev = (await send(opt, { cmd: "listAccounts" })).result.revision;
  for (const [i, n] of ["Kurz", "Ein sehr langer Kontoname zur Prüfung der Zeilenumbrüche in der Liste", "Mittel"].entries()) {
    r = await send(opt, { cmd: "addAccount", revision: rev, account: { name: n, url: "accounts.example.org", secret: syntheticSecret(960 + i) } });
    if (!r.ok) throw new Error(`addAccount: ${JSON.stringify(r)}`);
    rev = r.result.revision;
  }
  const TABS = await ev(opt, `async () => [...document.querySelectorAll('[role="tab"]')].map((t) => t.id)`);
  for (const lang of LOCALES) {
    await ev(opt, `async () => { const { settings = {} } = await browser.storage.local.get("settings");
      await browser.storage.local.set({ settings: { ...settings, language: ${JSON.stringify(lang)}, scanMethod: "ask" } }); }`);
    const views = {};
    for (const [label, android, width] of [["popup-desktop", false, 300], ["popup-android-360", true, 360], ["popup-android-320", true, 320]]) {
      await viewport(pop, width, 640);
      await send(opt, { cmd: "lock" });
      await nav(pop, "popup/popup.html");
      if (android) await ev(pop, `async () => { document.documentElement.dataset.platform = "android"; }`);
      await waitFor(pop, `document.documentElement.lang === ${JSON.stringify(lang.replace("_", "-"))} && !document.getElementById("locked").hidden`);
      views[`${label}-locked`] = await ev(pop, MEASURE);
      await send(opt, { cmd: "unlock", password: PW });
      await nav(pop, "popup/popup.html");
      if (android) await ev(pop, `async () => { document.documentElement.dataset.platform = "android"; }`);
      await waitFor(pop, `document.body.dataset.rendered === "3"`);
      views[`${label}-list`] = await ev(pop, MEASURE);
      await ev(pop, `async () => { document.getElementById("scan").click(); }`);
      await waitFor(pop, `!document.getElementById("scanChooser").hidden`);
      views[`${label}-chooser`] = await ev(pop, MEASURE);
    }
    for (const width of [1024, 414, 360]) {
      await viewport(opt, width, 800);
      await nav(opt, "options/options.html");
      await waitFor(opt, `document.documentElement.lang === ${JSON.stringify(lang.replace("_", "-"))} && document.body.dataset.state === "unlocked"`);
      for (const tab of TABS) {
        await ev(opt, `async () => { document.getElementById(${JSON.stringify(tab)}).click(); }`);
        await sleep(150);
        views[`options-${width}-${tab.replace("tab-", "")}`] = await ev(opt, MEASURE);
      }
    }
    result.locales[lang] = views;
    const n = Object.values(views).reduce((a, v) => a + (v.overflowX > 0 ? 1 : 0) + v.clipped.length + v.beyond.length, 0);
    console.log(`${lang}: ${Object.keys(views).length} views, ${n} finding(s)`);
  }
} finally {
  await ff.close().catch(() => {});
}
// Findings that German (the approved baseline) does not have, per view and key.
const sig = (v) => new Set([...(v.overflowX > 0 ? ["page-overflow"] : []), ...v.clipped.map((c) => `clipped:${c.key}`), ...v.beyond.map((b) => `beyond:${b.key}`)]);
result.beyondGerman = {};
for (const [lang, views] of Object.entries(result.locales)) {
  if (lang === "de") continue;
  const extra = [];
  for (const [view, v] of Object.entries(views)) for (const f of sig(v)) if (!sig(result.locales.de?.[view] ?? { overflowX: 0, clipped: [], beyond: [] }).has(f)) extra.push(`${view} ${f}`);
  result.beyondGerman[lang] = extra;
}
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, `locale-layout-${process.platform}.json`), JSON.stringify(result, null, 2) + "\n");
for (const [lang, extra] of Object.entries(result.beyondGerman)) console.log(`${lang}: ${extra.length} finding(s) beyond German${extra.length ? ": " + extra.join("; ") : ""}`);
