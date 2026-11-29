// C1 spike: Chromium session-key options (PLAN-1.1 §6). Drives Chrome or Edge over the
// DevTools protocol on a pipe (no dependencies) and loads the test extension unpacked with
// Extensions.loadUnpacked (needs --enable-unsafe-extension-debugging and --remote-debugging-pipe).
// Throwaway profile, synthetic data only. Takes about 10 minutes (idle waits).
// Usage: node spikes/c1-chromium-session-key/run-spike.mjs [path-to-chrome-or-msedge.exe] [--port]
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const BROWSER = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), "cta-c1-"));

// --port: DevTools over a TCP port and --load-extension, for browsers whose launcher does not
// keep the pipe (observed with Microsoft Edge on Windows).
const PORT_MODE = process.argv.includes("--port");
const EXT_DIR = join(here, "extension");
const proc = spawn(BROWSER, [`--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
  ...(PORT_MODE ? ["--remote-debugging-port=9351", `--load-extension=${EXT_DIR}`] : ["--remote-debugging-pipe", "--enable-unsafe-extension-debugging"]),
  "about:blank"], { stdio: PORT_MODE ? "ignore" : ["ignore", "ignore", "ignore", "pipe", "pipe"] });
let nextId = 0, buf = "", sendRaw;
const pending = new Map();
const onMessage = (msg) => {
  const p = pending.get(msg.id);
  if (!p) return;
  pending.delete(msg.id);
  msg.error ? p.rej(new Error(`${p.method}: ${msg.error.message}`)) : p.res(msg.result);
};
if (PORT_MODE) {
  let ws;
  for (let i = 0; i < 60 && !ws; i++) {
    try {
      const { webSocketDebuggerUrl } = await (await fetch("http://127.0.0.1:9351/json/version")).json();
      ws = new WebSocket(webSocketDebuggerUrl);
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    } catch { ws = undefined; await sleep(500); }
  }
  if (!ws) throw new Error("DevTools port not reachable");
  ws.onmessage = (m) => onMessage(JSON.parse(m.data));
  sendRaw = (o) => ws.send(JSON.stringify(o));
} else {
  const [, , , toBrowser, fromBrowser] = proc.stdio;
  fromBrowser.on("data", (d) => {
    buf += d.toString("utf8");
    let i;
    while ((i = buf.indexOf("\0")) >= 0) { onMessage(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); }
  });
  sendRaw = (o) => toBrowser.write(JSON.stringify(o) + "\0");
}
const cdp = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const id = ++nextId;
  pending.set(id, { res, rej, method });
  sendRaw({ id, method, params, ...(sessionId ? { sessionId } : {}) });
});
// Extension ID: from loadUnpacked (pipe) or from the service worker target (port).
async function extensionId() {
  if (!PORT_MODE) return (await cdp("Extensions.loadUnpacked", { path: EXT_DIR })).id;
  for (let i = 0; i < 40; i++) {
    const t = (await cdp("Target.getTargets")).targetInfos.find((x) => x.type === "service_worker" && x.url.startsWith("chrome-extension://"));
    if (t) return new URL(t.url).host;
    await sleep(250);
  }
  throw new Error("extension service worker not found (--load-extension ignored?)");
}

const results = { startedAt: new Date().toISOString(), checks: [] };
const record = (id, name, verdict, details) => { results.checks.push({ id, name, verdict, details }); console.log(verdict.padEnd(6), id, name, JSON.stringify(details)); };

try {
  results.browser = (await cdp("Browser.getVersion")).product;
  const extId = await extensionId();
  const { targetId } = await cdp("Target.createTarget", { url: `chrome-extension://${extId}/page.html` });
  const { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true });
  await sleep(1500);
  const ev = async (expr) => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const send = (cmd) => ev(`send(${JSON.stringify(cmd)})`);

  // A1: generation and use in the worker.
  const g = await send("gen");
  record("C1-A1", "non-extractable AES-GCM key generated and used in the service worker",
    g.extractable === false && g.exportKeyRaw === "InvalidAccessError" && g.decrypts ? "PASS" : "FAIL", g);
  const inst0 = g.instanceId;

  // A2: does chrome.storage.session keep a CryptoKey (1.0's Firefox design)?
  const s = await send("sessionStore");
  record("C1-A2", "chrome.storage.session keeps a CryptoKey object", s.isCryptoKey ? "YES" : "NO", s);

  // A3: with activity every 10 s the same worker instance keeps the key.
  let a3 = true, last;
  for (let i = 0; i < 9; i++) { await sleep(10000); last = await send("decrypt"); a3 &&= last.instanceId === inst0 && last.decrypts === true; }
  record("C1-A3", "activity every 10 s for 90 s: same worker, key usable", a3 ? "PASS" : "FAIL", last);

  // A4: 45 s without any event: is the worker terminated and the key gone?
  await sleep(45000);
  const a4 = await send("decrypt");
  record("C1-A4", "45 s idle: worker restarted and the key is gone (fail-closed: locked)",
    a4.instanceId !== inst0 && a4.hasKey === false ? "OBSERVED" : "NOT_OBSERVED", { before: inst0, after: a4 });

  // A5: forced stop (as the browser may do at any time): key gone, nothing else breaks.
  const g5 = await send("gen");
  await cdp("ServiceWorker.enable", {}, sessionId);
  await cdp("ServiceWorker.stopAllWorkers", {}, sessionId);
  await sleep(1500);
  const a5 = await send("decrypt");
  record("C1-A5", "forced worker stop: new instance without the key", a5.instanceId !== g5.instanceId && a5.hasKey === false ? "OBSERVED" : "NOT_OBSERVED", { before: g5.instanceId, after: a5 });

  // A6: an open runtime port without traffic for 45 s.
  const g6 = await send("gen");
  await ev("openPort()");
  await sleep(45000);
  const a6 = await send("decrypt");
  await ev("closePort()");
  record("C1-A6", "open port without traffic, 45 s: does the key survive?", a6.instanceId === g6.instanceId && a6.hasKey ? "KEPT" : "LOST", { before: g6.instanceId, after: a6 });

  // A7: a 30 s alarm and no other event for 150 s.
  const g7 = await send("gen");
  await send("alarmOn");
  await sleep(150000);
  const a7 = await send("decrypt");
  await send("alarmOff");
  record("C1-A7", "30 s periodic alarm only, 150 s: does the key survive?", a7.instanceId === g7.instanceId && a7.hasKey ? "KEPT" : "LOST", { before: g7.instanceId, after: a7 });

  // A9: documented keepalive while unlocked: an extension API call every 20 s from the worker.
  const g9 = await send("gen");
  await send("keepaliveOn");
  await sleep(150000);
  const a9 = await send("decrypt");
  await send("keepaliveOff");
  record("C1-A9", "worker calls an extension API every 20 s, no other event, 150 s: does the key survive?", a9.instanceId === g9.instanceId && a9.hasKey ? "KEPT" : "LOST", { before: g9.instanceId, after: a9 });
  // A10: after the keepalive stops, the normal idle termination applies again (lock).
  await sleep(45000);
  const a10 = await send("decrypt");
  record("C1-A10", "keepalive stopped, 45 s idle: key gone again (locks as designed)", a10.instanceId !== g9.instanceId && a10.hasKey === false ? "OBSERVED" : "NOT_OBSERVED", { after: a10 });

  // A8: cost of an unlock (PBKDF2-SHA-256 600,000) in the worker.
  const times = [];
  for (let i = 0; i < 3; i++) times.push((await send("kdfTime")).ms);
  record("C1-A8", "PBKDF2 600,000 in the worker (ms, 3 runs)", "INFO", { ms: times });
} catch (e) {
  record("C1-ERR", "harness error", "ERROR", { message: e.message });
} finally {
  results.finishedAt = new Date().toISOString();
  mkdirSync(join(here, "results"), { recursive: true });
  const name = (results.browser ?? "unknown").replace(/[^A-Za-z0-9.]+/g, "-").toLowerCase();
  writeFileSync(join(here, "results", `${name}.json`), JSON.stringify(results, null, 2) + "\n");
  try { await cdp("Browser.close"); } catch { proc.kill(); }
  await sleep(1500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* profile lock */ }
}
