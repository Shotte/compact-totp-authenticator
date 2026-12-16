// SCRATCH (not committed): RC1 section 2 gaps on the reviewed RC1 Chromium package.
// 2-3 five tabs + favorites, 2-4 encrypted and link-list export into a fresh profile, 2-6 no bio switch.
// Usage: node test/chromium/rc1-chromium-scratch.mjs <browser-exe> <extensionDir> <out.json>
import { writeFileSync } from "node:fs";
import { isDeepStrictEqual as same } from "node:util";
import { launchChromium, sleep } from "./cdp.mjs";
import { totp } from "../../src/lib/totp.js";
import { decodeBase32 } from "../../src/lib/base32.js";

const [BROWSER, EXT, OUT] = process.argv.slice(2);
const PW = "Synthetic-RC1-Chromium-2026", EXP = "Synthetic-RC1-Export-2026";
const ACCOUNTS = [
  { name: "RC1 Alpha", secret: "JBSWY3DPEHPK3PXP", algorithm: "SHA-1", digits: 6, period: 30 },
  { name: "RC1 Bravo", secret: "GEZDGNBVGY3TQOJQ", algorithm: "SHA-1", digits: 6, period: 30 },
  { name: "RC1 Charlie", secret: "MFRGGZDFMZTWQ2LK", algorithm: "SHA-1", digits: 6, period: 30 },
];
const checks = [];
const record = (id, name, pass, details) => { checks.push({ id, name, verdict: pass ? "PASS" : "FAIL", details }); console.log(pass ? "PASS" : "FAIL", id, JSON.stringify(details).slice(0, 300)); };
let br, opt;
const msg = async (cmd, args = {}) => opt.ev(`browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`);
const ok = async (cmd, args) => { const r = await msg(cmd, args); if (!r?.ok) throw new Error(`${cmd}: ${JSON.stringify(r)}`); return r.result; };
async function start() {
  // local Edge 159: Extensions.loadUnpacked over the pipe never answers; port mode with
  // --load-extension works, but cdp.mjs then guesses a built-in extension's id, so find ours.
  const edge = /msedge/i.test(BROWSER);
  br = await launchChromium({ browser: BROWSER, extensionDir: EXT, port: edge });
  let id = br.extensionId;
  if (edge) {
    await sleep(3000);
    for (const t of (await br.targets()).filter((x) => x.url.endsWith("/background.js"))) {
      const host = new URL(t.url).host;
      const s = await br.attach((await br.cdp("Target.createTarget", { url: `chrome-extension://${host}/manifest.json` })).targetId);
      await sleep(500);
      if (/Compact TOTP|__MSG_extName__/.test(await br.evaluate(s, "document.body.textContent").catch(() => ""))) id = host;
    }
  }
  for (let i = 0; i < 20; i++) {
    const { targetId } = await br.cdp("Target.createTarget", { url: `chrome-extension://${id}/options/options.html` });
    const sessionId = await br.attach(targetId);
    await sleep(800);
    opt = { targetId, sessionId, ev: (e) => br.evaluate(sessionId, e) };
    if (await opt.ev("typeof browser !== 'undefined' && !!browser.runtime?.id").catch(() => false)) return;
    await sleep(500);
  }
  throw new Error("options page not available");
}
async function popupRows() {
  const before = new Set((await br.targets()).map((t) => t.targetId));
  await opt.ev("browser.windows.getCurrent().then((w) => browser.windows.update(w.id, { focused: true }).then(() => browser.action.openPopup({ windowId: w.id }))).then(() => true)");
  for (let i = 0; i < 50; i++) {
    const t = (await br.targets()).find((x) => !before.has(x.targetId) && x.url.endsWith("/popup/popup.html"));
    if (t) {
      const s = await br.attach(t.targetId);
      for (let j = 0; j < 50; j++) {
        const rows = await br.evaluate(s, `[...document.querySelectorAll(".row")].map((r) => r.textContent)`).catch(() => []);
        if (rows.length === 3) { await br.cdp("Target.closeTarget", { targetId: t.targetId }).catch(() => {}); return rows; }
        await sleep(100);
      }
      return [];
    }
    await sleep(100);
  }
  return null;
}
async function codesMatch() {
  const plain = JSON.parse((await ok("exportVault", { kind: "plain", password: PW, confirmed: true })).text).accounts;
  const codes = (await ok("getCodes")).codes, l = (await ok("listAccounts")).accounts, bad = [];
  for (const c of codes) {
    const a = l.find((x) => x.id === c.id), src = ACCOUNTS.find((x) => x.name === a?.name);
    const want = src && (await totp(decodeBase32(src.secret), { time: c.validUntil - 1, period: a.period, digits: a.digits, algorithm: a.algorithm })).code;
    if (!src || want !== c.code) bad.push(a?.name ?? c.id);
  }
  return { count: codes.length, bad, plain };
}
const params = (a) => ({ name: a.name, secret: a.secret, algorithm: a.algorithm, digits: a.digits, period: a.period });
try {
  await start();
  const version = await opt.ev("browser.runtime.getManifest().version");
  await ok("setup", { password: PW, confirm: PW });
  let rev = (await ok("listAccounts")).revision;
  for (const account of ACCOUNTS) rev = (await ok("addAccount", { revision: rev, account })).revision;
  const ids = (await ok("listAccounts")).accounts.map((a) => a.id);
  rev = (await ok("setFavorite", { id: ids[2], favorite: true, revision: rev })).revision;
  await opt.ev("location.reload(), true"); await sleep(1500);
  const ui = await opt.ev(`(() => ({ tabs: [...document.querySelectorAll('[role="tab"]')].map((t) => t.id + ":" + t.textContent.trim()),
    stars: [...document.querySelectorAll("#panel-entries button[aria-pressed]")].map((b) => b.getAttribute("aria-pressed")),
    bioHidden: document.getElementById("bioSetting").hidden && getComputedStyle(document.getElementById("bioSetting")).display === "none",
    bioVisibleAnywhere: [...document.querySelectorAll("#bioEnabled")].some((e) => e.offsetParent !== null) }))()`);
  const rows = await popupRows();
  record("2-3", "five tabs in order; star only in the entries tab; favorite first in the popup without star",
    same(ui.tabs.map((t) => t.split(":")[0]), ["tab-entries", "tab-general", "tab-security", "tab-appearance", "tab-scanner"]) &&
      ui.stars.filter((x) => x === "true").length === 1 && rows?.length === 3 && rows[0].includes("RC1 Charlie") && !rows.some((r) => /[★☆]/.test(r)),
    { version, tabs: ui.tabs, stars: ui.stars, popupRows: rows });
  record("2-6", "no biometric switch on Chromium (security tab)", ui.bioHidden && !ui.bioVisibleAnywhere, { bioHidden: ui.bioHidden, bioVisibleAnywhere: ui.bioVisibleAnywhere });
  const enc = (await ok("exportVault", { kind: "encrypted", password: PW, exportPassword: EXP, confirm: EXP })).text;
  const uris = (await ok("exportVault", { kind: "uris", password: PW, confirmed: true })).text;
  await br.close();
  // fresh profile 1: encrypted backup
  await start();
  await ok("setup", { password: PW, confirm: PW });
  await ok("importExport", { text: enc, password: EXP, masterPassword: PW });
  const e = await codesMatch();
  const favAfter = (await ok("listAccounts")).accounts.filter((a) => a.favorite).map((a) => a.name);
  await br.close();
  // fresh profile 2: link list
  await start();
  await ok("setup", { password: PW, confirm: PW });
  const p = await ok("importPreview", { text: uris });
  const applied = await msg("importApply", { revision: p.revision, fileHash: p.fileHash, text: uris, masterPassword: PW, names: {} });
  const u = await codesMatch();
  const sorted = (l) => l.map(params).sort((x, y) => x.name.localeCompare(y.name));
  record("2-4", "encrypted export and link list each imported into a fresh profile: 3/3 accounts identical, codes equal RFC 6238",
    e.count === 3 && !e.bad.length && same(sorted(e.plain), sorted(ACCOUNTS)) && same(favAfter, ["RC1 Charlie"]) &&
      applied.ok && u.count === 3 && !u.bad.length && same(sorted(u.plain), sorted(ACCOUNTS)),
    { encrypted: { count: e.count, bad: e.bad, favorites: favAfter }, linkList: { lines: uris.trim().split(/\r?\n/).length, applied: applied.ok, count: u.count, bad: u.bad } });
} catch (err) {
  console.error(err); checks.push({ id: "ERR", verdict: "FAIL", details: { error: String(err?.stack ?? err) } });
} finally {
  try { await br?.close(); } catch { /* gone */ }
  writeFileSync(OUT, JSON.stringify({ browser: BROWSER, extensionDir: EXT, at: new Date().toISOString(), checks }, null, 2));
}
