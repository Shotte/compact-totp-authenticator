// Shared vault (#24) in real Firefox: two fresh profiles, one server over HTTPS (self-signed, only for
// this test). Synthetic data only.
//   node test/browser/shared-vault.mjs                      in-memory WebDAV server
//   CTA_DAV=http://localhost:8080 CTA_DAV_USER=… CTA_DAV_PASSWORD=… node …   a real, disposable Nextcloud
// The HTTPS end point lives in this process, so it can cut the connection to simulate an offline device.
import { createServer } from "node:https";
import { request as httpRequest } from "node:http";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchFirefox, sleep } from "./bidi.mjs";
import { fakeWebdav } from "../helpers/fake-webdav.mjs";
import { createWebdav, fileUrl } from "../../src/lib/webdav.js";
import { MAX_SHARED_LENGTH } from "../../src/lib/shared-file.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const FIREFOX = process.env.FIREFOX_BIN ?? { win32: "C:/Program Files/Mozilla Firefox/firefox.exe", darwin: "/Applications/Firefox.app/Contents/MacOS/firefox" }[process.platform] ?? "firefox";
const OUT = process.env.RESULTS_DIR; // screenshots
const DAV = process.env.CTA_DAV, USER = process.env.CTA_DAV_USER ?? "tester", APP = process.env.CTA_DAV_PASSWORD ?? "synthetic-app-password";
const PW = "synthetic-shared-24-a", LOCAL = "synthetic-local-24-b";
const results = [];
const record = (id, name, ok, detail = "") => { results.push({ id, ok }); console.log(`${ok ? "PASS" : "FAIL"} ${id} ${name}${ok ? "" : ` ${JSON.stringify(detail)}`}`); };

// HTTPS end point: the in-memory server or a proxy to the real one.
const dir = mkdtempSync(join(tmpdir(), "cta-dav-"));
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost",
  "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem")], { stdio: "ignore", env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
const fake = fakeWebdav({ user: USER, password: APP, now: Date.now });
let cut = false;
// Requests and version headers for a failure report; never the Authorization header or a body.
const wire = [];
const trace = (req, status, h = {}) => wire.push([req.method, req.url.slice(-24), ...["if-match", "if-none-match", "accept-encoding", "origin"].map((k) => `${k}=${req.headers[k] ?? "-"}`), "->", status, ...["etag", "oc-etag", "content-encoding"].map((k) => `${k}=${h[k] ?? "-"}`)].join(" "));
const server = createServer({ key: readFileSync(join(dir, "key.pem")), cert: readFileSync(join(dir, "cert.pem")) }, async (req, res) => {
  if (cut) { req.socket.destroy(); return; }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  if (DAV) {
    const up = httpRequest(new URL(req.url, DAV), { method: req.method, headers: { ...req.headers, host: new URL(DAV).host } }, (r) => { trace(req, r.statusCode, r.headers); res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    up.on("error", () => res.destroy());
    up.end(body);
    return;
  }
  const r = fake.handle(req.method, `https://${req.headers.host}${req.url}`, req.headers, body.toString());
  trace(req, r.status, r.headers);
  res.writeHead(r.status, r.headers).end(r.body);
});
await new Promise((ok) => server.listen(0, "localhost", ok));
const ADDRESS = `https://localhost:${server.address().port}`;
const conn = { url: fileUrl(ADDRESS, USER), user: USER, password: APP };

// 1. The server itself: conditional writes, with the extension's own transport code.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"; // this process only: the certificate above
const dav = createWebdav({ fetch: (...a) => fetch(...a), maxLength: MAX_SHARED_LENGTH });
const step = async (id, name, fn) => { try { const d = await fn(); record(id, name, d === true, d); } catch (e) { record(id, name, false, e.reason ?? e.message); }
  if (!results.at(-1).ok && !traced) { traced = true; console.log(wire.slice(-16).join("\n")); } }; // the first failure explains the rest
let traced = false;
await step("SV-01", "conditional writes: create once, replace only the known version", async () => { await dav.check(conn); return true; });
await step("SV-02", "wrong app password is refused as such", async () => { try { await dav.read({ ...conn, password: "wrong" }); return "accepted"; } catch (e) { return e.reason === "sync-login" || e.reason; } });

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const account = (n, name = `Example ${n}`) => ({ name, url: "", secret: "A".repeat(15) + B32[n] });
async function profile(port) {
  const ff = await launchFirefox({ firefox: FIREFOX, port, prefs: { "extensions.webextOptionalPermissionPrompts": false, "intl.locale.requested": process.env.CTA_LANG ?? "en-US" } });
  const { call } = ff;
  await call("session.new", { capabilities: { alwaysMatch: { acceptInsecureCerts: true } } });
  const { extension } = await call("webExtension.install", { extensionData: { type: "path", path: process.env.CTA_SRC ?? join(ROOT, "src") } });
  const evaluate = async (context, src) => { const r = await call("script.evaluate", { target: { context }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` });
    if (r.type === "exception") throw new Error(r.exceptionDetails.text); return JSON.parse(r.result.value); };
  const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
  const uuid = await evaluate(top, `async () => JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids"))[${JSON.stringify(extension)}]`);
  const { context } = await call("browsingContext.create", { type: "tab" });
  const ev = (src) => evaluate(context, src);
  const d = {
    ff, ev,
    open: async (q = "") => { await call("browsingContext.navigate", { context, url: `moz-extension://${uuid}/options/options.html${q}#vault`, wait: "complete" }); await d.until(`!!document.body.dataset.state`); },
    until: async (cond, ms = 20_000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await ev(`async () => !!(${cond})`)) return true; await sleep(150); } return false; },
    send: (cmd, args = {}) => ev(`async () => browser.runtime.sendMessage(${JSON.stringify({ cmd, ...args })})`),
    ok: async (cmd, args) => { const r = await d.send(cmd, args); if (!r.ok) throw new Error(`${cmd}: ${r.error} ${r.reason}`); return r.result; },
    names: async () => (await d.ok("listAccounts")).accounts.map((a) => a.name).sort(),
    add: async (a) => d.ok("addAccount", { account: a, revision: (await d.ok("listAccounts")).revision }),
    change: async (name, patch) => { const { accounts, revision } = await d.ok("listAccounts"); const id = accounts.find((a) => a.name === name).id;
      return patch ? d.ok("updateAccount", { id, patch, revision }) : d.ok("deleteAccount", { id, revision }); },
    click: async (sel) => { // a real pointer click: permissions.request() needs a user gesture
      await ev(`async () => { document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: "center" }); }`);
      const r = await call("script.evaluate", { target: { context }, awaitPromise: false, expression: `document.querySelector(${JSON.stringify(sel)})`, resultOwnership: "root" });
      await call("input.performActions", { context, actions: [{ type: "pointer", id: "m", parameters: { pointerType: "mouse" }, actions: [
        { type: "pointerMove", x: 0, y: 0, origin: { type: "element", element: { sharedId: r.result.sharedId } } }, { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] }); },
    fill: (values) => ev(`async () => { const e = document.getElementById("syncForm").elements; for (const [k, v] of Object.entries(${JSON.stringify(values)})) e[k].value = v; }`),
    shot: async (name) => { if (!OUT) return; mkdirSync(OUT, { recursive: true });
      const s = await call("browsingContext.captureScreenshot", { context, origin: "document" }).catch(() => null); if (s) writeFileSync(join(OUT, `shared-vault-${name}.png`), Buffer.from(s.data, "base64")); },
    text: (id) => ev(`async () => document.getElementById("${id}").innerText`),
  };
  await d.open("?1");
  return d;
}
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

let a, b;
const deadline = setTimeout(() => { console.log("FAIL SV-00 no result in time"); process.exit(1); }, 230_000);
try {
  [a, b] = await Promise.all([profile(9361), profile(9362)]);
  await step("SV-03", "device A creates the shared vault in the Vault tab", async () => {
    await a.ok("setup", { password: PW, confirm: PW });
    await a.add(account(1)); await a.add(account(2));
    await a.open("?2");
    await a.fill({ address: ADDRESS, user: USER, appPassword: APP, masterPassword: PW });
    if (await a.ev(`async () => document.getElementById("syncSharedLabel").offsetHeight`)) return "field for connecting shown while creating";
    await a.shot("create");
    await a.click("#syncSubmit");
    if (!(await a.until(`!document.getElementById("syncOn").hidden`))) return [await a.text("syncStatus"), await a.text("syncSetup")];
    await a.shot("connected");
    const granted = await a.ev(`async () => browser.permissions.getAll()`);
    return (same(granted.origins, ["https://localhost/*"]) && same(granted.data_collection, ["authenticationInfo"])) || granted;
  });
  await step("SV-04", "the file on the server holds no name, secret, user or password in clear text", async () => {
    const { text } = await dav.read(conn);
    return !["Example", account(1).secret, APP, PW].some((x) => text.includes(x));
  });
  await step("SV-05", "a fresh profile with one entry sees what will be merged; nothing changes before", async () => {
    await b.ok("setup", { password: LOCAL, confirm: LOCAL });
    await b.add(account(9, "Only on B"));
    await b.open("?2");
    await b.click('#syncForm input[value="connect"]');
    await b.fill({ address: ADDRESS, user: USER, appPassword: APP, sharedPassword: PW, masterPassword: LOCAL });
    await b.click("#syncSubmit");
    if (!(await b.until(`!document.getElementById("syncPreview").hidden`))) return await b.text("syncSection");
    await b.shot("preview");
    const list = await b.text("syncPreviewList");
    return (["Example 1", "Example 2", "Only on B"].every((n) => list.includes(n)) && same(await b.names(), ["Only on B"])) || list;
  });
  await step("SV-06", "after connecting, B has all entries and opens with the shared password only", async () => {
    await b.click("#syncConnect");
    await b.until(`!document.getElementById("syncOn").hidden`);
    const names = await b.names();
    await b.ok("lock");
    const old = await b.send("unlock", { password: LOCAL });
    await b.ok("unlock", { password: PW });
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
    return (same(x, y) && !x.some((n) => ["Example 2", "Example 3", "Edited offline"].includes(n)) && review.some((r) => r.name === "Edited offline" && r.deleted)) || [x, y, review];
  });
  await step("SV-10", "both upload at the same moment: neither update is lost", async () => {
    cut = true; await a.add(account(5)); await b.add(account(6)); await sleep(500); cut = false;
    await Promise.all([a.ok("syncNow"), b.ok("syncNow")]); await a.ok("syncNow"); await b.ok("syncNow");
    const [x, y] = [await a.names(), await b.names()];
    return (same(x, y) && x.includes("Example 5") && x.includes("Example 6")) || [x, y];
  });
  await step("SV-11", "without a connection the codes are there at once and the tab says why", async () => {
    cut = true;
    await a.ok("lock"); await a.ok("unlock", { password: PW });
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
  await step("SV-13", "a third, empty profile opens the vault with only the file and the password", async () => {
    await b.ff.close(); b = null;
    b = await profile(9363);
    await b.ok("setup", { password: LOCAL, confirm: LOCAL });
    await b.open("?2");
    await b.click('#syncForm input[value="connect"]');
    await b.fill({ address: ADDRESS, user: USER, appPassword: APP, sharedPassword: PW, masterPassword: LOCAL });
    await b.click("#syncSubmit");
    await b.until(`!document.getElementById("syncPreview").hidden`);
    await b.click("#syncConnect");
    await b.until(`!document.getElementById("syncOn").hidden`);
    const codes = async (d) => (await d.ok("getCodes")).codes.map((c) => `${c.name} ${c.code}`).sort();
    let x, y;
    for (let i = 0; i < 2; i++) { [x, y] = [await codes(a), await codes(b)]; if (same(x, y)) break; } // a period may end in between
    return (same(x, y) && x.length > 0) || [x.length, y.length];
  });
} catch (e) { record("SV-00", "run completed", false, e.message); } finally {
  clearTimeout(deadline);
  await Promise.all([a, b].map((d) => d?.ff.close().catch(() => {})));
  server.close(); server.closeAllConnections();
  rmSync(dir, { recursive: true, force: true });
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed}/${results.length} checks passed (${DAV ? "Nextcloud" : "in-memory server"})`);
process.exit(failed || results.length < 13 ? 1 : 0);
