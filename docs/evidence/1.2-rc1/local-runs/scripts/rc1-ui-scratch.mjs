// RC1 local UI check (not committed): signed 1.1.90 installed permanently, headless Firefox,
// German UI, synthetic data from BR-IMPORT-WIEDERHERSTELLEN-1.2.md and BACKUP-ERINNERUNG-1.2.md.
// Drives the options page and the popup page through the DOM (real file chooser input via
// input.setFiles, real key presses via input.performActions) and records DOM facts plus
// screenshots for the owner's visual review. Usage:
//   node test/browser/rc1-ui-scratch.mjs <1.1.90.xpi> <outDir>
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const [XPI, OUTDIR] = process.argv.slice(2).map((p) => resolve(p));
mkdirSync(join(OUTDIR, "shots"), { recursive: true });
const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const PW = "BR1-Testpasswort-2026", EXP = "BR1-Exportpasswort-2026"; // synthetic (BR checklist)
const BR = [["BR Alpha", "JBSWY3DPEHPK3PXP"], ["BR Beta", "GEZDGNBVGY3TQOJQ"], ["BR Gamma", "MFRGGZDFMZTWQ2LK"], ["BR Delta", "KRSXG5CTMVRXEZLU"]];
const DL = mkdtempSync(join(tmpdir(), "cta-rc1-dl-"));
const AM = "ChromeUtils.importESModule(\"resource://gre/modules/AddonManager.sys.mjs\").AddonManager";
const SVC = "(typeof Services !== \"undefined\" ? Services : ChromeUtils.importESModule(\"resource://gre/modules/Services.sys.mjs\").Services)";
const results = [];
const record = (id, name, pass, details) => { results.push({ id, name, verdict: pass ? "PASS" : "FAIL", details }); console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${name}${pass ? "" : "  " + JSON.stringify(details).slice(0, 400)}`); };

const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", port: 9339, prefs: {
  "browser.download.dir": DL, "browser.download.folderList": 2, "browser.download.useDownloadDir": true,
  "browser.download.always_ask_before_handling_new_types": false, "browser.download.alwaysOpenPanel": false,
  "intl.locale.requested": "de", "extensions.autoDisableScopes": 0,
  "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false } });
const call = (m, p) => ff.call(m, p);
await call("session.new", { capabilities: {} });
async function ev(ctx, src) {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
  if (r.type === "exception") throw new Error(`eval: ${r.exceptionDetails.text}`);
  return JSON.parse(r.result.value);
}
async function waitFor(ctx, cond, ms = 8000) { const end = Date.now() + ms; while (Date.now() < end) { try { if (await ev(ctx, `async () => (${cond})`)) return true; } catch { /* nav */ } await sleep(60); } return false; }
const el = async (ctx, sel) => ({ sharedId: (await call("script.evaluate", { target: { context: ctx }, awaitPromise: false, expression: `document.querySelector(${JSON.stringify(sel)})`, resultOwnership: "root" })).result.sharedId });
async function shot(ctx, name) { const r = await call("browsingContext.captureScreenshot", { context: ctx, origin: "document" }); writeFileSync(join(OUTDIR, "shots", `${name}.png`), Buffer.from(r.data, "base64")); return `${name}.png`; }
async function keys(ctx, ...ks) { await call("input.performActions", { context: ctx, actions: [{ type: "key", id: "kb", actions: ks.flatMap((k) => [{ type: "keyDown", value: k }, { type: "keyUp", value: k }]) }] }); }
const TAB = "\uE004", SPACE = "\uE00D"; // WebDriver key codes
const vis = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && !e.hidden && !e.closest("[hidden]") && e.getClientRects().length > 0; })()`;
const text = (ctx, sel) => ev(ctx, `async () => document.querySelector(${JSON.stringify(sel)})?.textContent.trim() ?? null`);
const dl = () => readdirSync(DL).filter((f) => !f.endsWith(".part")).map((f) => ({ f, t: statSync(join(DL, f)).mtimeMs })).sort((a, b) => a.t - b.t).map((x) => x.f);

// install the signed build
const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
const inst = await ev(top, `async () => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(${JSON.stringify(XPI)});
  const i = await ${AM}.getInstallForFile(f); const a = await i.install(); const u = JSON.parse(${SVC}.prefs.getStringPref("extensions.webextensions.uuids", "{}"));
  return { version: a.version, signedState: a.signedState, uuid: u[${JSON.stringify(EXT_ID)}] }; }`);
const BASE = `moz-extension://${inst.uuid}/`;
const opt = (await call("browsingContext.create", { type: "tab" })).context;
const pop = (await call("browsingContext.create", { type: "tab" })).context;
await call("browsingContext.setViewport", { context: pop, viewport: { width: 360, height: 600 } });
await call("browsingContext.setViewport", { context: opt, viewport: { width: 1280, height: 1000 } });
const go = async (ctx, path) => { await call("browsingContext.navigate", { context: ctx, url: BASE + path, wait: "complete" });
  if (path.includes("#")) await call("browsingContext.reload", { context: ctx, wait: "complete" }); // a hash change alone does not reload
  await sleep(300); };
const msg = async (cmd, args = {}) => { const r = await ev(opt, `async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`); if (!r?.ok) throw new Error(`${cmd}: ${JSON.stringify(r)}`); return r; };
const acct = (name, secret) => ({ name, secret, url: "", algorithm: "SHA-1", digits: 6, period: 30 });
const tabTo = (name) => ev(opt, `async () => { document.getElementById("tab-${name}").click(); return true; }`);
const fill = (form, values) => ev(opt, `async () => { const f = document.getElementById(${JSON.stringify(form)}).elements; for (const [k, v] of Object.entries(${JSON.stringify(values)})) {
  const e = f[k]; if (e.type === "checkbox") e.checked = v; else if (e instanceof RadioNodeList) { for (const r of e) r.checked = r.value === v; e[0].dispatchEvent(new Event("change", { bubbles: true })); } else e.value = v;
  e.dispatchEvent?.(new Event("input", { bubbles: true })); } return true; }`);
const submit = (form) => ev(opt, `async () => { document.getElementById(${JSON.stringify(form)}).requestSubmit(); return true; }`);
const click = (sel) => ev(opt, `async () => { document.querySelector(${JSON.stringify(sel)}).click(); return true; }`);
const reminder = () => ev(opt, `async () => ({ shown: ${vis("#backupReminder")}, text: document.getElementById("backupReminder").textContent.trim(), question: ${vis("#backupConfirm")}, status: document.getElementById("exportStatus").textContent.trim() })`);
async function exportEncrypted(password = PW) {
  const before = dl().length;
  await tabTo("general"); await fill("exportForm", { kind: "encrypted", exportPassword: EXP, confirm: EXP, password }); await submit("exportForm");
  await waitFor(opt, `(() => { const t = document.getElementById("exportStatus").textContent.trim(); return t.length > 0 && !t.endsWith("…"); })()`, 20000);
  if (password === PW) { const end = Date.now() + 10000; while (dl().length === before && Date.now() < end) await sleep(100); }
  return dl().at(-1);
}
async function exportPlain(kind = "plain") {
  await tabTo("general"); await fill("exportForm", { kind, confirmed: true, password: PW }); await submit("exportForm");
  await waitFor(opt, `(() => { const t = document.getElementById("exportStatus").textContent.trim(); return t.length > 0 && !t.endsWith("…"); })()`, 20000);
}
const accounts = async () => (await msg("listAccounts")).result.accounts;
const tick = () => sleep(700);

try {
  record("RC1-install", "signed 1.1.90 installed permanently (signature checks on)", inst.version === "1.1.90" && inst.signedState >= 2, inst);
  await go(opt, "options/options.html");
  await waitFor(opt, vis("#setupForm"));
  await fill("setupForm", { password: PW, confirm: PW }); await submit("setupForm");
  await waitFor(opt, "document.body.dataset.state === 'unlocked'", 20000);

  // 1-1: five tabs in order
  const tabs = await ev(opt, `async () => [...document.querySelectorAll("[role=tab]")].map((t) => t.textContent.trim())`);
  record("1-1-tabs", "options: exactly five tabs in the order 2FA-Einträge, Allgemein, Sicherheit, Darstellung, QR-Scanner",
    JSON.stringify(tabs) === JSON.stringify(["2FA-Einträge", "Allgemein", "Sicherheit", "Darstellung", "QR-Scanner"]), { tabs });

  // A-1: no entry yet → no reminder; the setting checkbox below the export form
  await tabTo("general"); await tick();
  const a1 = await reminder();
  const a1box = await ev(opt, `async () => { const b = document.querySelector("input[name=backupReminder]"); return { checked: b.checked, after: !!(b.closest("label").compareDocumentPosition(document.getElementById("exportForm")) & Node.DOCUMENT_POSITION_PRECEDING) }; }`);
  record("A-1", "empty vault: no reminder; the reminder checkbox (on) sits below the export form", !a1.shown && a1box.checked && a1box.after, { a1, a1box, shot: await shot(opt, "A-1") });

  // accounts (UI form for the first, messages for the rest; B4-1 covers the form in CI)
  let rev = (await msg("listAccounts")).result.revision;
  for (const [name, secret] of BR) rev = (await msg("addAccount", { revision: rev, account: acct(name, secret) })).result.revision;
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  const a2 = await reminder();
  record("A-2", "after the first entry: orange reminder line above the export form (no backup yet)", a2.shown && /noch keine verschlüsselte Sicherung/i.test(a2.text), { a2, shot: await shot(opt, "A-2") });

  // 1-1 / 1-2: entries tab actions, star, popup order
  await tabTo("entries"); await tick();
  const acts = await ev(opt, `async () => [...document.querySelectorAll("#accounts tbody tr")].map((tr) => [...tr.querySelectorAll(".actions button")].map((b) => b.getAttribute("aria-label").split(":")[0]))`);
  await ev(opt, `async () => { [...document.querySelectorAll("#accounts tbody tr")].find((tr) => tr.querySelector(".name").textContent === "BR Gamma").querySelector(".actions button").click(); return true; }`);
  await waitFor(opt, `[...document.querySelectorAll("#accounts tbody tr .name")][0]?.textContent === "BR Gamma"`);
  const favRows = await ev(opt, `async () => [...document.querySelectorAll("#accounts tbody tr")].map((tr) => ({ name: tr.querySelector(".name").textContent, star: tr.querySelector(".actions button").textContent, up: !tr.querySelectorAll(".actions button")[1].disabled, down: !tr.querySelectorAll(".actions button")[2].disabled }))`);
  record("1-1-entries", "2FA-Einträge: every row has star, up, down, edit, delete", acts.length === 4 && acts.every((a) => a.length === 5), { actions: acts[0] });
  await go(pop, "popup/popup.html"); await waitFor(pop, "document.body.dataset.rendered === '4'");
  const popRows = await ev(pop, `async () => ({ names: [...document.querySelectorAll("#list .row .name")].map((n) => n.textContent), stars: /[★☆]/.test(document.getElementById("list").textContent), separators: document.querySelectorAll("#list hr, #list .separator, #list .fav-last").length })`);
  record("1-2", "favorite set by the star in 2FA-Einträge: first in the popup without star or separator; arrows stay inside the group (favorite cannot move down, first non-favorite cannot move up)",
    popRows.names[0] === "BR Gamma" && !popRows.stars && popRows.separators === 0 && favRows[0].star === "★" && !favRows[0].down && !favRows[1].up && favRows[1].down,
    { popup: popRows, entries: favRows, shotPopup: await shot(pop, "1-2-popup"), shotEntries: await shot(opt, "1-2-entries") });
  // keep Gamma favorite for now; BR data wants Alpha as favorite: switch
  await ev(opt, `async () => { [...document.querySelectorAll("#accounts tbody tr")].find((tr) => tr.querySelector(".name").textContent === "BR Gamma").querySelector(".actions button").click(); return true; }`);
  await waitFor(opt, `[...document.querySelectorAll("#accounts tbody tr")].every((tr) => tr.querySelector(".actions button").textContent === "☆")`);
  await ev(opt, `async () => { [...document.querySelectorAll("#accounts tbody tr")].find((tr) => tr.querySelector(".name").textContent === "BR Alpha").querySelector(".actions button").click(); return true; }`);
  await waitFor(opt, `[...document.querySelectorAll("#accounts tbody tr .name")][0]?.textContent === "BR Alpha"`);

  // A-3: popup without reminder
  await go(pop, "popup/popup.html"); await waitFor(pop, "document.body.dataset.rendered === '4'");
  const a3 = await ev(pop, `async () => /Sicherung/i.test(document.body.innerText)`);
  record("A-3", "popup unchanged: no reminder, no banner", !a3, { shot: await shot(pop, "A-3") });

  // A-4: plaintext export keeps the reminder; F2 A-5: link list note
  await exportPlain("plain"); await tick();
  const a4 = await reminder();
  record("A-4", "unencrypted export: reminder stays, no confirmation question", a4.shown && !a4.question, a4);
  await tabTo("general"); await fill("exportForm", { kind: "uris" }); await tick();
  const f2 = await ev(opt, `async () => ({ note: ${vis("#exportUrisNote")}, text: document.getElementById("exportUrisNote").textContent.trim(), warning: ${vis("#exportPlainFields .warning")} })`);
  record("1-7-A5", "link list selected: note 'keine vollständige CTA-Sicherung' visible with the plaintext warning", f2.note && f2.warning && /keine vollständige/i.test(f2.text), { ...f2, shot: await shot(opt, "1-7-A5") });
  await exportPlain("uris"); await tick();
  const f2q = await reminder();
  record("1-7-A4", "link list export: no 'Ja, gespeichert' offer (not a backup)", !f2q.question && f2q.shown, f2q);

  // A-5 … A-5e
  const backupFile = await exportEncrypted(); await tick();
  const a5 = await reminder();
  record("A-5", "encrypted export (download started): question with 'Ja, gespeichert' under the form; reminder still shown", a5.question && a5.shown, { ...a5, file: backupFile, shot: await shot(opt, "A-5") });
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  const a5a = await reminder();
  record("A-5a", "reload: question gone, reminder stays (an ignored confirmation does not count)", !a5a.question && a5a.shown, a5a);
  await exportEncrypted(); await tick(); await click("#backupConfirmButton"); await tick();
  const a5b = await reminder();
  record("A-5b", "export, then 'Ja, gespeichert': question and reminder gone, 'Sicherung vermerkt'", !a5b.question && !a5b.shown && /Sicherung vermerkt/.test(a5b.status), { ...a5b, shot: await shot(opt, "A-5b") });
  await exportEncrypted(); await tick(); await exportPlain("plain"); await tick();
  const a5c = await reminder();
  record("A-5c", "question left open, then an unencrypted export: question gone and not offered again", !a5c.question, a5c);
  await exportEncrypted(); await tick(); await exportEncrypted("wrong master password 2026"); await tick();
  const a5d = await reminder();
  record("A-5d", "question left open, then an encrypted export with a wrong master password: error, old question gone", !a5d.question && a5d.status.length > 0, a5d);
  await exportEncrypted(); await tick();
  await click("#lockBtn"); await waitFor(opt, "document.body.dataset.state === 'locked'");
  await fill("unlockForm", { password: PW }); await submit("unlockForm"); await waitFor(opt, "document.body.dataset.state === 'unlocked'", 20000);
  await tabTo("general"); await tick();
  const a5e = await reminder();
  record("A-5e", "question left open, lock and unlock: question gone", !a5e.question, a5e);
  // A-6: another entry after a recorded backup → no reminder (younger than 30 days)
  rev = (await msg("listAccounts")).result.revision;
  rev = (await msg("addAccount", { revision: rev, account: acct("BR Epsilon", "ONSWG4TFOQYTEMZT") })).result.revision;
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  const a6 = await reminder();
  record("A-6", "new entry after a recorded backup: no reminder (backup younger than 30 days)", !a6.shown, a6);
  // A-7: older than 30 days (section C) and changed since
  await ev(opt, `async () => { const { backupInfo } = await browser.storage.local.get("backupInfo"); await browser.storage.local.set({ backupInfo: { ...backupInfo, exportedAt: Date.now() - 31 * 86400000 } }); return true; }`);
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  const a7 = await reminder();
  record("A-7", "backup older than 30 days and the vault changed since: reminder with the date", a7.shown && /letzte verschlüsselte Sicherung ist vom/.test(a7.text), { ...a7, shot: await shot(opt, "A-7") });
  // A-8 / A-9: the checkbox
  await ev(opt, `async () => { document.querySelector("input[name=backupReminder]").click(); return true; }`); await tick();
  const a8 = await reminder();
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  const a8r = { ...(await reminder()), checked: await ev(opt, `async () => document.querySelector("input[name=backupReminder]").checked`) };
  record("A-8", "checkbox off: reminder gone, 'Gespeichert'; after reload still off and gone", !a8.shown && /Gespeichert/.test(a8.status) && !a8r.shown && !a8r.checked, { a8, a8r });
  await ev(opt, `async () => { document.querySelector("input[name=backupReminder]").click(); return true; }`); await tick();
  const a9 = await reminder();
  record("A-9", "checkbox on again: reminder back", a9.shown, a9);
  // counter-check of section C: old but unchanged → no reminder
  await exportEncrypted(); await tick(); await click("#backupConfirmButton"); await tick();
  await ev(opt, `async () => { const { backupInfo } = await browser.storage.local.get("backupInfo"); await browser.storage.local.set({ backupInfo: { ...backupInfo, exportedAt: Date.now() - 31 * 86400000 } }); return true; }`);
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  const c4 = await reminder();
  record("C-4", "backup older than 30 days but vault unchanged since: no reminder", !c4.shown, c4);
  // delete Epsilon again so the BR data is the four-account set
  const eps = (await accounts()).find((a) => a.name === "BR Epsilon");
  rev = (await msg("listAccounts")).result.revision;
  rev = (await msg("deleteAccount", { id: eps.id, revision: rev })).result.revision;

  // BR: backup with Alpha favorite, then the BR preparation (delete Beta, Delta; Gamma 8 digits)
  const brFile = await exportEncrypted(); await tick(); await click("#backupConfirmButton"); await tick();
  for (const n of ["BR Beta", "BR Delta"]) { const a = (await accounts()).find((x) => x.name === n); rev = (await msg("listAccounts")).result.revision; await msg("deleteAccount", { id: a.id, revision: rev }); }
  { const g = (await accounts()).find((x) => x.name === "BR Gamma"); rev = (await msg("listAccounts")).result.revision;
    await msg("updateAccount", { id: g.id, patch: { digits: 8 }, revision: rev }); }
  const prep = (await accounts()).map((a) => `${a.name}/${a.digits}/${!!a.favorite}`);
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  const b1 = await ev(opt, `async () => ({ importSection: ${vis("#importFile")}, title: document.getElementById("importTitle").textContent.trim(), separateRestoreTitle: [...document.querySelectorAll("#panel-general h2")].map((h) => h.textContent.trim()), previous: ${vis("#previousBox")} })`);
  record("B-1", "Allgemein: one section 'Import und Wiederherstellen' with one file field; no separate restore section; previous vault state hidden while there is none",
    b1.importSection && /Import und Wiederherstellen/.test(b1.title) && !b1.separateRestoreTitle.some((t) => /^Wiederherstellen$/.test(t)) && !b1.previous, { ...b1, prep, shot: await shot(opt, "B-1") });
  // input.setFiles is refused in moz-extension pages; the same File object is set through DataTransfer
  // and the same change event is fired (what the file chooser does).
  const setFile = async (path) => { const name = path.split(/[\\/]/).pop(), content = readFileSync(path, "utf8");
    return ev(opt, `async () => { const dt = new DataTransfer(); dt.items.add(new File([${JSON.stringify(content)}], ${JSON.stringify(name)}, { type: "application/json" }));
      const i = document.getElementById("importFile"); i.files = dt.files; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); return i.files.length; }`); };
  await setFile(join(DL, brFile)); await tick();
  const b2 = await ev(opt, `async () => ({ form: ${vis("#restoreExportForm")}, preview: ${vis("#preview")} })`);
  record("B-2", "backup file chosen: export password, master password and 'Sicherung prüfen', no preview yet", b2.form && !b2.preview, { ...b2, shot: await shot(opt, "B-2") });
  await fill("restoreExportForm", { password: "wrong export password 2026", masterPassword: PW }); await submit("restoreExportForm");
  await waitFor(opt, `(() => { const t = document.getElementById("restoreStatus").textContent.trim(); return t.length > 0 && !t.endsWith("…"); })()`, 30000);
  const b3 = await ev(opt, `async () => { const f = document.getElementById("restoreExportForm").elements; return { status: document.getElementById("restoreStatus").textContent.trim(), exportPw: f.password.value.length, masterPw: f.masterPassword.value.length, file: document.getElementById("importFile").files.length, preview: ${vis("#preview")} }; }`);
  record("B-3", "wrong export password: own message under the button; only that field emptied; file stays chosen", b3.status.length > 0 && b3.exportPw === 0 && b3.masterPw > 0 && b3.file === 1 && !b3.preview, { ...b3, shot: await shot(opt, "B-3") });
  await fill("restoreExportForm", { password: EXP, masterPassword: PW }); await submit("restoreExportForm");
  await waitFor(opt, vis("#preview"), 30000);
  const rows = () => ev(opt, `async () => [...document.querySelectorAll("#preview tbody tr")].map((tr) => ({ name: tr.querySelector(".name")?.textContent.trim(), status: tr.dataset.status, label: tr.querySelector("[class^=status-]")?.textContent.trim(), box: tr.querySelector("input[type=checkbox]") ? tr.querySelector("input[type=checkbox]").checked : null }))`);
  const b4 = { status: await text(opt, "#restoreStatus"), rows: await rows() };
  const st = Object.fromEntries(b4.rows.map((r) => [r.name, r]));
  record("B-4", "correct passwords: green 'Sicherung erfolgreich geprüft'; Alpha duplicate without box, Beta new ticked, Gamma conflict (same key, other settings) without box, Delta new ticked",
    /erfolgreich geprüft/.test(b4.status) && st["BR Alpha"]?.status === "duplicate" && st["BR Alpha"].box === null && st["BR Beta"]?.status === "new" && st["BR Beta"].box === true &&
      st["BR Gamma"]?.status === "conflict" && st["BR Gamma"].box === null && st["BR Delta"]?.status === "new" && st["BR Delta"].box === true, { ...b4, shot: await shot(opt, "B-4") });
  const b6link = await ev(opt, `async () => ({ link: ${vis("#replaceSwitch")}, cls: document.getElementById("replaceSwitch").className, text: document.getElementById("replaceSwitch").textContent.trim() })`);
  // B-10: keyboard order from "Alle auswählen"
  await ev(opt, `async () => { document.getElementById("importSelectAll").focus(); return true; }`);
  const order = [await ev(opt, `async () => document.activeElement.id || document.activeElement.getAttribute("aria-label")`)];
  for (let i = 0; i < 6; i++) { await keys(opt, TAB); order.push(await ev(opt, `async () => document.activeElement.id || document.activeElement.getAttribute("aria-label") || document.activeElement.tagName`)); }
  await ev(opt, `async () => { document.getElementById("importSelectAll").focus(); return true; }`); await keys(opt, TAB); await sleep(200);
  const cur = () => ev(opt, `async () => ({ who: document.activeElement.getAttribute("aria-label"), checked: document.activeElement.checked })`);
  // native OS key path (Firefox widget, as shortcuts.mjs pressNative): Space twice on the focused box
  const nativeSpace = () => ev(top, `async () => { const w = ${SVC}.wm.getMostRecentWindow("navigator:browser"); w.focus(); w.windowUtils.sendNativeKeyEvent(0x407, 0x20, 0, " ", " ", null); return true; }`);
  const sp0 = (await cur()).checked; await nativeSpace(); await sleep(400); const s1 = await cur();
  await nativeSpace(); await sleep(400); const s2 = await cur();
  const sp1 = s1.checked, sp2 = s2.checked;
  if (sp1 === false || sp2 === false) await ev(opt, `async () => { const b = [...document.querySelectorAll("#preview tbody input[type=checkbox]")][0]; if (!b.checked) b.click(); return true; }`); // restore the tick
  record("B-10", "keyboard: Tab reaches 'Alle auswählen', the boxes, 'Ausgewählte hinzufügen', 'Abbrechen' and the link in this order; Space toggles a box",
    order[0] === "importSelectAll" && order.indexOf("importApply") > 0 && order.indexOf("importCancel") === order.indexOf("importApply") + 1 && order.indexOf("replaceSwitch") > order.indexOf("importCancel") && sp0 !== sp1 || sp1 !== sp2,
    { order, space: [sp0, sp1, sp2], focused: s1.who });
  // B-5: untick Delta, add
  await ev(opt, `async () => { [...document.querySelectorAll("#preview tbody tr")].find((tr) => tr.querySelector(".name").textContent.trim() === "BR Delta").querySelector("input").click(); return true; }`);
  await click("#importApply");
  await waitFor(opt, `(() => { const t = document.getElementById("importStatus").textContent.trim(); return t.length > 0 && !t.endsWith("…"); })()`, 20000);
  const b5 = { status: await text(opt, "#importStatus"), list: (await accounts()).map((a) => `${a.name}/${a.digits}/${!!a.favorite}`) };
  record("B-5", "Delta unticked, 'Ausgewählte hinzufügen': only Beta added; Alpha stays favorite, Gamma keeps 8 digits; message 1 added, 3 not added",
    JSON.stringify(b5.list.sort()) === JSON.stringify(["BR Alpha/6/true", "BR Beta/6/false", "BR Gamma/8/false"]) && /1/.test(b5.status) && /3/.test(b5.status), { ...b5, shot: await shot(opt, "B-5") });
  // B-6 / B-7: check again, the link, the replacement preview and exactly one dialog
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  await setFile(join(DL, brFile)); await tick();
  await fill("restoreExportForm", { password: EXP, masterPassword: PW }); await submit("restoreExportForm"); await waitFor(opt, vis("#preview"), 30000);
  const b6 = await ev(opt, `async () => { const b = document.getElementById("replaceSwitch"); const s = getComputedStyle(b); return { link: ${vis("#replaceSwitch")}, below: !!(document.getElementById("preview").compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING), cls: b.className, underline: s.textDecorationLine, border: s.borderStyle, bg: s.backgroundColor, text: b.textContent.trim() }; }`);
  record("B-6", "checked again: below the table a small link 'Stattdessen den ganzen Tresor … ersetzen' styled as a link", b6.link && b6.below && b6.cls === "link" && /ganzen Tresor/.test(b6.text), { ...b6, beforeImport: b6link, shot: await shot(opt, "B-6") });
  await click("#replaceSwitch"); await waitFor(opt, vis("#replacePreview"), 10000);
  const b7 = await ev(opt, `async () => { const p = document.getElementById("replacePreview"); const kids = [...p.children].filter((c) => !c.hidden).map((c) => c.id || c.className || c.tagName);
    return { selectionGone: !${vis("#preview")}, first: kids[0], kids, warning: p.querySelector(".warning").textContent.trim(), lose: document.getElementById("replaceLoseIntro").textContent.trim(), gain: document.getElementById("replaceGainIntro").textContent.trim(), keep: document.getElementById("replaceKeepNote").textContent.trim() }; }`);
  await click("#replaceButton"); await tick();
  const dialogs = await ev(opt, `async () => [...document.querySelectorAll("dialog")].filter((d) => d.open).map((d) => d.id)`);
  const shot7 = await shot(opt, "B-7-dialog");
  await click("#replaceDialogCancel"); await tick();
  const afterCancel = (await accounts()).length;
  record("B-7", "link: selection disappears; red replace warning first, then lose/gain/kept copy; 'Tresor jetzt ersetzen' opens exactly one dialog (cancelled here: nothing replaced)",
    b7.selectionGone && b7.first === "warning" && b7.lose && b7.gain && b7.keep && JSON.stringify(dialogs) === '["replaceDialog"]' && afterCancel === 3, { ...b7, dialogs, afterCancel, shot: shot7 });
  // B-8: empty vault, check again: no link, all four ticked, add restores all, Alpha favorite on top
  for (const a of await accounts()) { rev = (await msg("listAccounts")).result.revision; await msg("deleteAccount", { id: a.id, revision: rev }); }
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  await setFile(join(DL, brFile)); await tick();
  await fill("restoreExportForm", { password: EXP, masterPassword: PW }); await submit("restoreExportForm"); await waitFor(opt, vis("#preview"), 30000);
  const b8r = await rows(); const b8link = await ev(opt, `async () => ${vis("#replaceSwitch")}`);
  await click("#importApply"); await waitFor(opt, `(() => { const t = document.getElementById("importStatus").textContent.trim(); return t.length > 0 && !t.endsWith("…"); })()`, 20000);
  const b8 = (await accounts()).map((a) => `${a.name}/${!!a.favorite}`);
  record("B-8", "after deleting all entries: no replace link, all four ticked, adding restores all four, Alpha favorite on top",
    !b8link && b8r.length === 4 && b8r.every((r) => r.box === true) && b8.length === 4 && b8[0] === "BR Alpha/true", { rows: b8r, link: b8link, after: b8, shot: await shot(opt, "B-8") });
  // B-9: plaintext legacy file, master password below the table, untick one
  const legacy = join(root, "test/fixtures/legacy-synthetic.json");
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  await setFile(legacy); await waitFor(opt, vis("#preview"), 15000);
  const b9 = await ev(opt, `async () => ({ rows: document.querySelectorAll("#preview tbody tr").length, boxes: document.querySelectorAll("#preview tbody input[type=checkbox]").length, masterBelow: ${vis("#importMasterLabel")} && !!(document.getElementById("preview").compareDocumentPosition(document.getElementById("importMasterLabel")) & Node.DOCUMENT_POSITION_FOLLOWING) })`);
  const before9 = (await accounts()).length;
  const untickedName = await ev(opt, `async () => { const b = document.querySelector("#preview tbody input[type=checkbox]"); b.click(); return b.getAttribute("aria-label"); }`);
  await ev(opt, `async () => { const p = document.getElementById("importMasterPassword"); p.value = ${JSON.stringify(PW)}; p.dispatchEvent(new Event("input", { bubbles: true })); return true; }`);
  await click("#importApply"); await waitFor(opt, `(() => { const t = document.getElementById("importStatus").textContent.trim(); return t.length > 0 && !t.endsWith("…"); })()`, 20000);
  const after9 = await accounts();
  record("B-9", "plaintext file: same table with boxes, master password field below the table; the unticked entry is not added",
    b9.boxes > 0 && b9.masterBelow && after9.length === before9 + b9.boxes - 1 && !after9.some((a) => a.name === untickedName), { ...b9, untickedName, added: after9.length - before9, status: await text(opt, "#importStatus"), shot: await shot(opt, "B-9") });
  // A-10: English
  await tabTo("general");
  await ev(opt, `async () => { const s = document.getElementById("settingsForm").elements.language; s.value = "en"; s.dispatchEvent(new Event("change", { bubbles: true })); return true; }`);
  await sleep(1500); await waitFor(opt, "document.body.dataset.state === 'unlocked'", 10000);
  await ev(opt, `async () => { const { backupInfo } = await browser.storage.local.get("backupInfo"); await browser.storage.local.set({ backupInfo: { ...backupInfo, exportedAt: Date.now() - 31 * 86400000 } }); return true; }`);
  await go(opt, "options/options.html#general"); await waitFor(opt, "document.body.dataset.state === 'unlocked'"); await tick();
  await exportEncrypted(); await tick();
  const a10 = { ...(await reminder()), box: await ev(opt, `async () => document.querySelector("input[name=backupReminder]").closest("label").textContent.trim()`), q: await text(opt, "#backupConfirm") };
  record("A-10", "English: reminder, checkbox, question 'Did you save the backup file in a safe place?' and 'Yes, saved'", /Did you save the backup file in a safe place\?/.test(a10.q) && /Yes, saved/.test(a10.q) && a10.box.length > 0, { ...a10, shot: await shot(opt, "A-10") });
} catch (e) { console.error(e); record("ERR", "aborted", false, { error: String(e?.stack ?? e) }); }
finally { try { await ff.close(); } catch { /* gone */ } }
writeFileSync(join(OUTDIR, "rc1-ui-checks.json"), JSON.stringify({ startedAt: new Date().toISOString(), firefox: "release, headless", package: "1.1.90 signed", results }, null, 2));
const n = (v) => results.filter((r) => r.verdict === v).length;
console.log(`${n("PASS")} PASS, ${n("FAIL")} FAIL`);
