// Shared vault (#24) in real Firefox: two fresh profiles, one server over HTTPS (self-signed, only for
// this test). Synthetic data only.
//   node test/browser/shared-vault.mjs                      in-memory WebDAV server
//   CTA_DAV=http://localhost:8080 CTA_DAV_USER=… CTA_DAV_PASSWORD=… node …   a real, disposable Nextcloud
// The HTTPS end point lives in this process, so it can cut the connection to simulate an offline device.
import { request as httpRequest } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { fakeWebdav } from "../helpers/fake-webdav.mjs";
import { httpsServer } from "../helpers/https-server.mjs";
import { createWebdav, fileUrl } from "../../src/lib/webdav.js";
import { MAX_SHARED_LENGTH } from "../../src/lib/shared-file.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FIREFOX = process.env.FIREFOX_BIN ?? { win32: "C:/Program Files/Mozilla Firefox/firefox.exe", darwin: "/Applications/Firefox.app/Contents/MacOS/firefox" }[process.platform] ?? "firefox";
const OUT = process.env.RESULTS_DIR; // screenshots
const DAV = process.env.CTA_DAV, USER = process.env.CTA_DAV_USER ?? "tester", APP = process.env.CTA_DAV_PASSWORD ?? "synthetic-app-password";
let PW = "synthetic-shared-24-a";
let LA = "synthetic-local-24-a";
const LA2 = "synthetic-local-24-a2", PW2 = "synthetic-shared-24-c", PW3 = "synthetic-shared-24-d", LOCAL = "synthetic-local-24-b";
const results = [];
const record = (id, name, ok, detail = "") => { results.push({ id, ok }); console.log(`${ok ? "PASS" : "FAIL"} ${id} ${name}${ok ? "" : ` ${JSON.stringify(detail)}`}`); };

// HTTPS end point: the in-memory server or a proxy to the real one.
const fake = fakeWebdav({ user: USER, password: APP, now: Date.now });
let cut = false, cutAfterPut = false; // cutAfterPut: the next write reaches the server, its answer and everything after it are lost
// Requests and version headers for a failure report; never the Authorization header or a body.
const wire = [];
let fromB = 0; // requests of device B, known by its user agent
const trace = (req, status, h = {}) => wire.push([req.method, req.url.slice(-24), ...["if-match", "if-none-match", "accept-encoding", "origin"].map((k) => `${k}=${req.headers[k] ?? "-"}`), "->", status, ...["etag", "oc-etag", "content-encoding"].map((k) => `${k}=${h[k] ?? "-"}`)].join(" "));
const lost = (req, res, status) => { if (!cutAfterPut || req.method !== "PUT" || status >= 300) return false; cut = true; res.destroy(); return true; };
const server = await httpsServer(async (req, res) => {
  if (/DeviceB/.test(req.headers["user-agent"])) fromB++;
  if (cut) { req.socket.destroy(); return; }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  if (DAV) {
    const up = httpRequest(new URL(req.url, DAV), { method: req.method, headers: { ...req.headers, host: new URL(DAV).host } }, (r) => { if (lost(req, res, r.statusCode)) return; trace(req, r.statusCode, r.headers); res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    up.on("error", () => res.destroy());
    up.end(body);
    return;
  }
  const r = fake.handle(req.method, `https://${req.headers.host}${req.url}`, req.headers, body.toString());
  if (lost(req, res, r.status)) return;
  trace(req, r.status, r.headers);
  res.writeHead(r.status, r.headers).end(r.body);
});
const ADDRESS = `https://localhost:${server.address().port}`;
const conn = { url: fileUrl(ADDRESS, USER), user: USER, password: APP };

// 1. The server itself: conditional writes, with the extension's own transport code.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"; // this process only: the certificate above
const dav = createWebdav({ fetch: (...a) => fetch(...a), maxLength: MAX_SHARED_LENGTH });
const ONLY = process.env.CTA_ONLY && new RegExp(process.env.CTA_ONLY); // for work on single checks; such a run never passes
const step = async (id, name, fn) => { if (ONLY && !ONLY.test(id)) return; try { const d = await fn(); record(id, name, d === true, d); } catch (e) { record(id, name, false, e.reason ?? e.message); }
  if (!results.at(-1).ok && !traced) { traced = true; console.log(wire.slice(-16).join("\n")); } }; // the first failure explains the rest
let traced = false;
await step("SV-01", "conditional writes: create once, replace only the known version", async () => { await dav.check(conn); return true; });
await step("SV-02", "wrong app password is refused as such", async () => { try { await dav.read({ ...conn, password: "wrong" }); return "accepted"; } catch (e) { return e.reason === "sync-login" || e.reason; } });

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const account = (n, name = `Example ${n}`) => ({ name, url: "", secret: "A".repeat(15) + B32[n] });
async function profile(port, src = process.env.CTA_SRC ?? join(ROOT, "src")) {
  const ff = await launchFirefox({ firefox: FIREFOX, port, prefs: { "extensions.webextOptionalPermissionPrompts": false, "intl.locale.requested": process.env.CTA_LANG ?? "en-US",
    ...(port === 9361 ? {} : { "general.useragent.override": "Mozilla/5.0 Gecko/20100101 Firefox/140.0 DeviceB" }) } });
  const { call } = ff;
  await call("session.new", { capabilities: { alwaysMatch: { acceptInsecureCerts: true } } });
  const { extension } = await call("webExtension.install", { extensionData: { type: "path", path: src } });
  const evaluate = async (context, src) => { const r = await call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
    if (r.type === "exception") throw new Error(r.exceptionDetails.text); return JSON.parse(r.result.value); };
  const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
  const uuid = await evaluate(top, `async () => JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids"))[${JSON.stringify(extension)}]`);
  let { context } = await call("browsingContext.create", { type: "tab" });
  const until = async (ev, cond, ms = 20_000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await ev(`async () => !!(${cond})`)) return true; await sleep(150); } return false; };
  const click = async (context, sel) => { // a real pointer click: permissions.request() needs a user gesture
      await evaluate(context, `async () => { document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: "center" }); }`);
      const r = await call("script.evaluate", { target: { context }, awaitPromise: false, expression: `document.querySelector(${JSON.stringify(sel)})`, resultOwnership: "root" });
      await call("input.performActions", { context, actions: [{ type: "pointer", id: "m", parameters: { pointerType: "mouse" }, actions: [
        { type: "pointerMove", x: 0, y: 0, origin: { type: "element", element: { sharedId: r.result.sharedId } } }, { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] }); };
  const shot = async (context, name) => { if (!OUT) return; mkdirSync(OUT, { recursive: true });
      const s = await call("browsingContext.captureScreenshot", { context, origin: "document" }).catch(() => null); if (s) writeFileSync(join(OUT, `shared-vault-${name}.png`), Buffer.from(s.data, "base64")); };
  const page = (context) => { const ev = (src) => evaluate(context, src); return { context, ev, click: (sel) => click(context, sel), until: (cond, ms) => until(ev, cond, ms),
    shot: (name) => shot(context, name), text: (id) => ev(`async () => document.getElementById("${id}").innerText`) }; };
  const ev = (src) => evaluate(context, src);
  const d = {
    ff, ...page(context),
    chrome: (src) => evaluate(top, src), extension,
    // Another version over this one, as an update does; its open pages are closed by Firefox.
    update: async (dir) => { await call("webExtension.install", { extensionData: { type: "path", path: dir } }); ({ context } = await call("browsingContext.create", { type: "tab" })); Object.assign(d, page(context)); await d.open("?updated"); },
    tabs: async (path) => (await call("browsingContext.getTree", {})).contexts.filter((c) => c.url.includes(path)).map((c) => page(c.context)),
    close: (p) => call("browsingContext.close", { context: p.context }).catch(() => {}),
    // An extension page in a tab of its own, ready to use.
    tab: async (path) => { const c = await call("browsingContext.create", { type: "tab" }); await call("browsingContext.navigate", { context: c.context, url: `moz-extension://${uuid}/${path}`, wait: "complete" }); const p = page(c.context); await p.until(`!!document.body.dataset.state`); return p; },
    open: async (q = "") => { await call("browsingContext.navigate", { context, url: `moz-extension://${uuid}/options/options.html${q}#vault`, wait: "complete" }); await d.until(`!!document.body.dataset.state`); },
    send: (cmd, args = {}) => ev(`async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`),
    ok: async (cmd, args) => { const r = await d.send(cmd, args); if (!r.ok) throw new Error(`${cmd}: ${r.error} ${r.reason}`); return r.result; },
    names: async () => (await d.ok("listAccounts")).accounts.map((a) => a.name).sort(),
    add: async (a) => d.ok("addAccount", { account: a, revision: (await d.ok("listAccounts")).revision }),
    change: async (name, patch) => { const { accounts, revision } = await d.ok("listAccounts"); const id = accounts.find((a) => a.name === name).id;
      return patch ? d.ok("updateAccount", { id, patch, revision }) : d.ok("deleteAccount", { id, revision }); },
    fill: (values) => ev(`async () => { const e = document.getElementById("syncForm").elements; for (const [k, v] of Object.entries(${JSON.stringify(values)})) e[k].value = v; }`),
  };
  await d.open("?1");
  return d;
}
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
// CTA's own question (#193). Until "Agree" nothing may have been sent.
const asked = (d) => d.until(`document.getElementById("syncConsent").open`, 5000);
const agree = async (d) => { if (!(await asked(d))) throw new Error(`no consent dialog: ${await d.text("syncSection")}`); await d.click("#syncConsentAgree"); };
// What Firefox's own add-on settings do with the server access and the data consent.
const inSettings = (d, what, { origins = ["https://localhost/*"], data_collection = ["authenticationInfo"] } = {}) => d.chrome(`async () => {
  const { ExtensionPermissions } = ChromeUtils.importESModule("resource://gre/modules/ExtensionPermissions.sys.mjs");
  await ExtensionPermissions.${what}(${JSON.stringify(d.extension)}, { permissions: [], origins: ${JSON.stringify(origins)}, data_collection: ${JSON.stringify(data_collection)} }, WebExtensionPolicy.getByID(${JSON.stringify(d.extension)}).extension); }`);
// Firefox's own prompt: switched on, waited for, answered.
const native = {
  on: (d, yes) => d.chrome(`async () => Services.prefs.setBoolPref("extensions.webextOptionalPermissionPrompts", ${yes})`),
  open: (d) => d.chrome(`async () => { const w = Services.wm.getMostRecentWindow("navigator:browser"), n = w.document.getElementById("addon-webext-permissions-notification"); return w.PopupNotifications.panel.state === "open" && n ? n.textContent.replace(/\\s+/g, " ") : ""; }`),
  answer: async (d, button) => { let text = ""; for (let i = 0; i < 40 && !text; i++) { await sleep(150); text = await native.open(d); }
    if (text) { await sleep(1200); await d.chrome(`async () => Services.wm.getMostRecentWindow("navigator:browser").document.getElementById("addon-webext-permissions-notification").${button}.click()`); }
    return text; },
};

let a, b;
const deadline = setTimeout(() => { console.log("FAIL SV-00 no result in time"); process.exit(1); }, 600_000);
try {
  [a, b] = await Promise.all([profile(9361), profile(9362)]);
  await step("SV-03", "device A creates the shared vault in the Vault tab", async () => {
    await a.ok("setup", { password: LA, confirm: LA });
    await a.add(account(1)); await a.add(account(2));
    await a.open("?2");
    const typed = { address: ADDRESS, user: USER, appPassword: APP, sharedPassword: PW, sharedConfirm: `${PW}x`, masterPassword: LA };
    await a.fill(typed);
    await a.click("#syncSubmit");
    if (!(await a.until(`document.querySelector("#syncForm .field-error")`)) || await a.ev(`async () => document.getElementById("syncConsent").open`)) return "a wrong confirmation was not refused";
    await a.fill({ ...typed, sharedConfirm: PW });
    await a.shot("create");
    const sent = wire.length;
    await a.click("#syncSubmit");
    if (!(await asked(a))) return "no consent dialog";
    await a.shot("consent-create");
    const text = await a.text("syncConsent"), none = await a.ev(`async () => browser.permissions.getAll()`);
    if (!text.includes(new URL(ADDRESS).host) || !text.includes("creates the shared vault at once") || text.includes("preview")) return text;
    if (wire.length !== sent || none.origins.length || none.data_collection?.length) return ["before the agreement", wire.slice(sent), none];
    await a.click("#syncConsentCancel"); await sleep(500);
    const back = await a.ev(`async () => { const e = document.getElementById("syncForm").elements; return [e.address.value, e.appPassword.value, e.appPassword.type, document.activeElement.id]; }`);
    if (wire.length !== sent || !same(back, [ADDRESS, APP, "password", "syncSubmit"])) return ["cancelled", wire.slice(sent), back.with(1, "")];
    await a.click("#syncSubmit"); await agree(a);
    if (!(await a.until(`!document.getElementById("syncOn").hidden`))) return [await a.text("syncStatus"), await a.text("syncSetup")];
    await a.shot("connected");
    const granted = await a.ev(`async () => browser.permissions.getAll()`);
    return (same(granted.origins, ["https://localhost/*"]) && same(granted.data_collection, ["authenticationInfo"])) || granted;
  });
  await step("SV-04", "the file on the server holds no name, secret, user or password in clear text", async () => {
    const { text } = await dav.read(conn);
    return !["Example", account(1).secret, APP, PW, LA].some((x) => text.includes(x));
  });
  await step("SV-05", "a fresh profile with one entry sees what will be merged; nothing changes before", async () => {
    await b.ok("setup", { password: LOCAL, confirm: LOCAL });
    await b.add(account(9, "Only on B"));
    await b.open("?2");
    await b.click('#syncForm input[value="connect"]');
    await b.fill({ address: ADDRESS, user: USER, appPassword: APP, sharedPassword: PW, masterPassword: LOCAL });
    await b.click("#syncSubmit");
    if (!(await asked(b)) || !(await b.text("syncConsentText")).includes("Next you see a preview")) return await b.text("syncSection");
    await b.shot("consent-connect");
    await agree(b);
    if (!(await b.until(`!document.getElementById("syncPreview").hidden`))) return await b.text("syncSection");
    await b.shot("preview");
    const list = await b.text("syncPreviewList");
    return (["Example 1", "Example 2", "Only on B"].every((n) => list.includes(n)) && same(await b.names(), ["Only on B"])) || list;
  });
  await step("SV-06", "after connecting, B has all entries and still opens with its local password only", async () => {
    await b.click("#syncConnect");
    await b.until(`!document.getElementById("syncOn").hidden`);
    const names = await b.names();
    await b.ok("lock");
    const old = await b.send("unlock", { password: PW });
    await b.ok("unlock", { password: LOCAL });
    return (same(names, ["Example 1", "Example 2", "Only on B"]) && old.reason === "unlock") || [names, old];
  });
  await step("SV-07", "both devices add different entries: both end up with all", async () => {
    await b.ok("syncNow"); await a.ok("syncNow");
    cut = true; await a.add(account(3)); await b.add(account(4)); await sleep(500); cut = false;
    await a.ok("syncNow"); await b.ok("syncNow"); await a.ok("syncNow");
    const [x, y] = [await a.names(), await b.names()];
    return (same(x, y) && x.length === 5) || [x, y];
  });
  await step("SV-08", "both edit the same entry: one applies, the other waits in the Vault tab and can be used", async () => {
    cut = true; await a.change("Example 1", { name: "From A" }); await b.change("Example 1", { name: "From B" }); await sleep(500); cut = false;
    await a.ok("syncNow"); await b.ok("syncNow"); await a.ok("syncNow");
    const live = (await a.names()).find((n) => n.startsWith("From")), { review } = await a.ok("syncInfo");
    if (!same(await a.names(), await b.names()) || review.length !== 1 || review[0].name === live) return [live, review];
    await a.open("?5");
    await a.until(`document.querySelector("#syncReviewList button")`);
    await a.shot("review");
    await a.click("#syncReviewList button");
    await a.until(`document.getElementById("syncReview").hidden`);
    await a.ok("syncNow"); await b.ok("syncNow");
    return (await b.names()).includes(review[0].name) || await b.names();
  });
  await step("SV-09", "an offline device does not bring a deleted entry back; its edit waits for review", async () => {
    cut = true;
    await a.change("Example 2"); await a.change("Example 3");
    await b.change("Example 3", { name: "Edited offline" }); await sleep(500); cut = false;
    await a.ok("syncNow"); await b.ok("syncNow"); await a.ok("syncNow");
    const [x, y] = [await a.names(), await b.names()], { review } = await b.ok("syncInfo");
    return (same(x, y) && !x.some((n) => ["Example 2", "Example 3", "Edited offline"].includes(n)) && review.some((r) => r.name === "Edited offline" && r.kind === "deleted" && r.local)) || [x, y, review];
  });
  await step("SV-10", "both upload at the same moment: neither update is lost", async () => {
    cut = true; await a.add(account(5)); await b.add(account(6)); await sleep(500); cut = false;
    await Promise.all([a.ok("syncNow"), b.ok("syncNow")]); await a.ok("syncNow"); await b.ok("syncNow");
    const [x, y] = [await a.names(), await b.names()];
    return (same(x, y) && x.includes("Example 5") && x.includes("Example 6")) || [x, y];
  });
  await step("SV-14", "automatic sync in both directions, without the button: popup and Settings fetch when opened", async () => {
    await a.add(account(7));
    let pop = await b.tab("popup/popup.html");
    if (!(await pop.until(`document.getElementById("list").innerText.includes("Example 7")`, 25_000))) return ["B popup", await pop.text("list")];
    await b.add(account(8));
    await a.open("?14");
    if (!(await a.until(`document.getElementById("accounts").textContent.includes("Example 8")`, 25_000))) return ["A settings", await a.names()];
    // Still open when the change arrives: shown without reopening.
    await a.add(account(10));
    const shown = await pop.until(`document.getElementById("list").innerText.includes("Example 10")`, 25_000);
    await b.close(pop);
    return shown || "open popup not updated";
  });
  await step("SV-15", "automatic sync after an interruption, without the button", async () => {
    cut = true; await b.add(account(11)); await sleep(800);
    const queued = (await b.ok("syncInfo")).error, unseen = !(await a.names()).includes("Example 11");
    const alarm = await b.ev(`async () => browser.alarms.get("sync").then((x) => x.scheduledTime - Date.now())`);
    cut = false;
    await sleep(Math.min(70_000, alarm + 3000)); // nothing is opened: only the alarm
    await a.ok("syncWake");
    for (let i = 0; i < 40 && !(await a.names()).includes("Example 11"); i++) await sleep(250);
    return (queued === "sync-network" && unseen && alarm < 61_000 && (await a.names()).includes("Example 11")) || [queued, unseen, alarm, await a.names()];
  });
  await step("SV-16", "the popup notice counts the open conflicts and opens the list; an open settings tab is used again", async () => {
    const pop = await b.tab("popup/popup.html");
    await pop.until(`!document.getElementById("conflicts").hidden`);
    const notice = await pop.text("conflictsText");
    await pop.shot("popup-notice");
    const before = (await b.tabs("options/options.html")).length;
    await b.ev(`async () => { document.getElementById("tab-general").click(); }`);
    await pop.click("#conflictsBtn");
    const there = await b.until(`document.activeElement?.id === "syncReviewTitle" && !document.getElementById("panel-vault").hidden`, 5000);
    const reused = (await b.tabs("options/options.html")).length === before;
    // A settings page with unsaved input stays as it is; another tab opens.
    await b.ev(`async () => { document.getElementById("tab-entries").click(); document.getElementById("accountForm").elements.name.value = "unsaved"; }`);
    for (const p of await b.tabs("popup/popup.html")) await b.close(p);
    const again = await b.tab("popup/popup.html");
    await again.until(`!document.getElementById("conflicts").hidden`);
    await again.click("#conflictsBtn");
    let pages = [];
    for (let i = 0; i < 40 && pages.length <= before; i++) { await sleep(150); pages = await b.tabs("options/options.html"); }
    const fresh = pages.find((p) => p.context !== b.context), opened = !!fresh && await fresh.until(`document.activeElement?.id === "syncReviewTitle"`, 5000);
    const kept = await b.ev(`async () => document.getElementById("accountForm").elements.name.value + document.getElementById("panel-entries").hidden`);
    for (const p of [fresh, ...(await b.tabs("popup/popup.html"))]) if (p) await b.close(p);
    return (/1/.test(notice) && there && reused && opened && kept === "unsavedfalse") || [notice, there, reused, opened, kept];
  });
  await step("SV-17", "a deletion conflict decided offline: both versions and effects shown, the other device follows after the sync", async () => {
    await b.open("?17");
    await b.until(`document.querySelector("#syncReviewList button")`);
    await b.shot("conflict-deleted");
    const shown = await b.text("syncReviewList");
    cut = true;
    await b.click("#syncReviewList button");
    await b.until(`document.getElementById("syncReview").hidden`);
    await sleep(500);
    const [status, here, there] = [await b.text("syncStatus"), (await b.names()).includes("Edited offline"), (await a.names()).includes("Edited offline")];
    cut = false;
    await b.open("?18"); // opening Settings is enough
    for (let i = 0; i < 40 && (await b.ok("syncInfo")).error; i++) await sleep(250);
    const pop = await a.tab("popup/popup.html");
    const after = await pop.until(`document.getElementById("list").innerText.includes("Edited offline") && document.getElementById("conflicts").hidden`, 25_000);
    await a.close(pop);
    return (shown.includes("Edited offline") && status.length > 20 && here && !there && after) || [shown, status, here, there, after];
  });
  await step("SV-18", "competing edits: changed fields side by side; the choice reaches the other device", async () => {
    cut = true; await a.change("Example 7", { name: "Edit on A", url: "https://a.example" }); await b.change("Example 7", { name: "Edit on B" }); await sleep(500); cut = false;
    await a.ok("syncNow"); await b.ok("syncNow"); await a.ok("syncNow");
    const live = (await b.names()).find((n) => n.startsWith("Edit on")), { review } = await b.ok("syncInfo"), other = review[0];
    await b.open("?19");
    await b.until(`document.querySelector("#syncReviewList button")`);
    await b.shot("conflict-edited");
    const shown = await b.text("syncReviewList"), local = other.local === (other.name === "Edit on B");
    await b.click("#syncReviewList div:last-child button"); // keep the shared version
    await b.until(`document.getElementById("syncReview").hidden`);
    let left; // the settings page of A is open in front: it fetches by itself
    for (const end = Date.now() + 25_000; Date.now() < end; await sleep(300)) if (!(left = (await a.ok("syncInfo")).review.length)) break;
    return (review.length === 1 && [live, other.name, "https://a.example"].every((x) => shown.includes(x)) && local && left === 0 && (await a.names()).includes(live)) || [review, shown, left, await a.names()];
  });
  await step("SV-23", "a change from the other device appears in the list while a new entry is being typed; the input stays", async () => {
    await a.open("?23a");
    await a.ev(`async () => { document.getElementById("tab-entries").click(); const f = document.getElementById("accountForm").elements; f.name.value = "typing"; f.secret.value = "ABC"; f.secret.focus(); }`);
    await b.add(account(12));
    const shown = await a.until(`document.getElementById("accounts").textContent.includes("Example 12")`, 25_000);
    const form = await a.ev(`async () => { const f = document.getElementById("accountForm").elements; return [f.name.value, f.secret.value, document.activeElement === f.secret]; }`);
    return (shown && same(form, ["typing", "ABC", true])) || [shown, form, (await a.names()).includes("Example 12") ? "already in the vault" : "not synchronized"];
  });
  await step("SV-24", "manual order: the arrow buttons on either device, several in a row, and an entry added afterwards", async () => {
    const rows = `[...document.querySelectorAll("#accounts td.name")].map((x) => x.textContent)`, order = (d) => d.ev(`async () => ${rows}`);
    const quiet = `!document.querySelector('.status[data-kind="error"]:not(:empty)')`;
    // The first row `n` steps down, each click after the last one was saved and synchronized.
    const down = async (d, n) => { const name = (await order(d))[0];
      for (let i = 1; i <= n; i++) {
        await d.ev(`async () => { document.querySelectorAll("#accounts tbody tr")[${i - 1}].querySelectorAll("button.move")[2].click(); }`);
        if (!(await d.until(`${rows}[${i}] === ${JSON.stringify(name)} && ${quiet}`, 10_000))) return false;
        await sleep(1500);
      }
      return true; };
    const both = async () => { const want = JSON.stringify(await order(a)); return b.until(`JSON.stringify(${rows}) === ${JSON.stringify(want)}`, 30_000); };
    await a.open("?24"); await b.open("?24");
    if (!(await both())) return ["not equal at the start", await order(a), await order(b)];
    if (!(await down(a, 3)) || !(await both())) return ["moved on A", await order(a), await order(b)];
    const before = JSON.stringify(await order(a));
    if (!(await down(b, 2)) || !(await a.until(`JSON.stringify(${rows}) !== ${JSON.stringify(before)}`, 30_000)) || !(await both())) return ["moved on B", await order(a), await order(b)];
    await b.add(account(13));
    if (!(await a.until(`${rows}.at(-1) === "Example 13"`, 30_000)) || !(await both())) return ["added on B", await order(a), await order(b)];
    const pop = await a.tab("popup/popup.html"), text = await pop.text("list"), names = await order(a); // sort setting: manual
    await a.close(pop);
    return names.every((n, i) => !i || text.indexOf(names[i - 1]) < text.indexOf(n)) || ["popup", names, text];
  });
  // Three passwords: LA opens device A, LOCAL opens device B, PW opens the shared vault.
  await step("SV-25", "shared password changed on A: both local passwords stay; B is told in the popup, stays usable offline, never overwrites, enters the new one and keeps its offline edit", async () => {
    cut = true; await b.add(account(14)); await a.add(account(18)); await sleep(500); cut = false;
    const saltOf = async () => JSON.parse((await dav.read(conn)).text).kdf.salt, salt = await saltOf();
    await a.open("?25");
    await a.ev(`async () => { document.getElementById("syncRekey").open = true; }`);
    const rekey = async (current) => { await a.ev(`async () => { const e = document.getElementById("syncRekeyForm").elements; e.next.value = e.confirm.value = ${JSON.stringify(PW2)}; e.current.value = ${JSON.stringify(current)}; }`); await a.click("#syncRekeyForm button[type=submit]"); };
    await rekey("synthetic-wrong-24-x");
    const atField = `document.activeElement === document.getElementById("syncRekeyForm").elements.current && document.querySelector("#syncRekeyForm .field-error")`;
    let refused = await a.until(atField);
    await a.shot("password-change");
    await rekey(LA); // the local password is not the shared one
    await sleep(300);
    refused = refused && await a.until(atField) && await saltOf() === salt && (await a.names()).includes("Example 18");
    await rekey(PW);
    if (!(await a.until(`!document.getElementById("syncRekey").open && document.getElementById("syncStatus").dataset.kind === "ok"`))) return ["A", await a.text("syncSection")];
    await a.ok("lock"); const sharedOnA = await a.send("unlock", { password: PW2 }); await a.ok("unlock", { password: LA });
    let pop = await b.tab("popup/popup.html");
    const notice = await pop.until(`!document.getElementById("conflicts").hidden`, 25_000) && await pop.text("conflictsText");
    await pop.shot("popup-password-notice");
    // Locked and offline: the new shared password is refused with a hint, the local one opens; an edit is kept.
    await b.ok("lock");
    await pop.until(`document.body.dataset.state === "locked"`);
    await pop.ev(`async () => { document.getElementById("password").value = ${JSON.stringify(PW2)}; document.getElementById("unlockForm").requestSubmit(); }`);
    const hint = await pop.until(`document.getElementById("lockedMsg").textContent.length > 100`) && await pop.text("lockedMsg");
    cut = true;
    await b.ok("unlock", { password: LOCAL });
    const codes = (await b.ok("getCodes")).codes.length;
    await b.add(account(15)); await sleep(500);
    cut = false;
    const rotated = (await dav.read(conn)).text;
    await b.send("syncWake"); await b.send("syncNow"); await sleep(500);
    const untouched = (await dav.read(conn)).text === rotated;
    await b.close(pop);
    pop = await b.tab("popup/popup.html");
    await pop.until(`!document.getElementById("conflicts").hidden`);
    await b.open("?25b"); // free to be used again
    await pop.click("#conflictsBtn");
    if (!(await b.until(`document.activeElement === document.getElementById("syncAdoptForm").elements.password`))) return ["not at the field", await b.text("syncOn")];
    const enter = async (pw) => { await b.ev(`async () => { document.getElementById("syncAdoptForm").elements.password.value = ${JSON.stringify(pw)}; }`); await b.click("#syncAdoptForm button[type=submit]"); };
    await enter("synthetic-wrong-24-x");
    const wrong = await b.until(`document.querySelector("#syncAdoptForm .field-error")`);
    const kept = (await b.names()).filter((n) => ["Example 14", "Example 15"].includes(n)).length === 2;
    await b.shot("password-adopt");
    await enter(PW2);
    if (!(await b.until(`document.getElementById("syncAdoptForm").hidden && document.getElementById("syncStatus").dataset.kind === "ok"`))) return ["B", await b.text("syncSection")];
    await a.ok("syncNow"); await b.ok("syncNow");
    const [x, y] = [await a.names(), await b.names()];
    pop = await b.tab("popup/popup.html");
    await pop.until(`document.getElementById("list").innerText.includes("Example 14")`);
    const quiet = await pop.until(`document.getElementById("conflicts").hidden`, 5000);
    await b.close(pop);
    await b.ok("lock"); const sharedOnB = await b.send("unlock", { password: PW2 }); await b.ok("unlock", { password: LOCAL });
    PW = PW2;
    return (refused && sharedOnA.reason === "unlock" && notice && hint && wrong && kept && same(x, y) && x.includes("Example 14") && x.includes("Example 15") && x.includes("Example 18") && codes > 0 && untouched && quiet && sharedOnB.reason === "unlock") || [refused, sharedOnA, notice, hint, wrong, kept, x, y, codes, untouched, quiet, sharedOnB];
  });
  await step("SV-27", "local password changed on A: only A changes, the shared file stays, sync goes on in both directions", async () => {
    const before = (await dav.read(conn)).text;
    await a.open("?27");
    await a.ev(`async () => { document.getElementById("tab-security").click(); const e = document.getElementById("changeForm").elements; e.current.value = ${JSON.stringify(LA)}; e.next.value = e.confirm.value = ${JSON.stringify(LA2)}; }`);
    const told = await a.ev(`async () => document.getElementById("changeShared").offsetHeight > 0`);
    await a.click("#changeForm button[type=submit]");
    if (!(await a.until(`document.body.dataset.locked === "unlock"`))) return ["A", await a.text("panel-security")];
    const untouched = (await dav.read(conn)).text === before;
    const old = await a.send("unlock", { password: LA }); LA = LA2; await a.ok("unlock", { password: LA });
    await b.ok("lock"); await b.ok("unlock", { password: LOCAL });
    await a.add(account(16)); await a.ok("syncNow"); await b.add(account(17)); await b.ok("syncNow"); await a.ok("syncNow");
    const [x, y] = [await a.names(), await b.names()];
    return (told && untouched && old.reason === "unlock" && same(x, y) && x.includes("Example 16") && x.includes("Example 17") && !(await b.ok("syncInfo")).error) || [told, untouched, old, x, y];
  });
  await step("SV-28", "shared password change with the answer lost after the write: no success is reported, the next sync settles it without a new entry", async () => {
    cutAfterPut = true;
    const r = await a.send("syncRekey", { current: PW, next: PW3, confirm: PW3 });
    await a.open("?28");
    const shown = await a.until(`!document.getElementById("syncUnconfirmed").hidden`);
    await a.ok("lock"); await a.ok("unlock", { password: LA }); // offline, not settled: the local copy opens as ever
    cutAfterPut = cut = false;
    // A sync from before the lock may still be ending; its result is "locked", so ask again.
    for (let i = 0; i < 20 && !(await a.send("syncNow")).ok; i++) await sleep(500);
    const { unconfirmed, error } = await a.ok("syncInfo");
    PW = PW3;
    const told = await b.send("syncNow"); await b.ok("syncAdopt", { password: PW }); await b.ok("syncNow");
    return (!r.ok && r.reason === "sync-rekey-unsure" && shown && !unconfirmed && !error && told.reason === "sync-password-changed" && same(await a.names(), await b.names())) || [r, shown, unconfirmed, error, told];
  });
  const shows = (d) => d.until(`!document.getElementById("syncError").hidden && !document.getElementById("syncAllow").hidden`);
  const gone = async (d) => { const g = await d.ev(`async () => browser.permissions.getAll()`); return !g.origins.length; };
  const synced = (d) => d.until(`document.getElementById("syncError").hidden && document.getElementById("syncAllow").hidden && document.getElementById("syncStatus").dataset.kind === "ok"`);
  await step("SV-26", "access withdrawn in Firefox's settings: automatic runs and 'Sync now' send nothing and never ask; the edit waits", async () => {
    await native.on(b, true); await b.open("?26"); await sleep(1500);
    await inSettings(b, "remove");
    const sent = fromB;
    await b.add(account(19)); await b.ok("syncWake"); await sleep(1000);
    if (!(await shows(b))) return ["not shown", await b.text("syncSection")];
    await b.shot("access-withdrawn");
    await b.click("#syncNow"); await sleep(1200);
    const quiet = [fromB === sent, await gone(b), !(await native.open(b)), !(await b.ev(`async () => document.getElementById("syncConsent").open`)), await shows(b)];
    const rekey = await b.send("syncRekey", { current: PW, next: PW2, confirm: PW2 });
    const { action } = await b.ev(`async () => (await browser.storage.local.get("sync_status")).sync_status`);
    const pop = await b.tab("popup/popup.html"); await pop.until(`!document.getElementById("conflicts").hidden`);
    await pop.click("#conflictsBtn");
    const there = await b.until(`document.activeElement?.id === "syncAllow"`, 5000); await b.close(pop);
    return (quiet.every(Boolean) && rekey.reason === "sync-permission" && fromB === sent && action && there && (await b.names()).includes("Example 19")) || [quiet, rekey, action, there];
  });
  await step("SV-30", "'Allow server access again': cancel and Firefox's refusal change nothing; accepted: both permissions back, the waiting edit arrives", async () => {
    const sent = fromB;
    await b.click("#syncAllow");
    if (!(await asked(b))) return "no dialog";
    await b.shot("consent-again");
    const text = await b.text("syncConsent"), early = await native.open(b);
    await b.click("#syncConsentCancel"); await sleep(600);
    if (early || fromB !== sent || !(await gone(b)) || !text.includes(new URL(ADDRESS).host)) return ["cancelled", early, text];
    await b.click("#syncAllow"); await agree(b);
    const prompt = await native.answer(b, "secondaryButton"); await sleep(800);
    const refused = await b.text("syncStatus");
    if (!prompt || fromB !== sent || !(await gone(b)) || !/not allowed/.test(refused) || !(await shows(b))) return ["refused", prompt, refused];
    console.log(`     Firefox's own prompt: ${prompt.slice(0, 400)}`);
    await b.click("#syncAllow"); await agree(b);
    await native.answer(b, "button");
    if (!(await synced(b))) return ["accepted", await b.text("syncSection")];
    await a.ok("syncNow");
    const p = await b.ev(`async () => browser.permissions.getAll()`);
    return (same(p.origins, ["https://localhost/*"]) && same(p.data_collection, ["authenticationInfo"]) && (await a.names()).includes("Example 19") && /localhost/.test(prompt) && /authentication/i.test(prompt)) || [p, prompt];
  });
  await step("SV-31", "only the data consent withdrawn: paused as well; given back in Firefox's settings: 'Sync now' works without a question", async () => {
    await sleep(1500); await inSettings(b, "remove", { origins: [] });
    const sent = fromB; await b.click("#syncNow");
    if (!(await shows(b)) || fromB !== sent) return ["not paused", fromB - sent];
    await inSettings(b, "add", { origins: [] });
    await b.click("#syncNow");
    const ok = await synced(b);
    const silent = !(await native.open(b)); await native.on(b, false);
    return (ok && silent && !(await b.ev(`async () => document.getElementById("syncConsent").open`))) || await b.text("syncSection");
  });
  await step("SV-11", "without a connection the codes are there at once and the tab says why", async () => {
    cut = true;
    await a.ok("lock"); await a.ok("unlock", { password: LA });
    const { codes } = await a.ok("getCodes");
    const failed = await a.send("syncNow");
    await a.open("?3");
    const shown = await a.text("syncError");
    cut = false;
    return (codes.length > 0 && failed.reason === "sync-network" && shown.length > 10) || [codes.length, failed, shown];
  });
  await step("SV-12", "disconnecting keeps the entries and gives the permission back", async () => {
    const before = await b.names();
    await b.open("?4");
    await b.until(`!document.getElementById("syncOn").hidden`);
    await b.click("#syncStop"); await b.click("#syncDialogConfirm");
    await b.until(`!document.getElementById("syncSetup").hidden`);
    await sleep(300);
    const p = await b.ev(`async () => browser.permissions.getAll()`);
    return (same(await b.names(), before) && p.origins.length === 0 && !p.data_collection?.length) || p;
  });
  // Permissions granted for a setup that does not lead to a connection (B is disconnected here).
  const NONE = [[], []], BOTH = [["https://localhost/*"], ["authenticationInfo"]];
  const held = async (p = b) => { const g = await p.ev(`async () => browser.permissions.getAll()`); return [g.origins, g.data_collection ?? []]; };
  const settles = async (want) => { let is; for (let i = 0; i < 30 && !same(is = await held(), want); i++) await sleep(150); return same(is, want) || is; };
  const attempt = async (mode, q, yes = true) => {
    await b.open(q);
    await b.click(`#syncForm input[value="${mode}"]`);
    await b.fill({ address: ADDRESS, user: USER, appPassword: APP, sharedPassword: PW, sharedConfirm: mode === "create" ? PW : "", masterPassword: LOCAL });
    await b.click("#syncSubmit");
    if (yes) await agree(b);
  };
  const previewed = () => b.until(`!document.getElementById("syncPreview").hidden`);
  await step("SV-19", "setup cancelled in the preview, by the button, by leaving the page and by locking: the new permissions are gone", async () => {
    await attempt("connect", "?20");
    if (!(await previewed()) || !same(await held(), BOTH)) return ["not granted", await held()];
    await b.click("#syncCancel");
    const button = await settles(NONE);
    await attempt("connect", "?21");
    if (!(await previewed()) || !same(await held(), BOTH)) return ["not granted again", await held()];
    await b.open("?22");
    const left = await settles(NONE);
    await attempt("connect", "?23");
    await previewed();
    await b.click("#lockBtn");
    const locked = await settles(NONE);
    await b.ok("unlock", { password: LOCAL });
    return (button === true && left === true && locked === true) || [button, left, locked];
  });
  await step("SV-20", "failed setup (the file exists already): the new permissions are gone, the entries stay in the form", async () => {
    await attempt("create", "?24");
    const failed = await b.until(`document.getElementById("syncStatus").textContent.length > 20 && !document.getElementById("syncSubmit").disabled`);
    const kept = await b.ev(`async () => document.getElementById("syncForm").elements.address.value`);
    const gone = await settles(NONE);
    return (failed && kept === ADDRESS && gone === true && !(await b.ok("syncInfo")).connected) || [failed, kept, gone];
  });
  await step("SV-32", "setup stopped before the agreement, by Escape, by closing the page and by a lock; and refused in Firefox's own prompt: nothing sent, nothing granted", async () => {
    const sent = fromB, out = [];
    const state = async (what) => { await sleep(400); if (fromB !== sent || !same(await held(), NONE)) out.push([what, fromB - sent, await held()]); };
    await attempt("connect", "?40", false); await asked(b);
    await b.ff.call("input.performActions", { context: b.context, actions: [{ type: "key", id: "k", actions: [{ type: "keyDown", value: "\uE00C" }, { type: "keyUp", value: "\uE00C" }] }] });
    if (!(await b.until(`!document.getElementById("syncConsent").open`, 3000))) out.push("Escape did not close it");
    await state("Escape");
    await attempt("connect", "?41", false); await asked(b); await b.open("?42"); await state("page closed");
    await attempt("connect", "?43", false); await asked(b); await b.ok("lock");
    if (!(await b.until(`!document.getElementById("syncConsent").open && document.body.dataset.state === "locked"`, 6000))) out.push("a lock did not close it");
    await state("locked"); await b.ok("unlock", { password: LOCAL });
    await native.on(b, true);
    await attempt("connect", "?44"); const prompt = await native.answer(b, "secondaryButton");
    if (!prompt) out.push("no prompt of Firefox");
    await b.until(`document.getElementById("syncStatus").textContent.length > 20`); await state("refused");
    await attempt("connect", "?45"); const again = await native.answer(b, "button");
    if (!again || !(await previewed())) out.push(["accepted", again, await b.text("syncStatus")]);
    if (!same(await held(), BOTH)) out.push(["not granted", await held()]);
    await b.click("#syncCancel"); if ((await settles(NONE)) !== true) out.push("not given back");
    await native.on(b, false);
    const { sync_setup: left } = await b.ev(`async () => browser.storage.local.get("sync_setup")`);
    return (!out.length && !left) || [out, left];
  });
  await step("SV-33", "both dialogs in all eight languages at 340 px: nothing cut off, focus on the title before the text", async () => {
    const bad = [], before = await a.ev(`async () => browser.storage.local.get(["settings", "sync_status"])`);
    const fits = `async () => { const d = document.getElementById("syncConsent"), r = d.getBoundingClientRect(); return innerWidth === 340 && d.open && document.activeElement.id === "syncConsentTitle" && d.scrollWidth <= d.clientWidth && r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth + 1 && [...d.querySelectorAll("button, p")].every((x) => x.scrollWidth <= x.clientWidth + 1 || getComputedStyle(x).display === "inline"); }`;
    const width = (d, w) => d.chrome(`async () => { for (const x of Services.wm.getMostRecentWindow("navigator:browser").gBrowser.browsers) x.style.maxWidth = "${w}"; }`);
    for (const d of [a, b]) await width(d, "340px");
    for (const lang of ["de", "en", "es", "fr", "it", "nl", "pl", "pt_BR"]) {
      for (const d of [a, b]) await d.ev(`async () => { const { settings } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, language: "${lang}" } }); }`);
      await attempt("connect", `?l-${lang}`, false); await asked(b);
      await a.open(`?l-${lang}`); await a.ev(`async () => browser.storage.local.set({ sync_status: { error: "sync-permission", action: true } })`);
      await shows(a); await a.click("#syncAllow"); await asked(a);
      for (const [d, name] of [[b, "setup"], [a, "again"]]) { await d.shot(`consent-${name}-${lang}`); if (!(await d.ev(fits))) bad.push([lang, name]); await d.click("#syncConsentCancel"); }
    }
    for (const d of [a, b]) { await width(d, ""); await d.ev(`async () => { const { settings } = await browser.storage.local.get("settings"); await browser.storage.local.set({ settings: { ...settings, language: "en" } }); }`); }
    await a.ev(`async () => browser.storage.local.set(${JSON.stringify({ sync_status: before.sync_status })})`);
    return !bad.length || bad;
  });
  await step("SV-21", "permissions that were there before stay after a failure and after cancelling", async () => {
    await b.open("?25");
    await b.ev(`async () => { const x = document.createElement("button"); x.id = "grant"; x.textContent = "grant"; x.onclick = () => browser.permissions.request({ origins: ["https://localhost/*"], data_collection: ["authenticationInfo"] }); document.getElementById("syncSection").append(x); }`);
    await b.click("#grant");
    if ((await settles(BOTH)) !== true) return "not granted";
    await attempt("create", "?26");
    await b.until(`document.getElementById("syncStatus").textContent.length > 20 && !document.getElementById("syncSubmit").disabled`);
    await sleep(500);
    const failed = await held();
    await attempt("connect", "?27");
    await previewed();
    await b.click("#syncCancel");
    await sleep(500);
    return (same(failed, BOTH) && same(await held(), BOTH)) || [failed, await held()];
  });
  await step("SV-22", "a connection made meanwhile by another page keeps the permissions when this setup is cancelled", async () => {
    await b.ev(`async () => browser.permissions.remove({ origins: ["https://localhost/*"], data_collection: ["authenticationInfo"] })`);
    await attempt("connect", "?28");
    if (!(await previewed())) return await b.text("syncStatus");
    const { token } = await b.ok("syncPreview", { address: ADDRESS, user: USER, appPassword: APP, sharedPassword: PW, masterPassword: LOCAL });
    await b.ok("syncConnect", { token });
    await b.click("#syncCancel");
    await sleep(500);
    await b.ok("syncNow");
    return same(await held(), BOTH) || await held();
  });
  await step("SV-13", "a third, empty profile opens the vault with only the file and the password", async () => {
    await b.ff.close(); b = null;
    b = await profile(9363);
    await b.ok("setup", { password: LOCAL, confirm: LOCAL });
    await b.open("?2");
    await b.click('#syncForm input[value="connect"]');
    await b.fill({ address: ADDRESS, user: USER, appPassword: APP, sharedPassword: PW, masterPassword: LOCAL });
    await b.click("#syncSubmit"); await agree(b);
    await b.until(`!document.getElementById("syncPreview").hidden`);
    await b.click("#syncConnect");
    await b.until(`!document.getElementById("syncOn").hidden`);
    const codes = async (d) => (await d.ok("getCodes")).codes.map((c) => `${c.name} ${c.code}`).sort();
    let x, y;
    for (let i = 0; i < 2; i++) { [x, y] = [await codes(a), await codes(b)]; if (same(x, y)) break; } // a period may end in between
    return (same(x, y) && x.length > 0) || [x.length, y.length];
  });
  await step("SV-29", "replacement shared vault in a separate folder (forgotten shared password): offline edits kept, the old file stays as it is", async () => {
    const folder = conn.url.replace(/\/[^/]+$/, "/CTA-new"), auth = { Authorization: `Basic ${Buffer.from(`${USER}:${APP}`).toString("base64")}` };
    if (DAV) { const r = await fetch(folder, { method: "MKCOL", headers: auth }); if (r.status !== 201) return `folder: ${r.status}`; }
    await a.ok("syncNow"); await b.ok("syncNow");
    const before = (await dav.read(conn)).text;
    cut = true; await a.add(account(20)); await b.add(account(21)); await sleep(500);
    await a.ok("syncStop"); await b.ok("syncStop"); cut = false;
    await a.open("?29"); await b.open("?29");
    await a.fill({ address: folder, user: USER, appPassword: APP, sharedPassword: PW2, sharedConfirm: PW2, masterPassword: LA });
    await a.click("#syncSubmit"); await agree(a);
    if (!(await a.until(`!document.getElementById("syncOn").hidden`))) return ["A", await a.text("syncSection")];
    await b.click('#syncForm input[value="connect"]');
    await b.fill({ address: folder, user: USER, appPassword: APP, sharedPassword: PW2, masterPassword: LOCAL });
    await b.click("#syncSubmit"); await agree(b);
    if (!(await b.until(`!document.getElementById("syncPreview").hidden`))) return ["B", await b.text("syncSection")];
    await b.click("#syncConnect"); await b.until(`!document.getElementById("syncOn").hidden`);
    await b.ok("syncNow"); await a.ok("syncNow");
    const [x, y] = [await a.names(), await b.names()];
    return (same(x, y) && x.includes("Example 20") && x.includes("Example 21") && (await dav.read(conn)).text === before) || [x, y];
  });
  if (process.env.CTA_OLD) await step("SV-34", "a connection made with the released version goes on after the update: no question, same permissions, edits in both directions", async () => {
    await b.ff.close(); b = null; b = await profile(9364, process.env.CTA_OLD);
    const version = `async () => [browser.runtime.getManifest().version, !!document.getElementById("syncConsent")]`, was = await b.ev(version);
    await b.ok("setup", { password: LOCAL, confirm: LOCAL }); await b.add(account(22)); await b.open("?2");
    await b.click('#syncForm input[value="connect"]');
    await b.fill({ address: conn.url.replace(/\/[^/]+$/, "/CTA-new"), user: USER, appPassword: APP, sharedPassword: PW2, masterPassword: LOCAL });
    await b.click("#syncSubmit"); await b.until(`!document.getElementById("syncPreview").hidden`);
    await b.click("#syncConnect"); if (!(await b.until(`!document.getElementById("syncOn").hidden`))) return ["old version", await b.text("syncSection")];
    await b.ok("syncNow"); const before = [await held(), await b.names()];
    await native.on(b, true); // a request would now show
    await b.update(process.env.CTA_SRC ?? join(ROOT, "src"));
    const is = await b.ev(version); await b.ok("unlock", { password: LOCAL }); await b.open("?46");
    const after = [await held(), await b.names()];
    await a.add(account(23)); await a.ok("syncNow");
    let down = false; for (let i = 0; i < 60 && !down; i++) { await b.ok("syncWake"); await sleep(300); down = (await b.names()).includes("Example 23"); }
    await b.add(account(24)); let up = false; for (let i = 0; i < 60 && !up; i++) { await a.ok("syncWake"); await sleep(300); up = (await a.names()).includes("Example 24"); }
    await b.click("#syncNow"); const ok = await synced(b);
    return (!was[1] && is[1] && same(before, after) && same(before[0], BOTH) && down && up && ok && !(await native.open(b))) || [was, is, before, after, down, up, ok];
  });
} catch (e) { record("SV-00", "run completed", false, e.message); } finally {
  clearTimeout(deadline);
  await Promise.all([a, b].map((d) => d?.ff.close().catch(() => {})));
  server.close(); server.closeAllConnections();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} checks passed (${DAV ? "Nextcloud" : "in-memory server"})`);
process.exit(ONLY || failed || results.length < (process.env.CTA_OLD ? 34 : 33) ? 1 : 0);
