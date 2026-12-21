// #94 candidate check: the revised strings in the signed candidate's real UI, all 8 locales.
// Usage (headless, from the candidate checkout): node <this> <xpi> <checkout> <outDir>
// - changePreviousText (Security tab, shown when a previous vault state exists)
// - vaultDamaged (options page message after unlocking a destroyed vault)
// - pt_BR autoLock label
// Each quoted label in the message must equal the label rendered by its real control.
// Synthetic data only; throwaway profile. Screenshots for en and de.
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const [XPI, CO, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const imp = (p) => import(pathToFileURL(join(CO, p)).href);
const { launchFirefox, sleep } = await imp("test/browser/bidi.mjs");
const { LOCALES } = await imp("src/lib/i18n.js");
const { syntheticSecret } = await imp("test/helpers/fixtures.mjs");
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}", UUID = "0c9f4e1a-94a4-4b1e-8c55-121a90000094";
const BASE = `moz-extension://${UUID}/`, PW = "l10n candidate master password", EXP = "l10n candidate export password";
const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", prefs: { "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }),
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false } });
const ev = async (context, fn) => {
  const r = await ff.call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(${fn})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
};
const waitFor = async (ctx, cond, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) { try { if (await ev(ctx, `async () => !!(${cond})`)) return true; } catch { /* loading */ } } return false; };
const send = async (ctx, m) => { const r = await ev(ctx, `async () => browser.runtime.sendMessage(${JSON.stringify(m)})`); if (!r?.ok) throw new Error(`${m.cmd}: ${JSON.stringify(r)}`); return r.result; };
const nav = (ctx, path) => ff.call("browsingContext.navigate", { context: ctx, url: path.startsWith("about:") ? path : BASE + path, wait: "complete" });
const shot = async (ctx, name) => { const r = await ff.call("browsingContext.captureScreenshot", { context: ctx, origin: "document" }); writeFileSync(join(OUT, name), Buffer.from(r.data, "base64")); };
const msgs = (l) => JSON.parse(readFileSync(join(CO, "src/_locales", l, "messages.json"), "utf8"));
const quoted = (s) => [...s.matchAll(/[“„«‘"]\s?([^”“«»"‘’]+?)\s?[”“»’"]/g)].map((m) => m[1].trim());
const LABEL_KEYS = ["previousRestore", "previousTitle", "tabGeneral", "importTitle", "replaceCheck", "importApply"];

const out = { startedAt: new Date().toISOString(), xpi: XPI, locales: {} };
try {
  const s = await ff.call("session.new", { capabilities: {} });
  out.browserVersion = s.capabilities.browserVersion;
  out.install = await ff.call("webExtension.install", { extensionData: { type: "archivePath", path: XPI } });
  const opt = (await ff.call("browsingContext.create", { type: "tab" })).context;
  await ff.call("browsingContext.setViewport", { context: opt, viewport: { width: 1024, height: 900 } });
  await nav(opt, "options/options.html");
  await waitFor(opt, "document.body.dataset.locked === 'setup'");
  out.manifest = await ev(opt, `async () => { const m = browser.runtime.getManifest(); return { version: m.version, id: m.browser_specific_settings?.gecko?.id }; }`);
  await send(opt, { cmd: "setup", password: PW, confirm: PW });
  let rev = (await send(opt, { cmd: "listAccounts" })).revision;
  rev = (await send(opt, { cmd: "addAccount", revision: rev, account: { name: "Synthetic 94", url: "l10n.example.org", secret: syntheticSecret(940) } })).revision;
  // A previous vault state: export encrypted, then replace from that backup.
  const exported = await send(opt, { cmd: "exportVault", kind: "encrypted", password: PW, exportPassword: EXP, confirm: EXP });
  const p = await send(opt, { cmd: "replacePreview", text: exported.text, password: EXP, masterPassword: PW });
  await send(opt, p.token ? { cmd: "replaceApply", token: p.token } : { cmd: "replaceApply", revision: p.revision, fileHash: p.fileHash, text: exported.text, password: EXP, masterPassword: PW, confirmed: true });
  out.previous = await send(opt, { cmd: "previousStatus" });
  const saved = await ev(opt, `async () => browser.storage.local.get(null)`);

  for (const lang of LOCALES) {
    const m = msgs(lang), r = { checks: {} };
    await ev(opt, `async () => { const { settings = {} } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, language: ${JSON.stringify(lang)} } }); }`);
    await ev(opt, `async () => { await browser.storage.local.clear(); return true; }`).catch(() => {});
    await ev(opt, `async () => { await browser.storage.local.set(${JSON.stringify(saved)}); const { settings = {} } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, language: ${JSON.stringify(lang)} } }); return true; }`);
    await send(opt, { cmd: "unlock", password: PW });
    await nav(opt, "about:blank"); await nav(opt, "options/options.html");
    await waitFor(opt, `document.documentElement.lang === ${JSON.stringify(lang.replace("_", "-"))} && document.body.dataset.state === "unlocked"`);
    const labels = await ev(opt, `async () => Object.fromEntries(${JSON.stringify(LABEL_KEYS)}.map((k) => [k, document.querySelector('[data-i18n="' + k + '"]')?.textContent.trim() ?? null]))`);
    // changePreviousText in the Security tab
    await ev(opt, `async () => { document.getElementById("tab-security").click(); }`);
    await waitFor(opt, `!document.getElementById("changePrevious").hidden`);
    const cp = await ev(opt, `async () => { const e = document.getElementById("changePreviousText"), b = e.getBoundingClientRect(); return { text: e.textContent, visible: b.width > 0 && b.height > 0 && !e.closest("[hidden]"), clipped: e.scrollWidth > e.clientWidth + 1 }; }`);
    const cpPrefix = m.changePreviousText.message.split("$WHEN$")[0];
    const cpQuotes = quoted(cp.text);
    r.checks.changePreviousText = { visible: cp.visible, clipped: cp.clipped, matchesMessage: cp.text.startsWith(cpPrefix) && !cp.text.includes("$"),
      quotes: cpQuotes, quotesAreRealLabels: cpQuotes.every((q) => Object.values(labels).includes(q)) && ["previousRestore", "previousTitle", "tabGeneral"].every((k) => cp.text.includes(labels[k])) };
    if (["en", "de"].includes(lang)) await shot(opt, `changePrevious-${lang}.png`);
    // vaultDamaged: destroy the vault header, unlock on the options page
    await send(opt, { cmd: "lock" });
    await ev(opt, `async () => { await browser.storage.local.set({ vault: { garbage: true } }); return true; }`);
    await nav(opt, "about:blank"); await nav(opt, "options/options.html");
    await waitFor(opt, "document.body.dataset.locked === 'unlock'");
    await ev(opt, `async () => { const f = document.getElementById("unlockForm"); f.elements.password.value = ${JSON.stringify(PW)}; f.requestSubmit(); return true; }`);
    const want = m.vaultDamaged.message;
    const shown = await waitFor(opt, `document.getElementById("message").textContent === ${JSON.stringify(want)}`);
    const vd = await ev(opt, `async () => { const e = document.getElementById("message"), b = e.getBoundingClientRect(); return { visible: b.width > 0 && b.height > 0, clipped: e.scrollWidth > e.clientWidth + 1 }; }`);
    const vdQuotes = quoted(want);
    r.checks.vaultDamaged = { shownExactly: shown, ...vd, quotes: vdQuotes,
      quotesAreRealLabels: vdQuotes.every((q) => Object.values(labels).includes(q)) && ["importTitle", "tabGeneral", "replaceCheck", "importApply"].every((k) => want.includes(labels[k])) };
    if (["en", "de"].includes(lang)) await shot(opt, `vaultDamaged-${lang}.png`);
    await ev(opt, `async () => { await browser.storage.local.clear(); await browser.storage.local.set(${JSON.stringify(saved)}); return true; }`);
    if (lang === "pt_BR") {
      await ev(opt, `async () => { const { settings = {} } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, language: "pt_BR" } }); return true; }`);
      await send(opt, { cmd: "unlock", password: PW });
      await nav(opt, "about:blank"); await nav(opt, "options/options.html");
      await waitFor(opt, `document.body.dataset.state === "unlocked"`);
      await waitFor(opt, `document.documentElement.lang === "pt-BR"`);
      const al = await ev(opt, `async () => document.querySelector('[data-i18n="autoLock"]')?.textContent ?? null`);
      r.checks.autoLock = { text: al, matchesMessage: al === m.autoLock.message, saysAutomatic: /autom[aá]tic/i.test(al ?? "") };
    }
    r.labels = labels;
    const flat = Object.values(r.checks).flatMap((c) => Object.entries(c).filter(([k]) => !["quotes", "text", "clipped"].includes(k)).map(([, v]) => v));
    r.verdict = flat.every((v) => v === true) && !r.checks.changePreviousText.clipped && !r.checks.vaultDamaged.clipped ? "PASS" : "FAIL";
    out.locales[lang] = r;
    console.log(`${r.verdict}  ${lang}`, JSON.stringify(r.checks));
  }
} catch (e) { out.error = String(e?.stack ?? e); console.error(e); }
finally { await ff.close().catch(() => {}); }
out.finishedAt = new Date().toISOString();
writeFileSync(join(OUT, "l10n94-candidate.json"), JSON.stringify(out, null, 2));
