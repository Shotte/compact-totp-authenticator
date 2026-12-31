// Minimal Chrome DevTools protocol client for Chromium checks (no dependencies).
// Pipe transport (default) loads the extension with Extensions.loadUnpacked; the port transport
// (--port) uses --load-extension, for launchers that drop the pipe (seen with Edge on Windows).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// #75 B2: shutdown is synchronised with the real process exit instead of a fixed pause, so a
// relaunch with the same profile never meets the previous instance. Both waits are bounded.
export function waitForExit(proc, timeoutMs) {
  if (proc.exitCode !== null || proc.signalCode !== null) return Promise.resolve(true);
  return new Promise((res) => {
    const timer = setTimeout(() => { proc.off("exit", done); res(false); }, timeoutMs);
    function done() { clearTimeout(timer); res(true); }
    proc.once("exit", done);
  });
}
// Chromium holds `lockfile` in the user-data directory on Windows while a browser uses the profile.
export async function waitForLockRelease(profile, timeoutMs, file = "lockfile") {
  const t = Date.now(), path = join(profile, file);
  const seen = existsSync(path);
  while (existsSync(path)) {
    if (Date.now() - t >= timeoutMs) return { released: false, seen, ms: Date.now() - t };
    await sleep(100);
  }
  return { released: true, seen, ms: Date.now() - t };
}

// Browser events kept for failure diagnostics (#75): downloads (to find the source of foreign
// files such as downloads.htm), target and worker lifecycle. Bounded ring buffer, no payloads.
const KEPT_EVENTS = new Set(["Browser.downloadWillBegin", "Browser.downloadProgress", "Target.targetCreated", "Target.targetDestroyed",
  "Target.targetCrashed", "Target.detachedFromTarget", "Inspector.detached", "Inspector.targetCrashed"]);
// #115: page exceptions and console errors of attached extension pages (Runtime must be enabled
// on that session). Only a shortened, sanitized message: digit runs and Base32-like runs are
// masked, so no TOTP code or secret can end up in the results.
const sanitize = (text) => String(text ?? "").slice(0, 240).replace(/\d{4,}/g, "#").replace(/[A-Z2-7]{16,}/g, "<b32>");
function keepEvent(log, t0, { method, params = {}, sessionId }) {
  if (method === "Runtime.exceptionThrown") {
    const d = params.exceptionDetails ?? {};
    log.push({ ms: Date.now() - t0, method, sessionId, text: sanitize(d.exception?.description ?? d.text), url: d.url?.replace(/^chrome-extension:\/\/[^/]+/, "") });
  } else if (method === "Runtime.consoleAPICalled" && (params.type === "error" || params.type === "warning" || params.type === "assert")) {
    log.push({ ms: Date.now() - t0, method, sessionId, type: params.type, text: sanitize((params.args ?? []).map((a) => a.value ?? a.description ?? a.type).join(" ")) });
  }
  if (log.length > 300) log.splice(0, log.length - 300);
  // Requests to the network, only where a check enabled the Network domain (#193).
  if (method === "Network.requestWillBeSent" && /^https?:/.test(params.request.url)) { log.push({ ms: Date.now() - t0, method, url: params.request.url }); return; }
  if (!KEPT_EVENTS.has(method)) return;
  if (method === "Browser.downloadProgress" && params.state === "inProgress") return;
  const info = params.targetInfo ?? {};
  log.push({ ms: Date.now() - t0, method, url: params.url ?? info.url, type: info.type, targetId: params.targetId ?? info.targetId,
    file: params.suggestedFilename, state: params.state, guid: params.guid, reason: params.reason ?? params.status });
  if (log.length > 300) log.splice(0, log.length - 300);
}

// A failed launch says in which phase it failed and after how long (#75), and leaves nothing
// behind: the browser process is killed and a profile created here is removed.
export async function launchChromium({ browser, extensionDir, installed, profile, port = false, debugPort = 9361, lang, args: extraArgs = [] }) {
  const t0 = Date.now(), ownProfile = !profile;
  profile ??= mkdtempSync(join(tmpdir(), "cta-chromium-"));
  const args = [`--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", ...(process.env.CHROMIUM_HEADLESS ? ["--headless=new"] : []), ...(lang ? [`--lang=${lang}`] : []), ...extraArgs,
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
    // Edge also runs built-in extensions with service workers: pick ours by its manifest, never
    // the first worker found (a wrong id opened a built-in extension's page, RC1 2-5 on Edge 159).
    const want = JSON.parse(readFileSync(join(extensionDir, "manifest.json"), "utf8"));
    const rejected = new Set();
    for (let i = 0; i < 40 && !extensionId; i++) {
      const hosts = new Set((await cdp("Target.getTargets")).targetInfos
        .filter((x) => x.type === "service_worker" && x.url.startsWith("chrome-extension://")).map((x) => new URL(x.url).host));
      for (const host of hosts) {
        if (rejected.has(host)) continue;
        const { targetId } = await cdp("Target.createTarget", { url: `chrome-extension://${host}/manifest.json` });
        let text = "";
        try { const s = await attach(targetId); await sleep(300); text = await evaluate(s, "document.body?.innerText ?? ''"); } catch { /* not readable */ }
        await cdp("Target.closeTarget", { targetId }).catch(() => {});
        let parsed;
        try { parsed = JSON.parse(text); } catch { continue; } // not loaded yet or not readable: retry
        if (isDeepStrictEqual(parsed, want)) { extensionId = host; break; }
        rejected.add(host);
      }
      if (!extensionId) await sleep(250);
    }
    if (!extensionId) throw new Error("extension not loaded (--load-extension ignored?)");
  } else if (installed) { // { id, versions }: the browser installs it by itself (#193); wait until one of them runs
    for (let i = 0; i < 60 && !extensionId; i++) {
      const { targetId } = await cdp("Target.createTarget", { url: `chrome-extension://${installed.id}/options/options.html` });
      try { const s = await attach(targetId); await sleep(400); if (installed.versions.includes(await evaluate(s, "browser.runtime.getManifest().version"))) extensionId = installed.id; } catch { /* not yet */ }
      await cdp("Target.closeTarget", { targetId }).catch(() => {});
    }
    if (!extensionId) {
      const { targetId } = await cdp("Target.createTarget", { url: "chrome://extensions/" }), s = await attach(targetId);
      await sleep(1500);
      const info = await evaluate(s, `chrome.developerPrivate.getExtensionInfo("${installed.id}").then((e) => [e.version, e.state, e.location, Object.entries(e.disableReasons).filter(([, v]) => v)], (e) => e.message)`).catch((e) => e.message);
      throw new Error(`extension not installed by the browser: ${JSON.stringify(installed)}, state ${JSON.stringify(info)}`);
    }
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
  // The process that owns the browser windows. With Edge the spawned launcher hands over to
  // another process, so proc.pid has no window (OS-level input needs this PID).
  const browserPid = async () => (await cdp("SystemInfo.getProcessInfo").catch(() => null))?.processInfo?.find((p) => p.type === "browser")?.id ?? proc.pid;
  // Returns the shutdown record. With keepProfile (a relaunch follows), an instance that does not
  // exit or a profile lock that is not released is an explicit error (phase "close").
  async function close({ keepProfile = false, exitTimeoutMs = 20_000, lockTimeoutMs = 5_000 } = {}) {
    const t = Date.now();
    let how = "Browser.close";
    try { await cdp("Browser.close"); } catch (e) { how = `kill (Browser.close failed: ${e.message})`; proc.kill(); }
    let exited = await waitForExit(proc, exitTimeoutMs);
    if (!exited) { how += `; killed after ${exitTimeoutMs} ms`; proc.kill(); exited = await waitForExit(proc, 5_000); }
    const exitMs = Date.now() - t;
    const lock = exited ? await waitForLockRelease(profile, lockTimeoutMs) : { released: false, seen: null, ms: 0 };
    const record = { how, exited, exitMs, lockSeen: lock.seen, lockReleased: lock.released, lockMs: lock.ms };
    if (keepProfile && (!exited || !lock.released)) {
      throw Object.assign(new Error(`browser shutdown incomplete: ${JSON.stringify(record)}`), { phase: "close", shutdown: record });
    }
    if (!keepProfile) { try { rmSync(profile, { recursive: true, force: true }); } catch { /* lock */ } }
    return record;
  }
  return { cdp, extensionId, version, profile, attach, evaluate, openTab, targets, browserPid, close, proc, launch, events: () => [...events], elapsed: () => Date.now() - t0 };
  }
}

