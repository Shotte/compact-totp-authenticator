// Event page wiring. All logic lives in lib/service.js. This is the only file that hands
// browser.storage.session to code; pages never read it (they would receive the key).
import { createService } from "./lib/service.js";
import { session } from "./platform/index.js";
import { MAX_URI_LENGTH, MAX_MIGRATION_URI_LENGTH, isMigrationUri } from "./lib/otpauth.js";
import { createScanSources } from "./lib/scan-source.js";
import { createScanTabs, SCAN_METHODS } from "./lib/scan-tab.js";
import { RP_ID } from "./lib/codeview.js";
import { createWebdav, accessTo, covers } from "./lib/webdav.js";
import { MAX_SHARED_LENGTH } from "./lib/shared-file.js";

// #193: may CTA use the shared vault's server? In doubt no. A withdrawal is remembered: Chromium brings access that
// was withdrawn in its settings back at the next start. It ends when the user agrees again (options/sync.js)
// or gives access to this server back in the browser: onAdded below keeps what was given, in memory only, because
// the server's name is in the vault, which may be locked then.
async function serverAllowed(url) {
  const has = await browser.permissions.contains(accessTo(url)).catch(() => null);
  if (has === false) await browser.storage.local.set({ sync_withdrawn: true });
  if (has !== true) return false;
  if (!(await browser.storage.local.get("sync_withdrawn")).sync_withdrawn) return true;
  const { sync_regranted = [] } = await browser.storage.session.get("sync_regranted");
  if (!sync_regranted.some((o) => covers(o, url))) return false;
  await browser.storage.local.remove("sync_withdrawn");
  return true;
}
const isServer = (p) => !!p.data_collection?.length || !!p.origins?.some((o) => !o.includes(RP_ID));

const service = createService({
  session,
  local: browser.storage.local,
  alarms: browser.alarms,
  onPolicy: () => configureIdle(), // a session start or a security change can change the interval
  // #24: only where the manifest can ask for a server's host permission (#193: Chromium too).
  transport: browser.runtime.getManifest().optional_host_permissions?.includes("https://*/*")
    ? createWebdav({ fetch: (...a) => fetch(...a), maxLength: MAX_SHARED_LENGTH,
      allowed: serverAllowed }) : null,
});

// Belt and braces: session storage is memory-only, but never trust it across restarts.
browser.runtime.onStartup.addListener(() => browser.storage.session.clear());

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "autolock") service.onAlarm();
  if (alarm.name === "sync") service.onSyncAlarm();
  if (alarm.name === "replace-expiry") service.onReplaceExpiry(); // cleanup only (#25 V2)
});

// C3.1: a shorter auto-lock time applies to the running session at once.
// C3.4: the idle detection interval follows the settings.
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.settings) return;
  service.onSettingsChanged();
  configureIdle();
});

// C3.4: optional system-idle lock. browser.idle exists only while the optional "idle"
// permission is granted. Registered synchronously at startup so the persistent listener
// wakes the event page; registered on grant for the running page.
const onIdle = (state) => service.onIdleState(state);
function watchIdle() {
  if (!browser.idle || browser.idle.onStateChanged.hasListener(onIdle)) return;
  browser.idle.onStateChanged.addListener(onIdle);
}
async function configureIdle() {
  if (!browser.idle) return;
  const { idleLockMinutes } = await service.effectiveSecurity(); // 1.2: the enforced values (S2 §5)
  browser.idle.setDetectionInterval(idleLockMinutes * 60);
}
watchIdle();
configureIdle();
browser.permissions.onAdded.addListener(async (p) => {
  if (p.permissions?.includes("idle")) { watchIdle(); configureIdle(); }
  if (p.data_collection?.length) await browser.storage.local.remove("sync_withdrawn"); // Firefox: brings nothing back by itself, the check decides
  else if (isServer(p)) {
    const { sync_regranted = [] } = await browser.storage.session.get("sync_regranted");
    await browser.storage.session.set({ sync_regranted: [...new Set([...sync_regranted, ...p.origins])] });
  }
});
// 1.2: revoking the passkey host permission ends a biometric session (S2 §7).
browser.permissions.onRemoved.addListener(async (p) => {
  if (p.origins?.some((o) => o.includes(RP_ID))) service.onBioPermissionRemoved();
  if (isServer(p)) await browser.storage.session.remove("sync_regranted");
  // Access to all sites may go while that to the server stays: the check before the next request tells.
  if (isServer(p) && !p.origins?.includes("https://*/*") && await browser.alarms.get("sync")) await browser.storage.local.set({ sync_withdrawn: true });
});

// QR scan from the screen (1.1, docs/QR-SCAN-1.1.md): the popup asks for a capture of the
// visible area of the current tab (activeTab grant of the user's popup gesture; no new
// permission). The image stays only in this variable, expires after 60 s and is handed out
// once to the options page, which shows the selection; nothing is stored or logged.
let pendingCapture = null, captureTimer = null;
const CAPTURE_TTL_MS = 60_000;
function dropCapture() { pendingCapture = null; clearTimeout(captureTimer); captureTimer = null; }
async function scanCapture() {
  if (typeof browser.tabs?.captureVisibleTab !== "function") return { ok: false, error: "invalid", reason: "screen-unavailable" };
  const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) return { ok: false, error: "invalid", reason: "screen-restricted" };
  let dataUrl;
  try { dataUrl = await browser.tabs.captureVisibleTab(tab.windowId, { format: "png" }); }
  catch { return { ok: false, error: "invalid", reason: "screen-restricted" }; } // browser pages, store pages, missing grant
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/png;base64,")) return { ok: false, error: "invalid", reason: "screen-restricted" };
  dropCapture();
  pendingCapture = dataUrl;
  captureTimer = setTimeout(dropCapture, CAPTURE_TTL_MS);
  await openScan("screen", tab, true);
  return { ok: true, result: { opened: true } };
}
// Android (device test 1.0.0.4): another screen region from the options page, only of the web page
// the options page was opened from while it still shows the same address (lib/scan-source.js).
const sources = createScanSources({ tabs: browser.tabs, store: browser.storage.session });
const rememberSource = (page, tab) => sources.remember(page, tab);
// #84: the scan goes to an open settings tab without unsaved state, else to a new one.
const scanTabs = createScanTabs({ tabs: browser.tabs, windows: browser.windows, pages: async () => (browser.runtime.getContexts
  ? (await browser.runtime.getContexts({ contextTypes: ["TAB"] })).length
  : browser.extension.getViews({ type: "tab" }).length) });
async function openScan(method, tab, remember = false) {
  if (await scanTabs.reuse(method, tab, (page) => (remember ? rememberSource(page, tab) : undefined))) return;
  const page = await browser.tabs.create({ url: browser.runtime.getURL(`options/options.html#scan=${method}`), ...(tab ? { index: tab.index + 1, windowId: tab.windowId } : {}) });
  if (remember) await rememberSource(page, tab);
}
// Scans without a capture (camera, image, link, choice): the popup only names the method.
async function scanOpen(method) {
  if (!SCAN_METHODS.includes(method) || method === "screen" || method === "held") return { ok: false, error: "invalid" };
  const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  await openScan(method, tab);
  return { ok: true, result: { opened: true } };
}
// Android: the popup picked and decoded an image itself (the overlay keeps the file, device test
// 2026-12-01) and hands over only the otpauth (or otpauth-migration) link, under the same one-time 60 s rule; the options
// page shows the masked preview and the explicit confirmation. Validated again there.
async function scanHold(text) {
  if (typeof text !== "string" || !text || text.length > (isMigrationUri(text) ? MAX_MIGRATION_URI_LENGTH : MAX_URI_LENGTH)) return { ok: false, error: "invalid", reason: "otpauth-format" };
  const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  dropCapture();
  pendingCapture = { text };
  captureTimer = setTimeout(dropCapture, CAPTURE_TTL_MS);
  await openScan("held", tab, true);
  return { ok: true, result: { opened: true } };
}
function scanTake(kind) {
  const held = pendingCapture;
  dropCapture(); // one-time
  if (!held) return { ok: false, error: "invalid", reason: kind === "held" ? "scan-expired" : "screen-expired" };
  return { ok: true, result: typeof held === "string" ? { image: held } : { text: held.text } };
}

// #24: a shared vault setup that failed or was cancelled gives back the permissions granted for it. Done
// here, so it also works for a page that is closing and for a locked vault. `sync_setup` names them; it stays
// if the browser has not granted them yet, and the next unlock looks again.
async function syncRelease() {
  await service.handle({ cmd: "syncCancel" }); // waits for a connection being written, ends an open preview
  const { sync_setup: granted } = await browser.storage.local.get("sync_setup");
  if (!granted || await browser.alarms.get("sync")) return { ok: true, result: {} }; // the alarm exists while connected
  if (await browser.permissions.remove(granted).catch(() => false)) await browser.storage.local.remove("sync_setup");
  return { ok: true, result: {} };
}
// The page or the browser ended during a setup: a password unlock shows whether it led to a connection.
async function unlock(msg) {
  const r = await service.handle(msg);
  if (!r.ok || !(await browser.storage.local.get("sync_setup")).sync_setup) return r;
  const info = await service.handle({ cmd: "syncInfo" });
  if (info.ok && !info.result.connected) await syncRelease();
  if (info.ok) await browser.storage.local.remove("sync_setup");
  return r;
}

const OWN_ORIGIN = browser.runtime.getURL("");
browser.runtime.onMessage.addListener((msg, sender) => {
  // Only our own extension pages; no content scripts, no external senders.
  if (sender.id !== browser.runtime.id || !sender.url?.startsWith(OWN_ORIGIN)) return undefined;
  if (msg?.cmd === "scanCapture") return scanCapture();
  if (msg?.cmd === "scanTake") return Promise.resolve(scanTake(msg.kind));
  if (msg?.cmd === "scanHold") return scanHold(msg.text);
  if (msg?.cmd === "scanOpen") return scanOpen(msg.method);
  if (msg?.cmd === "scanRecapture") return sender.tab?.id ? sources.recapture(sender.tab.id) : Promise.resolve({ ok: false, error: "invalid", reason: "screen-no-source" });
  if (msg?.cmd === "scanShowSource") return sender.tab?.id ? sources.show(sender.tab.id) : Promise.resolve({ ok: false, error: "invalid", reason: "screen-no-source" });
  if (msg?.cmd === "syncRelease") return syncRelease();
  if (msg?.cmd === "unlock") return unlock(msg);
  return service.handle(msg);
});
