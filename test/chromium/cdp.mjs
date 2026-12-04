// Minimal Chrome DevTools protocol client for Chromium checks (no dependencies).
// Pipe transport (default) loads the extension with Extensions.loadUnpacked; the port transport
// (--port) uses --load-extension, for launchers that drop the pipe (seen with Edge on Windows).
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launchChromium({ browser, extensionDir, profile, port = false, debugPort = 9361 }) {
  profile ??= mkdtempSync(join(tmpdir(), "cta-chromium-"));
  const args = [`--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
    ...(port ? [`--remote-debugging-port=${debugPort}`, `--load-extension=${extensionDir}`] : ["--remote-debugging-pipe", "--enable-unsafe-extension-debugging"]),
    "about:blank"];
  const proc = spawn(browser, args, { stdio: port ? "ignore" : ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  let nextId = 0, buf = "", sendRaw;
  const pending = new Map();
  const onMessage = (msg) => {
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    msg.error ? p.rej(new Error(`${p.method}: ${msg.error.message}`)) : p.res(msg.result);
  };
  if (port) {
    let ws;
    for (let i = 0; i < 60 && !ws; i++) {
      try {
        const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json();
        ws = new WebSocket(webSocketDebuggerUrl);
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
      } catch { ws = undefined; await sleep(500); }
    }
    if (!ws) { proc.kill(); throw new Error("DevTools port not reachable"); }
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
  // Every call has a deadline, so a browser that stops answering fails the run instead of
  // hanging it (seen once with Edge on CI: the job hit its 30-minute limit).
  const CALL_TIMEOUT_MS = 90_000;
  const cdp = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); rej(new Error(`${method}: no answer within ${CALL_TIMEOUT_MS / 1000} s`)); }, CALL_TIMEOUT_MS);
    pending.set(id, { res: (v) => { clearTimeout(timer); res(v); }, rej: (e) => { clearTimeout(timer); rej(e); }, method });
    sendRaw({ id, method, params, ...(sessionId ? { sessionId } : {}) });
  });

  let extensionId;
  if (port) {
    for (let i = 0; i < 40 && !extensionId; i++) {
      const t = (await cdp("Target.getTargets")).targetInfos.find((x) => x.type === "service_worker" && x.url.startsWith("chrome-extension://"));
      if (t) extensionId = new URL(t.url).host; else await sleep(250);
    }
    if (!extensionId) throw new Error("extension not loaded (--load-extension ignored?)");
  } else {
    extensionId = (await cdp("Extensions.loadUnpacked", { path: extensionDir })).id;
  }
  const version = (await cdp("Browser.getVersion")).product;

  async function attach(targetId) { return (await cdp("Target.attachToTarget", { targetId, flatten: true })).sessionId; }
  async function evaluate(sessionId, expression) {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  async function openTab(path) {
    const { targetId } = await cdp("Target.createTarget", { url: `chrome-extension://${extensionId}/${path}` });
    const sessionId = await attach(targetId);
    for (let i = 0; i < 40; i++) { try { if (await evaluate(sessionId, "document.readyState") === "complete") break; } catch { /* loading */ } await sleep(100); }
    return { targetId, sessionId, ev: (e) => evaluate(sessionId, e) };
  }
  const targets = async () => (await cdp("Target.getTargets")).targetInfos;
  async function close({ keepProfile = false } = {}) {
    try { await cdp("Browser.close"); } catch { proc.kill(); }
    await sleep(2000);
    if (!keepProfile) { try { rmSync(profile, { recursive: true, force: true }); } catch { /* lock */ } }
  }
  return { cdp, extensionId, version, profile, attach, evaluate, openTab, targets, close, proc };
}
