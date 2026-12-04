// R-cam stability diagnostics (owner request 2026-12-03): the Android smoke run lost WebDriver BiDi
// and adb 3 times, always at the live-camera probe after the route checks (QR-DEVICE-FINDINGS-3
// §6.2). This script runs WITHOUT CTA and repeats the suspected building blocks in isolation,
// interleaved, with a health check after each step:
//   V0 baseline: 30 bounded uiautomator dumps (as the probe polls for prompts)
//   V1 getUserMedia pending in a plain web page, plus the same dumps
//   V2 getUserMedia pending in a minimal throwaway extension page (not CTA), plus the dumps
//   V3 document picker opened by a real tap, 10 dumps, BACK (as the route checks)
// Health: BiDi browsingContext.getTree within 30 s and `adb shell echo` latency. On the first lost
// health check the host state is recorded (adb devices, emulator process, memory, load, emulator
// log tail) and the run stops. A continuous logcat stream is written by the workflow step.
// Env: GECKODRIVER, ANDROID_SERIAL, FENIX_PACKAGE, RESULTS_DIR, RCAM_ROUNDS (default 6).
// Synthetic page content only; no secrets exist in this run.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";

const GD = process.env.GECKODRIVER ?? "geckodriver";
const SERIAL = process.env.ANDROID_SERIAL ?? "emulator-5554";
const PKG = process.env.FENIX_PACKAGE ?? "org.mozilla.firefox";
const OUT = resolve(process.env.RESULTS_DIR ?? "test/android/results");
const ROUNDS = Number(process.env.RCAM_ROUNDS ?? 6);
const EXT_ID = "rcam-diag@cta-tests.invalid", UUID = "5c1d9e2a-7b3f-4e6d-8a0c-9f1e2d3c4b5a", BASE = `moz-extension://${UUID}/`;
const PAGE = "http://localhost:8766/"; // via adb reverse: localhost is a secure context (getUserMedia needs one)
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const adbRaw = (args, ms = 60_000) => spawnSync("adb", ["-s", SERIAL, ...args], { encoding: "utf8", timeout: ms });
const adb = (...a) => (adbRaw(a).stdout ?? "").trim();
const sh = (cmd) => (spawnSync("bash", ["-c", cmd], { encoding: "utf8", timeout: 20_000 }).stdout ?? "").trim();
const log = { startedAt: now(), rounds: ROUNDS, steps: [], lost: null, versions: {} };
const note = (o) => { log.steps.push({ at: now(), ...o }); console.log(JSON.stringify(o)); };

// Local web page: a file input (route V3) and a page for getUserMedia (V1). No external resources.
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>rcam diag</title>
<body style="margin:0;padding:24px;font:20px sans-serif"><p>rcam diag page</p><input id="pick" type="file" accept=".png,.jpg" style="font-size:28px;width:90%;height:120px"></body>`;
const server = createServer((req, res) => { res.setHeader("content-type", "text/html; charset=utf-8"); res.end(html); });
await new Promise((r) => server.listen(8766, "0.0.0.0", r));
spawnSync("adb", ["-s", SERIAL, "reverse", "tcp:8766", "tcp:8766"], { timeout: 20_000 });

// Minimal extension (not CTA): one page, no permissions; stored zip, built here.
function zip(files) {
  const parts = [], central = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text), comp = deflateRawSync(data), n = Buffer.from(name), crc = crc32(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, n, comp); central.push(c, n); off += 30 + n.length + comp.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 8); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}
const xpi = zip({
  "manifest.json": JSON.stringify({ manifest_version: 3, name: "rcam diag (test only)", version: "1.0", browser_specific_settings: { gecko: { id: EXT_ID }, gecko_android: {} },
    // Runs 47174278056 and 47177774716: WebDriver may not navigate a web tab to an extension page (even a
    // web-accessible one); as in the CTA harness, the extension opens its own page, and V2 uses that tab.
    background: { scripts: ["bg.js"] } }),
  "bg.js": `browser.tabs.create({ url: browser.runtime.getURL("diag.html") });`,
  "diag.html": `<!doctype html><meta charset="utf-8"><title>rcam diag ext</title><p>rcam diag extension page</p>`,
});

// geckodriver + BiDi (as android-smoke.mjs).
const gdLog = [];
const gd = spawn(GD, ["--port", "4444", "--android-storage", "app"], { stdio: ["ignore", "pipe", "pipe"] });
gd.stdout.on("data", (d) => gdLog.push(String(d))); gd.stderr.on("data", (d) => gdLog.push(String(d)));
let ws, nextId = 0; const pending = new Map();
const call = (method, params = {}, ms = 90_000) => new Promise((res, rej) => {
  const id = ++nextId; const t = setTimeout(() => { pending.delete(id); rej(new Error(`${method}: no answer within ${ms / 1000} s`)); }, ms);
  pending.set(id, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); }, method });
  ws.send(JSON.stringify({ id, method, params }));
});
const evalIn = async (ctx, expr, ms) => {
  const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(async () => JSON.stringify(await (${expr})))()` }, ms);
  if (r.type === "exception") throw new Error(r.exceptionDetails?.text ?? "exception");
  return JSON.parse(r.result.value);
};
function uiNodes() { // bounded exactly like android-smoke.mjs (a dump waiting for idle wedged adb once)
  adb("shell", "rm -f /sdcard/rcam-ui.xml; timeout 15 uiautomator dump /sdcard/rcam-ui.xml >/dev/null 2>&1 || pkill -f uiautomator");
  const xml = adb("shell", "cat", "/sdcard/rcam-ui.xml");
  const attr = (n, a) => { const i = n.indexOf(` ${a}="`); return i < 0 ? "" : n.slice(i + a.length + 3, n.indexOf('"', i + a.length + 3)); };
  return [...xml.matchAll(/<node [^>]*>/g)].map(([n]) => ({ text: attr(n, "text"), desc: attr(n, "content-desc"), bounds: attr(n, "bounds") }));
}
const tap = (n) => { const [x1, y1, x2, y2] = n.bounds.match(/\d+/g).map(Number); adb("shell", "input", "tap", String((x1 + x2) >> 1), String((y1 + y2) >> 1)); };
const DISMISS = ["OK", "Got it", "Not now", "Skip", "Maybe later", "No thanks", "Close", "Dismiss", "Continue", "Cancel"];
async function dismissUi() { for (let i = 0; i < 8; i++) { const hit = uiNodes().find((n) => n.bounds && DISMISS.some((d) => n.text.trim().toLowerCase() === d.toLowerCase())); if (!hit) return; tap(hit); await sleep(1200); } }

async function health(label) {
  const t0 = Date.now(); let bidi = null;
  try { await call("browsingContext.getTree", {}, 30_000); bidi = Date.now() - t0; } catch { bidi = null; }
  const t1 = Date.now(), e = adbRaw(["shell", "echo", "ok"], 10_000), adbMs = (e.stdout ?? "").trim() === "ok" ? Date.now() - t1 : null;
  const h = { health: label, bidiMs: bidi, adbMs };
  note(h);
  return bidi !== null && adbMs !== null;
}
function hostState() {
  return { adbDevices: sh("adb devices -l"), forward: sh("adb forward --list"), emulatorProcess: sh("pgrep -fa qemu-system | head -3"),
    memory: sh("free -m"), load: sh("uptime"), emulatorLogTail: sh("tail -40 emulator.log 2>/dev/null") };
}
const dumps = async (n) => { let ok = 0; for (let i = 0; i < n; i++) { if (uiNodes().length) ok++; await sleep(500); } return ok; };

let ctx;
async function step(round, variant, fn) {
  const t0 = Date.now(); let detail;
  try { detail = await fn(); } catch (e) { detail = { error: e.message }; }
  note({ round, variant, ms: Date.now() - t0, ...detail });
  if (!(await health(`after ${variant} round ${round}`))) { log.lost = { round, variant, at: now(), host: hostState() }; return false; }
  return true;
}
const V = {
  V0: async () => ({ dumps: await dumps(30) }),
  V1: async () => {
    await call("browsingContext.navigate", { context: ctx, url: PAGE, wait: "complete" });
    await evalIn(ctx, `Promise.resolve((() => { window.__g = "pending"; navigator.mediaDevices.getUserMedia({ video: true }).then((s) => { window.__g = "granted"; s.getTracks().forEach((t) => t.stop()); }, (e) => { window.__g = "rejected:" + e.name; }); return true; })())`, 20_000);
    const d = await dumps(30);
    const state = await evalIn(ctx, `Promise.resolve(window.__g)`, 20_000).catch((e) => "eval: " + e.message);
    const prompt = uiNodes().map((n) => n.text).find((t) => /camera|allow/i.test(t)) ?? null;
    // BACK only to close a visible prompt; a blind BACK caused mode B in run 47184912954.
    if (prompt) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(800); }
    return { dumps: d, gum: state, prompt };
  },
  V2: async () => {
    const ext = (await call("browsingContext.getTree", {}, 30_000)).contexts.find((c) => c.url.startsWith(BASE))?.context;
    if (!ext) return { error: "extension tab not found" };
    // No navigation: WebDriver refuses navigating even this tab (run 47183243648); the page is already loaded.
    const ctx = ext;
    await evalIn(ctx, `Promise.resolve((() => { window.__g = "pending"; navigator.mediaDevices.getUserMedia({ video: true }).then((s) => { window.__g = "granted"; s.getTracks().forEach((t) => t.stop()); }, (e) => { window.__g = "rejected:" + e.name; }); return true; })())`, 20_000);
    const d = await dumps(30);
    return { dumps: d, gum: await evalIn(ctx, `Promise.resolve(window.__g)`, 20_000).catch((e) => "eval: " + e.message) };
  },
  V3: async () => {
    await call("browsingContext.navigate", { context: ctx, url: PAGE, wait: "complete" });
    await sleep(800);
    const input = uiNodes().find((n) => /browse|choose|no file/i.test(n.text + n.desc) && n.bounds) ?? null;
    if (input) tap(input); else adb("shell", "input", "tap", "540", "400");
    await sleep(2500);
    const top = adb("shell", "dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'");
    const d = await dumps(10);
    if (!top.includes(PKG)) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(1200); } // close the picker only
    return { tappedInput: !!input, picker: /documentsui/i.test(top), dumps: d };
  },
};

let exitCode = 0;
try {
  for (let i = 0; i < 40; i++) { try { await fetch("http://127.0.0.1:4444/status"); break; } catch { await sleep(250); } }
  const created = await (await fetch("http://127.0.0.1:4444/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ capabilities: { alwaysMatch: {
    webSocketUrl: true, "moz:firefoxOptions": { androidPackage: PKG, androidDeviceSerial: SERIAL, prefs: { "extensions.webextensions.uuids": JSON.stringify({ [EXT_ID]: UUID }) } } } } }) })).json();
  if (!created.value?.capabilities) throw new Error("session: " + JSON.stringify(created.value).slice(0, 300));
  log.versions.browser = `${created.value.capabilities.browserName} ${created.value.capabilities.browserVersion}`;
  ws = new WebSocket(created.value.capabilities.webSocketUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (m) => { const msg = JSON.parse(m.data); const p = pending.get(msg.id); if (!p) return; pending.delete(msg.id); msg.type === "error" ? p.rej(new Error(`${p.method}: ${msg.error} ${msg.message}`)) : p.res(msg.result); };
  await call("session.new", { capabilities: {} }).catch(() => {});
  await sleep(3000); await dismissUi();
  const inst = await call("webExtension.install", { extensionData: { type: "base64", value: xpi.toString("base64") } }).catch((e) => ({ error: e.message }));
  note({ install: inst });
  ctx = (await call("browsingContext.getTree", {})).contexts.at(-1).context;
  await health("start");
  outer: for (const camera of [false, true]) {
    if (camera) { adb("shell", "pm", "grant", PKG, "android.permission.CAMERA"); note({ cameraPermissionGranted: true }); }
    for (let r = 1; r <= ROUNDS / 2; r++) {
      for (const v of ["V0", "V1", "V2", "V3"]) {
        if (!(await step(`${camera ? "cam" : "nocam"}-${r}`, v, V[v]))) break outer;
      }
    }
  }
} catch (e) {
  log.error = e.message; exitCode = 1;
} finally {
  log.finishedAt = now();
  const healthy = log.steps.filter((s) => s.health);
  log.summary = { steps: log.steps.filter((s) => s.variant).length, healthChecks: healthy.length, lost: log.lost ? `${log.lost.variant} in round ${log.lost.round}` : "none",
    maxAdbMs: Math.max(0, ...healthy.map((s) => s.adbMs ?? 0)), maxBidiMs: Math.max(0, ...healthy.map((s) => s.bidiMs ?? 0)) };
  writeFileSync(join(OUT, "rcam-diag.json"), JSON.stringify(log, null, 2) + "\n");
  writeFileSync(join(OUT, "geckodriver-rcam.log"), gdLog.join(""));
  console.log("SUMMARY", JSON.stringify(log.summary));
  try { gd.kill(); } catch { /* gone */ }
  server.close();
  process.exit(exitCode);
}
