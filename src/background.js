// Event page wiring. All logic lives in lib/service.js. This is the only file that hands
// browser.storage.session to code; pages never read it (they would receive the key).
import { createService } from "./lib/service.js";
import { loadSettings } from "./lib/settings.js";
import { session } from "./platform/index.js";
import { MAX_URI_LENGTH } from "./lib/otpauth.js";

const service = createService({
  session,
  local: browser.storage.local,
  alarms: browser.alarms,
});

// Belt and braces: session storage is memory-only, but never trust it across restarts.
browser.runtime.onStartup.addListener(() => browser.storage.session.clear());

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "autolock") service.onAlarm();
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
  const { idleLockMinutes } = await loadSettings(browser.storage.local);
  browser.idle.setDetectionInterval(idleLockMinutes * 60);
}
watchIdle();
configureIdle();
browser.permissions.onAdded.addListener((p) => {
  if (p.permissions?.includes("idle")) { watchIdle(); configureIdle(); }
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
  const page = await browser.tabs.create({ url: browser.runtime.getURL("options/options.html#scan=screen"), index: tab.index + 1, windowId: tab.windowId });
  await rememberSource(page, tab);
  return { ok: true, result: { opened: true } };
}
// Android (device test 1.0.0.4): another screen region from the options page without going back
// through the web page and the extension menu. Only the tab the user opened CTA on (recorded when
// the options tab was created from it) is captured, under the activeTab grant of that gesture; a
// navigated or closed tab has lost the grant and is not captured. Tab ids only, in storage.session
// (survives a suspended background; cleared at browser start).
async function rememberSource(page, tab) {
  if (!page?.id || !tab?.id) return;
  const { scanSources = {} } = await browser.storage.session.get("scanSources");
  scanSources[page.id] = { tabId: tab.id, windowId: tab.windowId };
  await browser.storage.session.set({ scanSources });
}
async function sourceOf(pageTabId) {
  const { scanSources = {} } = await browser.storage.session.get("scanSources");
  const src = scanSources[pageTabId];
  if (!src) return null;
  try { return await browser.tabs.get(src.tabId); } catch { return null; } // closed
}
async function scanRecapture(pageTabId) {
  if (typeof browser.tabs?.captureVisibleTab !== "function") return { ok: false, error: "invalid", reason: "screen-unavailable" };
  const src = await sourceOf(pageTabId);
  if (!src) return { ok: false, error: "invalid", reason: "screen-no-source" };
  let dataUrl = null;
  try {
    await browser.tabs.update(src.id, { active: true });
    await new Promise((r) => setTimeout(r, 500)); // let the page paint before the capture
    const [visible] = await browser.tabs.query({ active: true, windowId: src.windowId });
    if (visible?.id === src.id) dataUrl = await browser.tabs.captureVisibleTab(src.windowId, { format: "png" });
  } catch { dataUrl = null; } // grant gone (navigated) or a restricted page
  finally { await browser.tabs.update(pageTabId, { active: true }).catch(() => {}); }
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/png;base64,")) return { ok: false, error: "invalid", reason: "screen-source-lost" };
  return { ok: true, result: { image: dataUrl } };
}
async function scanShowSource(pageTabId) {
  const src = await sourceOf(pageTabId);
  if (!src) return { ok: false, error: "invalid", reason: "screen-no-source" };
  await browser.tabs.update(src.id, { active: true });
  return { ok: true, result: {} };
}
// Android: the popup picked and decoded an image itself (the overlay keeps the file, device test
// 2026-12-01) and hands over only the otpauth link, under the same one-time 60 s rule; the options
// page shows the masked preview and the explicit confirmation. Validated again there.
async function scanHold(text) {
  if (typeof text !== "string" || !text || text.length > MAX_URI_LENGTH) return { ok: false, error: "invalid", reason: "otpauth-format" };
  const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  dropCapture();
  pendingCapture = { text };
  captureTimer = setTimeout(dropCapture, CAPTURE_TTL_MS);
  const page = await browser.tabs.create({ url: browser.runtime.getURL("options/options.html#scan=held"), ...(tab ? { index: tab.index + 1, windowId: tab.windowId } : {}) });
  await rememberSource(page, tab);
  return { ok: true, result: { opened: true } };
}
function scanTake(kind) {
  const held = pendingCapture;
  dropCapture(); // one-time
  if (!held) return { ok: false, error: "invalid", reason: kind === "held" ? "scan-expired" : "screen-expired" };
  return { ok: true, result: typeof held === "string" ? { image: held } : { text: held.text } };
}

const OWN_ORIGIN = browser.runtime.getURL("");
browser.runtime.onMessage.addListener((msg, sender) => {
  // Only our own extension pages; no content scripts, no external senders.
  if (sender.id !== browser.runtime.id || !sender.url?.startsWith(OWN_ORIGIN)) return undefined;
  if (msg?.cmd === "scanCapture") return scanCapture();
  if (msg?.cmd === "scanTake") return Promise.resolve(scanTake(msg.kind));
  if (msg?.cmd === "scanHold") return scanHold(msg.text);
  if (msg?.cmd === "scanRecapture") return sender.tab?.id ? scanRecapture(sender.tab.id) : Promise.resolve({ ok: false, error: "invalid", reason: "screen-no-source" });
  if (msg?.cmd === "scanShowSource") return sender.tab?.id ? scanShowSource(sender.tab.id) : Promise.resolve({ ok: false, error: "invalid", reason: "screen-no-source" });
  return service.handle(msg);
});
