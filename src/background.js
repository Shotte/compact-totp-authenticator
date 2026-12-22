// Event page wiring. All logic lives in lib/service.js. This is the only file that hands
// browser.storage.session to code; pages never read it (they would receive the key).
import { createService } from "./lib/service.js";
import { session } from "./platform/index.js";
import { MAX_URI_LENGTH, MAX_MIGRATION_URI_LENGTH, isMigrationUri } from "./lib/otpauth.js";
import { createScanSources } from "./lib/scan-source.js";
import { RP_ID } from "./lib/codeview.js";

const service = createService({
  session,
  local: browser.storage.local,
  alarms: browser.alarms,
  onPolicy: () => configureIdle(), // a session start or a security change can change the interval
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
  const { idleLockMinutes } = await service.effectiveSecurity(); // 1.2: the enforced values (S2 §5)
  browser.idle.setDetectionInterval(idleLockMinutes * 60);
}
watchIdle();
configureIdle();
browser.permissions.onAdded.addListener((p) => {
  if (p.permissions?.includes("idle")) { watchIdle(); configureIdle(); }
});
// 1.2: revoking the passkey host permission ends a biometric session (S2 §7).
browser.permissions.onRemoved.addListener((p) => {
  if (p.origins?.some((o) => o.includes(RP_ID))) service.onBioPermissionRemoved();
});

// QR scan from the screen (1.1, docs/QR-SCAN-1.1.md): the popup asks for a capture of the
// visible area of the current tab (activeTab grant of the user's popup gesture; no new
// permission). The image stays only in this variable, expires after 60 s and is handed out
// once to the options page, which shows the selection; nothing is stored or logged.
let pendingCapture = null, captureTimer = null;
const CAPTURE_TTL_MS = 60_000;
function dropCapture() { pendingCapture = null; clearTimeout(captureTimer); captureTimer = null; }
async function scanCapture(sender) {
  if (typeof browser.tabs?.captureVisibleTab !== "function") return { ok: false, error: "invalid", reason: "screen-unavailable" };
  // From the code window (#140): the page it was opened from, not the code window itself.
  const cw = await codeWindow();
  const tab = cw && sender.tab?.windowId === cw.id
    ? await browser.tabs.get(cw.opener?.tabId ?? -1).catch(() => null)
    : (await browser.tabs.query({ active: true, lastFocusedWindow: true }))[0];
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
// Android (device test 1.0.0.4): another screen region from the options page, only of the web page
// the options page was opened from while it still shows the same address (lib/scan-source.js).
const sources = createScanSources({ tabs: browser.tabs, store: browser.storage.session });
const rememberSource = (page, tab) => sources.remember(page, tab);
// Android: the popup picked and decoded an image itself (the overlay keeps the file, device test
// 2026-12-01) and hands over only the otpauth (or otpauth-migration) link, under the same one-time 60 s rule; the options
// page shows the masked preview and the explicit confirmation. Validated again there.
async function scanHold(text) {
  if (typeof text !== "string" || !text || text.length > (isMigrationUri(text) ? MAX_MIGRATION_URI_LENGTH : MAX_URI_LENGTH)) return { ok: false, error: "invalid", reason: "otpauth-format" };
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
  if (msg?.cmd === "scanCapture") return scanCapture(sender);
  if (msg?.cmd === "openCodeWindow") return browser.tabs.query({ active: true, lastFocusedWindow: true }).then(([t]) => openCodeWindow(t)).then(() => ({ ok: true, result: {} }));
  if (msg?.cmd === "codeWindowInfo") return codeWindowInfo(sender);
  if (msg?.cmd === "scanTake") return Promise.resolve(scanTake(msg.kind));
  if (msg?.cmd === "scanHold") return scanHold(msg.text);
  if (msg?.cmd === "scanRecapture") return sender.tab?.id ? sources.recapture(sender.tab.id) : Promise.resolve({ ok: false, error: "invalid", reason: "screen-no-source" });
  if (msg?.cmd === "scanShowSource") return sender.tab?.id ? sources.show(sender.tab.id) : Promise.resolve({ ok: false, error: "invalid", reason: "screen-no-source" });
  return service.handle(msg);
});

// #140 (desktop): the toolbar icon opens the code view in its own resizable extension window, which
// can be as tall as the usable screen area (a toolbar popup stops at 600 px). One click on the icon
// (or its shortcut) opens or focuses it. Android keeps the toolbar popup. The window's id and the
// tab it was opened from live in storage.session (this file only); pages get them via messages.
const CODE_VIEW = browser.runtime.getURL("popup/popup.html?view=window");
const desktop = browser.runtime.getPlatformInfo().then((p) => p.os !== "android", () => true);
desktop.then((d) => { if (d) browser.action.setPopup({ popup: "" }); });
browser.action.onClicked.addListener((tab) => { openCodeWindow(tab); });
async function codeWindow() { return (await browser.storage.session.get("codeWindow")).codeWindow ?? null; }
browser.windows.onRemoved.addListener(async (id) => { if ((await codeWindow())?.id === id) await browser.storage.session.remove("codeWindow"); });
async function openCodeWindow(tab) {
  const from = tab ? await browser.windows.get(tab.windowId).catch(() => null) : null;
  const opener = tab ? { tabId: tab.id, windowId: tab.windowId } : null;
  const openerHeight = from?.height ?? null;
  const cur = await codeWindow();
  if (cur && await browser.windows.update(cur.id, { focused: true }).then(() => true, () => false)) {
    await browser.storage.session.set({ codeWindow: { ...cur, opener, openerHeight } });
    return;
  }
  const { settings } = await browser.storage.local.get("settings");
  const saved = Number.isInteger(settings?.windowHeight) ? settings.windowHeight : null;
  // Start at the saved height (or the opening window's); the page fits width and automatic height.
  const width = 380, height = Math.round(saved ?? openerHeight ?? 600);
  const pos = from ? { left: Math.max(0, from.left + from.width - width - 8), top: from.top } : {};
  const w = await browser.windows.create({ url: CODE_VIEW, type: "popup", width, height, ...pos });
  await browser.storage.session.set({ codeWindow: { id: w.id, opener, openerHeight } });
}
async function codeWindowInfo(sender) {
  const cw = await codeWindow();
  if (!cw || sender.tab?.windowId !== cw.id) return { ok: true, result: { openerHeight: null, tabUrl: null } };
  // URL only for site matching; available through the activeTab grant of the icon click.
  const tabUrl = cw.opener ? (await browser.tabs.get(cw.opener.tabId).catch(() => null))?.url ?? null : null;
  return { ok: true, result: { openerHeight: cw.openerHeight, tabUrl } };
}
