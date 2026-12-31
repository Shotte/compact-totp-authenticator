// Shared vault (#193) between real Firefox and real Chrome or Edge, over HTTPS (self-signed, only for this
// test). Synthetic data only.
//   node test/chromium/shared-vault-chromium.mjs [browser.exe]     in-memory WebDAV server
//   CTA_DAV=http://localhost:8080 CTA_DAV_USER=… CTA_DAV_PASSWORD=…    a real, disposable Nextcloud
//   CTA_PROMPT="command"   uses the unchanged package and runs the command to accept the browser's own permission
//                          prompt (CTA_PROMPT_DENY: to refuse it). Without it a TEST-ONLY copy of the package has
//                          access to localhost from the start; the checks of the prompt are then not_tested.
//   CTA_EXTERNAL="dir:dir"  (Linux, with CTA_PROMPT) where the browser looks for external extensions: the package is
//                          installed as a CRX, so a restart and the update are ordinary ones. An extension loaded
//                          through DevTools is installed anew at every start and loses what the user granted.
//   CTA_OLD=<dir>          a released Chromium package: also checks the update from it
// build:targets chromium first. The HTTPS end point lives here, so it can cut or hold a request.
import { request as httpRequest } from "node:http";
import { execSync, execFileSync } from "node:child_process";
import { createHash, generateKeyPairSync } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox } from "../browser/bidi.mjs";
import { launchChromium, sleep } from "./cdp.mjs";
import { fakeWebdav } from "../helpers/fake-webdav.mjs";
import { httpsServer } from "../helpers/https-server.mjs";
import { deriveRaw } from "../../src/lib/kdf.js";
import { FILE_NAME } from "../../src/lib/webdav.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const BROWSER = process.argv[2] ?? process.env.CHROMIUM_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const FIREFOX = process.env.FIREFOX_BIN ?? { win32: "C:/Program Files/Mozilla Firefox/firefox.exe" }[process.platform] ?? "firefox";
const DAV = process.env.CTA_DAV, USER = process.env.CTA_DAV_USER ?? "tester", APP = process.env.CTA_DAV_PASSWORD ?? "synthetic-app-password";
const PROMPT = process.env.CTA_PROMPT, DENY = process.env.CTA_PROMPT_DENY, OUT = process.env.RESULTS_DIR;
const SHARED = "synthetic-shared-193", LF = "synthetic-local-193-f", LC = "synthetic-local-193-c";
const PACKAGE = join(ROOT, "dist/targets/chromium"), B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const account = (n, name = `Example ${n}`) => ({ name, url: "", secret: "CTASYNTH" + "ETICQX" + B32[n].repeat(2) }); // distinct: searched for in the whole profile
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const results = [];
const record = (id, name, verdict, detail = "") => { results.push(verdict); console.log(`${verdict} ${id} ${name}${verdict === "PASS" ? "" : ` ${JSON.stringify(detail)}`}`); };
const step = async (id, name, fn) => { try { const d = await fn(); record(id, name, d === true ? "PASS" : "FAIL", d); } catch (e) { record(id, name, "FAIL", e.message); } };

// The end point. log: method, browser, status, own file or not; never a header or a body.
const fake = fakeWebdav({ user: USER, password: APP, now: Date.now });
const log = [];
let cut = false, beforePut = null, afterPut = null; // hooks for one write of the Chromium device to the shared file
const server = await httpsServer(async (req, res) => {
  const chromium = /Chrome\//.test(req.headers["user-agent"] ?? "");
  if (cut && chromium) { req.socket.destroy(); return; }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks), file = req.url.endsWith(FILE_NAME), put = chromium && file && req.method === "PUT";
  if (put && beforePut) { const f = beforePut; beforePut = null; await f(); }
  const answer = async (status, headers, text) => {
    log.push({ method: req.method, chromium, file, status });
    if (put && afterPut) { const f = afterPut; afterPut = null; await f(); }
    if (!res.destroyed) res.writeHead(status, headers).end(text);
  };
  if (!DAV) { const r = fake.handle(req.method, `https://${req.headers.host}${req.url}`, req.headers, body.toString()); await answer(r.status, r.headers, r.body); return; }
  const up = httpRequest(new URL(req.url, DAV), { method: req.method, headers: { ...req.headers, host: new URL(DAV).host } }, async (r) => {
    const parts = []; for await (const c of r) parts.push(c);
    await answer(r.statusCode, r.headers, Buffer.concat(parts));
  });
  up.on("error", () => res.destroy());
  up.end(body);
});
const ADDRESS = `https://localhost:${server.address().port}`;
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"; // this process only: the certificate above
const mine = () => log.filter((l) => l.chromium);

// What both devices can do, given a way to evaluate in their settings page.
function device(ev) {
  const d = {
    ev, until: async (cond, ms = 25_000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) { if (await ev(`async () => !!(${cond})`).catch(() => false)) return true; } return false; },
    send: (cmd, args = {}) => ev(`async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`),
    ok: async (cmd, args) => { const r = await d.send(cmd, args); if (!r?.ok) throw new Error(`${cmd}: ${r?.error} ${r?.reason}`); return r.result; },
    names: async () => (await d.ok("listAccounts")).accounts.map((a) => a.name).sort(),
    add: async (a) => d.ok("addAccount", { account: a, revision: (await d.ok("listAccounts")).revision }),
    rename: async (from, to) => { const { accounts, revision } = await d.ok("listAccounts"); return d.ok("updateAccount", { id: accounts.find((a) => a.name === from).id, patch: { name: to }, revision }); },
    // Opened again until the change is there: opening CTA during a sync starts no other one.
    gets: async (name, ms = 25_000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(400)) { if ((await d.names()).includes(name)) return true; await d.ok("syncWake"); } return { missing: name, has: await d.names(), status: await d.ok("syncInfo") }; },
    fill: (values) => ev(`async () => { const e = document.getElementById("syncForm").elements; for (const [k, v] of Object.entries(${JSON.stringify(values)})) e[k].value = v; }`),
    text: (id) => ev(`async () => document.getElementById("${id}").innerText`),
  };
  return d;
}

async function firefox() {
  const ff = await launchFirefox({ firefox: FIREFOX, port: 9371, prefs: { "extensions.webextOptionalPermissionPrompts": false, "intl.locale.requested": "en-US" } });
  const { call } = ff;
  await call("session.new", { capabilities: { alwaysMatch: { acceptInsecureCerts: true } } });
  const { extension } = await call("webExtension.install", { extensionData: { type: "path", path: join(ROOT, "src") } });
  const evaluate = async (context, src) => { const r = await call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
    if (r.type === "exception") throw new Error(r.exceptionDetails.text); return JSON.parse(r.result.value); };
  const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
  const uuid = await evaluate(top, `async () => JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids"))[${JSON.stringify(extension)}]`);
  const { context } = await call("browsingContext.create", { type: "tab" });
  const d = device((src) => evaluate(context, src));
  let n = 0;
  return Object.assign(d, { close: () => ff.close(),
    open: async () => { await call("browsingContext.navigate", { context, url: `moz-extension://${uuid}/options/options.html?${++n}#vault`, wait: "complete" }); await d.until(`!!document.body.dataset.state`); },
    click: async (sel) => { // a real pointer click: permissions.request() needs a user gesture
      await d.ev(`async () => document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: "center" })`);
      const r = await call("script.evaluate", { target: { context }, awaitPromise: false, expression: `document.querySelector(${JSON.stringify(sel)})`, resultOwnership: "root" });
      await call("input.performActions", { context, actions: [{ type: "pointer", id: "m", parameters: { pointerType: "mouse" }, actions: [
        { type: "pointerMove", x: 0, y: 0, origin: { type: "element", element: { sharedId: r.result.sharedId } } }, { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] }); } });
}

const work = mkdtempSync(join(tmpdir(), "cta-193-"));
// Packs a copy as version `version` with this run's key and tells the browser to install it at its next start.
const EXTERNAL = process.env.CTA_EXTERNAL?.split(":");
const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
const extensionId = [...createHash("sha256").update(pair.publicKey.export({ type: "spki", format: "der" })).digest("hex").slice(0, 32)].map((h) => String.fromCharCode(97 + parseInt(h, 16))).join("");
function install(from, version) {
  const dir = join(work, `crx-${version}`), key = join(work, "key.pem");
  rmSync(dir, { recursive: true, force: true }); rmSync(`${dir}.crx`, { force: true });
  cpSync(from, dir, { recursive: true });
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(from, "manifest.json"), "utf8")), version }));
  writeFileSync(key, pair.privateKey.export({ type: "pkcs8", format: "pem" }));
  execFileSync(BROWSER, [`--pack-extension=${dir}`, `--pack-extension-key=${key}`, "--no-message-box", `--user-data-dir=${join(work, "pack")}`], { stdio: "inherit" });
  for (const d of EXTERNAL) writeFileSync(join(d, `${extensionId}.json`), JSON.stringify({ external_crx: `${dir}.crx`, external_version: version }));
  return { id: extensionId, versions: [version] };
}

async function chromium({ dir, installed, profile }) {
  const br = await launchChromium({ browser: BROWSER, extensionDir: dir, installed, profile, lang: "en-US", args: ["--ignore-certificate-errors", "--window-size=1100,900"] });
  let tab, n = 0;
  const d = device((src) => tab.ev(`(${src})()`));
  const worker = async () => (await br.targets()).find((x) => x.type === "service_worker" && x.url === `chrome-extension://${br.extensionId}/background.js`);
  return Object.assign(d, { br, worker, close: (o) => br.close(o),
    open: async (path = "options/options.html", hash = "#vault") => { if (tab) await br.cdp("Target.closeTarget", { targetId: tab.targetId }).catch(() => {}); tab = await br.openTab(`${path}?${++n}${hash}`);
      await br.cdp("Network.enable", {}, tab.sessionId); await d.until(`!!document.body.dataset.state`); },
    watch: async () => { const w = await worker(); await br.cdp("Network.enable", {}, await br.attach(w.targetId)); },
    requests: () => br.events().filter((e) => e.method === "Network.requestWillBeSent").map((e) => e.url),
    click: async (sel) => { const p = await d.ev(`async () => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }`);
      await br.cdp("Target.activateTarget", { targetId: tab.targetId });
      for (const type of ["mousePressed", "mouseReleased"]) await br.cdp("Input.dispatchMouseEvent", { type, ...p, button: "left", clickCount: 1 }, tab.sessionId); },
    // The browser ends the worker, as it does by itself when it is idle; the settings page stays open.
    stopWorker: async () => { const before = (await worker())?.targetId; await br.cdp("ServiceWorker.enable", {}, tab.sessionId); await br.cdp("ServiceWorker.stopAllWorkers", {}, tab.sessionId);
      for (let i = 0; i < 40 && (await worker())?.targetId === before && before; i++) await sleep(100); return !before || (await worker())?.targetId !== before; },
    shot: async (name) => { if (!OUT) return; mkdirSync(OUT, { recursive: true }); const s = await br.cdp("Page.captureScreenshot", {}, tab.sessionId).catch(() => null); if (s) writeFileSync(join(OUT, `chromium-${name}.png`), Buffer.from(s.data, "base64")); } });
}
const origins = (d) => d.ev(`async () => (await browser.permissions.getAll()).origins`);
const alarm = (d) => d.ev(`async () => !!(await browser.alarms.get("sync"))`);
const prompt = async (cmd) => { await sleep(1500); execSync(cmd, { stdio: "inherit" }); };
const quiet = async (d) => { for (let n = -1; n !== log.length;) { n = log.length; await sleep(1200); } return d; }; // no request for a while

let f, c, extensionDir = PACKAGE, installed, profile;
const deadline = setTimeout(() => { console.log("FAIL no result in time"); process.exit(1); }, 420_000);
try {
  if (process.env.CTA_OLD) await update();
  if (!PROMPT) {
    extensionDir = join(work, "test-only"); cpSync(PACKAGE, extensionDir, { recursive: true });
    const m = JSON.parse(readFileSync(join(extensionDir, "manifest.json"), "utf8"));
    writeFileSync(join(extensionDir, "manifest.json"), JSON.stringify({ ...m, host_permissions: ["https://localhost/*"] }));
  }
  if (EXTERNAL) installed = install(PACKAGE, "1.3.0.1");
  [f, c] = await Promise.all([firefox(), chromium({ dir: extensionDir, installed })]);
  console.log(`${c.br.version}, ${PROMPT ? `${EXTERNAL ? "installed as a CRX" : "unchanged package"}, real prompt` : "test-only copy with access to localhost"}, ${DAV ? "Nextcloud" : "in-memory WebDAV"}`);

  await step("CV-01", "local vault only: no request and no permission during ordinary use", async () => {
    await c.open(); await c.watch();
    await c.ok("setup", { password: LC, confirm: LC }); await c.add(account(9, "Only here"));
    await c.open("popup/popup.html", ""); await c.until(`document.body.dataset.rendered === "1"`);
    await c.open(); await c.ok("syncWake"); await c.ok("lock"); await c.ok("unlock", { password: LC }); await c.rename("Only here", "Only on C");
    await sleep(2000);
    const o = await origins(c);
    return (!c.requests().length && !log.length && !(await alarm(c)) && same(o, PROMPT ? [] : ["https://localhost/*"])) || { requests: c.requests(), log, o };
  });
  await step("CV-02", "Firefox creates the shared vault", async () => {
    await f.open(); await f.ok("setup", { password: LF, confirm: LF }); await f.add(account(1)); await f.add(account(2)); await f.open();
    await f.fill({ address: ADDRESS, user: USER, appPassword: APP, sharedPassword: SHARED, sharedConfirm: SHARED, masterPassword: LF });
    await f.click("#syncSubmit");
    return (await f.until(`!document.getElementById("syncOn").hidden`)) || f.text("syncStatus");
  });
  const toPreview = async (answer = PROMPT) => {
    await c.open();
    await c.click('#syncForm input[value="connect"]');
    await c.fill({ address: ADDRESS, user: USER, appPassword: APP, sharedPassword: SHARED, masterPassword: LC });
    const before = mine().length;
    await c.click("#syncSubmit");
    if (answer) { await sleep(1000); if (mine().length !== before) throw new Error("a request before the prompt was answered"); await prompt(answer); }
  };
  const previewed = () => c.until(`!document.getElementById("syncPreview").hidden`);
  if (PROMPT) {
    await step("CV-03a", "prompt refused: nothing is sent, nothing granted", async () => {
      const before = mine().length;
      await toPreview(DENY);
      const said = await c.until(`document.getElementById("syncStatus").innerText.length > 5`, 8000);
      return (said && mine().length === before && same(await origins(c), [])) || { said, status: await c.text("syncStatus"), sent: mine().length - before, o: await origins(c) };
    });
    await step("CV-03b", "setup cancelled in the preview: the permission is given back", async () => {
      await toPreview();
      if (!(await previewed())) return [await c.text("syncStatus"), await origins(c)];
      const granted = await origins(c);
      await c.click("#syncCancel"); await sleep(1500);
      return (same(granted, ["https://localhost/*"]) && same(await origins(c), []) && same(await c.names(), ["Only on C"])) || { granted, after: await origins(c) };
    });
  } else record("CV-03", "the browser's own permission prompt, refused, cancelled and accepted", "not_tested", "test-only copy");
  await step("CV-04", "connect: access to the configured server only, preview first, then all entries", async () => {
    if (PROMPT) { // Chromium may grant a permission that was given back again without another question
      await toPreview(null); await sleep(1500);
      if (!(await origins(c)).length) await prompt(PROMPT);
    } else await toPreview();
    if (!(await previewed())) return [await c.text("syncStatus"), await origins(c)];
    await c.shot("preview");
    if (!same(await c.names(), ["Only on C"])) return "changed before the confirmation";
    await c.click("#syncConnect");
    if (!(await c.until(`!document.getElementById("syncOn").hidden`))) return c.text("syncStatus");
    await c.shot("connected");
    const names = await c.names(), o = await origins(c);
    return (same(names, ["Example 1", "Example 2", "Only on C"]) && same(o, ["https://localhost/*"]) && c.requests().length > 0 && c.requests().every((u) => u.startsWith(`${ADDRESS}/`))) || { names, o, seen: c.requests().length };
  });
  await step("CV-05", "an edit in Firefox arrives in the Chromium browser", async () => { await f.rename("Example 1", "Example 1 from Firefox"); return c.gets("Example 1 from Firefox"); });
  await step("CV-06", "an edit in the Chromium browser arrives in Firefox", async () => { await c.rename("Example 2", "Example 2 from Chromium"); return f.gets("Example 2 from Chromium"); });
  await step("CV-07", "two independent passwords: only the local one opens this browser's vault", async () => {
    await quiet(); await c.ok("lock");
    const wrong = await c.send("unlock", { password: SHARED }), right = await c.send("unlock", { password: LC });
    return (!wrong.ok && right.ok) || { wrong, right };
  });
  await step("CV-08", "worker lost with an edit not yet sent: locked, nothing sent while locked, sent after the unlock", async () => {
    await quiet(); cut = true;
    await c.add(account(3, "Made offline")); await c.until(`(await browser.storage.local.get("sync_status")).sync_status?.error === "sync-network"`);
    const stopped = await c.stopWorker(); cut = false;
    const before = mine().length, codes = await c.send("getCodes");
    await c.ev(`async () => browser.alarms.create("sync", { when: Date.now() })`); await c.send("syncWake"); await sleep(3000);
    const whileLocked = mine().length - before;
    if (!stopped || codes.ok || codes.error !== "locked" || whileLocked) return { stopped, codes: codes.error, whileLocked };
    await c.ok("unlock", { password: LC });
    if (!(await c.names()).includes("Made offline")) return "the edit is gone";
    return f.gets("Made offline");
  });
  await step("CV-09", "worker lost while its write is on the way: no loss and no duplicate", async () => {
    await quiet(); let stopped;
    afterPut = async () => { stopped = await c.stopWorker(); };
    await c.add(account(4, "Worker lost")); for (let i = 0; i < 100 && stopped === undefined; i++) await sleep(100);
    const locked = (await c.send("getCodes")).error;
    await c.ok("unlock", { password: LC }); const there = await f.gets("Worker lost"); await quiet();
    const [x, y] = [await c.names(), await f.names()];
    return (stopped && locked === "locked" && there === true && same(x, y) && x.filter((n) => n === "Worker lost").length === 1) || { stopped, locked, there, x, y };
  });
  await step("CV-10", "stale write: refused by the server, merged and written again, both edits kept", async () => {
    await quiet(); const from = log.length;
    beforePut = async () => { await f.rename("Example 1 from Firefox", "Faster edit"); for (let i = 0; i < 100 && !log.slice(from).some((l) => !l.chromium && l.method === "PUT" && l.status < 300); i++) await sleep(100); };
    await c.add(account(5, "Slower edit"));
    const a = await f.gets("Slower edit"), b = await c.gets("Faster edit"); await quiet();
    const puts = log.slice(from).filter((l) => l.file && l.method === "PUT").map((l) => `${l.chromium ? "C" : "F"} ${l.status}`);
    const [x, y] = [await c.names(), await f.names()];
    return (a === true && b === true && puts[0]?.startsWith("F 2") && puts[1] === "C 412" && puts.slice(2).some((p) => p.startsWith("C 2")) && same(x, y) && x.includes("Faster edit") && x.includes("Slower edit")) || { a, b, puts, x, y };
  });
  await step("CV-11", "no password, server login or key is stored: not in the extension storage, not in the profile", async () => {
    const dump = await c.ev(`async () => JSON.stringify([await browser.storage.session.get(null), await browser.storage.local.get(null)])`);
    const got = await fetch(`${ADDRESS}/remote.php/dav/files/${USER}/${FILE_NAME}`, { headers: { Authorization: `Basic ${btoa(`${USER}:${APP}`)}` } });
    const text = await got.text(), kdf = JSON.parse(text).kdf;
    const secrets = { shared: SHARED, local: LC, app: APP, login: btoa(`${USER}:${APP}`), key: await deriveRaw(SHARED, kdf), secret: account(3).secret };
    const inStorage = Object.keys(secrets).filter((k) => dump.includes(secrets[k])), inFile = Object.keys(secrets).filter((k) => text.includes(secrets[k]));
    const marker = await c.ev(`async () => (await browser.storage.session.get("session")).session`), scanned = c.br.profile;
    profile = scanned;
    await c.close({ keepProfile: true }); c = null;
    const walk = (p) => readdirSync(p).flatMap((n) => { const q = join(p, n), s = statSync(q); return s.isDirectory() ? walk(q) : s.size < 60e6 ? [q] : []; });
    const onDisk = new Set(); let files = 0, control = false; // control: the scan does find what is stored in the clear
    for (const p of walk(scanned)) { let b; try { b = readFileSync(p); files++; } catch { continue; } control ||= b.includes("sync_status"); for (const k in secrets) if (b.includes(secrets[k]) || b.includes(Buffer.from(secrets[k], "utf16le"))) onDisk.add(`${k}: ${p.slice(scanned.length)}`); }
    return (!inStorage.length && !inFile.length && !onDisk.size && control && JSON.stringify(marker).includes("$memKey")) || { inStorage, inFile, onDisk: [...onDisk], files, control };
  });
  await step("CV-12", "browser started again: locked; after the unlock it gets what changed meanwhile", async () => {
    await f.rename("Slower edit", "While closed"); await quiet();
    c = await chromium({ dir: extensionDir, installed, profile }); await c.open();
    const locked = (await c.send("getCodes")).error;
    await c.ok("unlock", { password: LC });
    const got = await c.gets("While closed"), o = await origins(c);
    return (locked === "locked" && got === true && same(o, ["https://localhost/*"])) || { locked, got, o };
  });
  if (PROMPT) await step("CV-13", "permission withdrawn: nothing is sent and CTA says so; Sync now asks for it again", async () => {
    await quiet(); await c.ev(`async () => browser.permissions.remove({ origins: ["https://localhost/*"] })`);
    const before = mine().length, r = await c.send("syncNow"); await c.rename("Only on C", "Edited without access"); await sleep(1500);
    const sent = mine().length - before;
    await c.open(); await c.until(`!document.getElementById("syncError").hidden`); await c.click("#syncNow"); await sleep(1500);
    const asked = !(await origins(c)).length; if (asked) await prompt(PROMPT);
    const got = await f.gets("Edited without access");
    console.log(`     asked again by the browser: ${asked}`);
    return (r.reason === "sync-permission" && !sent && got === true) || { r, sent, got };
  }); else record("CV-13", "permission withdrawn", "not_tested", "test-only copy");
  await step("CV-14", "disconnect: permission and schedule are gone, the entries stay, no further request", async () => {
    await quiet(); const names = await c.names(); await c.open();
    await c.click("#syncStop"); await c.until(`document.getElementById("syncDialog").open`); await c.click("#syncDialogConfirm");
    const off = await c.until(`!document.getElementById("syncSetup").hidden`); await sleep(1000);
    const before = mine().length, o = await origins(c); await c.add(account(6, "After")); await c.ok("syncWake"); await sleep(2000);
    return (off && same(o, PROMPT ? [] : ["https://localhost/*"]) && !(await alarm(c)) && mine().length === before && same(await c.names(), [...names, "After"].sort())) || { off, o, sent: mine().length - before, names: await c.names() };
  });
} catch (e) { record("CV-00", "the run itself", "FAIL", e.stack); } finally {
  clearTimeout(deadline);
  await Promise.all([f?.close(), c?.close({ keepProfile: !!profile })].map((p) => p?.catch?.(() => {})));
  server.closeAllConnections(); server.close();
  for (const d of [work, profile]) if (d) rmSync(d, { recursive: true, force: true, maxRetries: 5 });
}
console.log(`${results.filter((r) => r === "PASS").length}/${results.length} passed, ${results.filter((r) => r === "not_tested").length} not tested`);
process.exit(results.includes("FAIL") ? 1 : 0);

// The released package, then this one in the same place and profile: what an existing user has.
async function update() {
  const dir = join(work, "installed"), profile = join(work, "profile"), helper = join(work, "helper");
  const [before, after] = [process.env.CTA_OLD, PACKAGE].map((d) => JSON.parse(readFileSync(join(d, "manifest.json"), "utf8")));
  await step("CU-01", "the update adds no permission warning (what makes a browser ask again)", async () => {
    mkdirSync(helper); writeFileSync(join(helper, "manifest.json"), JSON.stringify({ manifest_version: 3, name: "helper", version: "1", permissions: ["management"], background: { service_worker: "w.js" } })); for (const p of ["p.html", "w.js"]) writeFileSync(join(helper, p), "");
    const br = await launchChromium({ browser: BROWSER, extensionDir: helper, lang: "en-US" });
    try {
      const t = await br.openTab("p.html");
      for (let i = 0; i < 40 && !(await t.ev("!!globalThis.chrome?.management")); i++) await sleep(100);
      const warn = (m) => t.ev(`chrome.management.getPermissionWarningsByManifest(${JSON.stringify(JSON.stringify({ ...m, name: "x", description: "x", default_locale: undefined }))})`);
      const [a, b, control] = [await warn(before), await warn(after), await warn({ ...after, host_permissions: ["https://*/*"] })];
      console.log(`     warnings: released ${JSON.stringify(a)}, this ${JSON.stringify(b)}, control with a required host ${JSON.stringify(control)}`);
      return (same(a, b) && control.length > b.length) || { a, b, control };
    } finally { await br.close(); }
  });
  await step("CU-02", "after the update: same vault and settings, still enabled, no permission, no request", async () => {
    cpSync(process.env.CTA_OLD, dir, { recursive: true }); mkdirSync(profile);
    let d = await chromium({ dir, profile, installed: EXTERNAL && install(process.env.CTA_OLD, "1.3.0") });
    await d.open(); await d.ok("setup", { password: LC, confirm: LC }); await d.add(account(1)); await d.add(account(2));
    await d.ev(`async () => browser.storage.local.set({ settings: { theme: "dark", fontSize: 18 } })`);
    const old = [d.br.extensionId, await d.names(), await d.ev(`async () => (await browser.storage.local.get("settings")).settings`)], was = await d.ev(`async () => browser.runtime.getManifest().optional_host_permissions ?? null`);
    await d.close({ keepProfile: true });
    rmSync(dir, { recursive: true }); cpSync(PACKAGE, dir, { recursive: true });
    const next = EXTERNAL && install(PACKAGE, "1.3.0.1");
    if (next) { // a browser puts an update in place once the extension is idle, or at its next start
      d = await chromium({ dir, profile, installed: { id: next.id, versions: ["1.3.0", "1.3.0.1"] } });
      await sleep(15_000); await d.close({ keepProfile: true });
    }
    d = await chromium({ dir, profile, installed: next });
    console.log(`     version after the update: ${await d.br.openTab("popup/popup.html").then((t) => t.ev("browser.runtime.getManifest().version"))}`);
    try {
      await d.open(); await d.watch(); await d.ok("unlock", { password: LC });
      const now = [d.br.extensionId, await d.names(), await d.ev(`async () => (await browser.storage.local.get("settings")).settings`)], has = await d.ev(`async () => browser.runtime.getManifest().optional_host_permissions ?? null`);
      await d.open("popup/popup.html", ""); await sleep(1500);
      return (same(old, now) && was === null && same(has, ["https://*/*"]) && same(await origins(d), []) && !d.requests().length && !log.length) || { old, now, was, has, o: await origins(d), requests: d.requests() };
    } finally { await d.close({ keepProfile: true }); }
  });
}
