// Minimal Chrome DevTools protocol client for Chromium checks (no dependencies).
// Pipe transport (default) loads the extension with Extensions.loadUnpacked; the port transport
// (--port) uses --load-extension, for launchers that drop the pipe (seen with Edge on Windows).
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Browser events kept for failure diagnostics (#75): downloads (to find the source of foreign
// files such as downloads.htm), target and worker lifecycle. Bounded ring buffer, no payloads.
const KEPT_EVENTS = new Set(["Browser.downloadWillBegin", "Browser.downloadProgress", "Target.targetCreated", "Target.targetDestroyed",
  "Target.targetCrashed", "Target.detachedFromTarget", "Inspector.detached", "Inspector.targetCrashed"]);
function keepEvent(log, t0, { method, params = {} }) {
  if (!KEPT_EVENTS.has(method)) return;
  if (method === "Browser.downloadProgress" && params.state === "inProgress") return;
  const info = params.targetInfo ?? {};
  log.push({ ms: Date.now() - t0, method, url: params.url ?? info.url, type: info.type, targetId: params.targetId ?? info.targetId,
    file: params.suggestedFilename, state: params.state, reason: params.reason ?? params.status });
  if (log.length > 300) log.splice(0, log.length - 300);
}

// A failed launch says in which phase it failed and after how long (#75), and leaves nothing
// behind: the browser process is killed and a profile created here is removed.
export async function launchChromium({ browser, extensionDir, profile, port = false, debugPort = 9361 }) {
  const t0 = Date.now(), ownProfile = !profile;
  profile ??= mkdtempSync(join(tmpdir(), "cta-chromium-"));
  const args = [`--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
    ...(port ? [`--remote-debugging-port=${debugPort}`, `--load-extension=${extensionDir}`] : ["--remote-debugging-pipe", "--enable-unsafe-extension-debugging"]),
    "about:blank"];
  let phase = "spawn", proc;
  try {
    return await start();
  } catch (e) {
    e.phase ??= phase;
    e.elapsedMs ??= Date.now() - t0;
    try { proc?.kill(); } catch { /* gone */ }
    if (ownProfile) { await sleep(1000); try { rmSync(profile, { recursive: true, force: true }); } catch { /* lock */ } }
    throw e;
  }
  async function start() {
  proc = spawn(browser, args, { stdio: port ? "ignore" : ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  phase = "connect";
  let nextId = 0, buf = "", sendRaw;
  const pending = new Map(), events = [];
  const onMessage = (msg) => {
    if (msg.id === undefined && msg.method) return keepEvent(events, t0, msg);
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
  phase = "load-extension";
  if (port) {
    for (let i = 0; i < 40 && !extensionId; i++) {
      const t = (await cdp("Target.getTargets")).targetInfos.find((x) => x.type === "service_worker" && x.url.startsWith("chrome-extension://"));
      if (t) extensionId = new URL(t.url).host; else await sleep(250);
    }
    if (!extensionId) throw new Error("extension not loaded (--load-extension ignored?)");
  } else {
    extensionId = (await cdp("Extensions.loadUnpacked", { path: extensionDir })).id;
  }
  phase = "ready";
  const version = (await cdp("Browser.getVersion")).product;
  await cdp("Target.setDiscoverTargets", { discover: true }).catch(() => {});
  const launch = { transport: port ? "port" : "pipe", readyMs: Date.now() - t0 };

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
  return { cdp, extensionId, version, profile, attach, evaluate, openTab, targets, close, proc, launch, events: () => [...events] };
  }
}

// Pretest recovery (#75): the FIRST launch of a run, with a fresh profile, may be restarted once
// when it fails inside launchChromium (browser start, DevTools connection, extension loading).
// Nothing else is retried: not a relaunch during the tests (same profile), not a check. The
// original failure is kept in br.recovery and must be reported by the caller.
export const RECOVERABLE_PHASES = ["spawn", "connect", "load-extension", "ready"];
export function isPretestLaunchFailure(e, opts) {
  return !opts.profile && RECOVERABLE_PHASES.includes(e?.phase);
}
export async function launchWithPretestRecovery(opts, { launch = launchChromium, wait = sleep, log = console.log } = {}) {
  try {
    return await launch(opts);
  } catch (e) {
    if (!isPretestLaunchFailure(e, opts)) throw e;
    const firstError = { message: e.message, phase: e.phase, elapsedMs: e.elapsedMs };
    log(`RECOVERY   pretest browser start failed (${e.phase}, ${e.elapsedMs} ms): ${e.message}; one restart with a fresh profile`);
    await wait(3000);
    try {
      const br = await launch({ ...opts, profile: undefined });
      br.recovery = { restarts: 1, firstError };
      return br;
    } catch (e2) {
      e2.message = `${e2.message} (after one pretest restart; first failure: ${firstError.phase}: ${firstError.message})`;
      e2.recovery = { restarts: 1, firstError, recovered: false };
      throw e2;
    }
  }
}
