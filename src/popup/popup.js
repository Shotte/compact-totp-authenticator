import { call, t, localize, loadLanguage, uiLanguage, applyAppearance, followSystemScheme, errorText } from "../lib/ui.js";
import { biometricSupported, RP_ORIGINS, unlockPageFirst, autoStart } from "../lib/biometric.js";
import { loadSettings, validateSettings, LIST_MIN_HEIGHT } from "../lib/settings.js";
import { sortForView, matchesSite, matchesQuery } from "../lib/accounts.js";
import { methodOrder } from "../lib/scan.js";
import { decodeInWorker } from "../lib/qr.js";
import { parseOtpauth, isMigrationUri } from "../lib/otpauth.js";

const $ = (id) => document.getElementById(id);
// Android (1.1-B3): touch layout from mobile.css, scoped to this attribute; desktop unchanged.
const platformReady = browser.runtime.getPlatformInfo()
  .then((p) => { document.documentElement.dataset.platform = p.os === "android" ? "android" : "desktop"; })
  .catch(() => { document.documentElement.dataset.platform = "desktop"; });
// #140 (desktop): this page as the code window opened from the toolbar icon (see setupCodeWindow).
const CODE_WINDOW = new URLSearchParams(location.search).get("view") === "window";
let settings, tabUrl = null, codes = [], timer = null, refreshing = false, query = "";
let widthFitted = false; // U2: fitWidth() runs once per opening

// Locked view variants: "unlock" (password form), "setup" (no vault yet) and "recover"
// (damaged vault; recovery needs explicit confirmation in the settings page).
let lockedMode = "unlock";
let bioReady = false; // enrolled, validated platform and host permission granted (1.2)
const unlockPage = () => browser.runtime.getURL("unlock/unlock.html");
// `onOpen` is passed only by init(): the device prompt may start by itself only when a freshly
// opened popup finds CTA locked, never when the user locks it or the session ends (§1a, D-2).
function showLocked(mode = lockedMode, message = "", { onOpen = false } = {}) {
  // Android, biometrics enrolled: the unlock page is the locked view; the password form shows
  // only after the user chose it there (docs/S3-UI-PROPOSAL-1.2.md §1a).
  if (mode === "unlock" && unlockPageFirst({ android: android(), bioReady, hash: location.hash })) {
    const fresh = onOpen && autoStart({ hash: location.hash, navType: performance.getEntriesByType?.("navigation")[0]?.type, visibility: document.visibilityState });
    location.replace(unlockPage() + (fresh ? "" : "#manual"));
    return;
  }
  clearInterval(timer);
  timer = null;
  codes = [];
  resetSearch();
  lockedMode = mode;
  $("list").replaceChildren();
  $("unlocked").hidden = true;
  $("locked").hidden = false;
  $("unlockForm").hidden = mode !== "unlock";
  $("bioBtn").hidden = !(mode === "unlock" && bioReady);
  $("openOptions").hidden = mode === "unlock";
  $("openOptions").textContent = t(mode === "setup" ? "setupButton" : "openRecovery");
  $("lockedMsg").textContent = message || (mode === "setup" ? t("notInitialized") : mode === "recover" ? t("recoverableText") : "");
  document.body.dataset.state = "locked";
  document.body.dataset.locked = mode;
  if (CODE_WINDOW) fitCodeWindow();
  if (mode === "unlock") $("password").focus();
}

async function unlock(ev) {
  ev.preventDefault();
  const input = $("password");
  $("unlockBtn").disabled = input.disabled = true;
  $("lockedMsg").textContent = t("unlocking"); // PBKDF2 takes a moment
  try {
    const r = await call("unlock", { password: input.value });
    input.value = ""; // never keep the password in the page longer than needed
    if (r.recoverable) showLocked("recover");
    else await showUnlocked();
  } catch (e) {
    input.value = "";
    // Delivery failed (event page restarting): ask the background instead of guessing.
    if (e.code === "unknown" && (await call("status").catch(() => ({}))).unlocked) { await showUnlocked(); return; }
    showLocked("unlock", e.reason === "unlock" ? t("unlockFailed") : e.reason === "damaged" ? t("vaultDamagedShort") : errorText(e));
  } finally {
    $("unlockBtn").disabled = input.disabled = false;
    if (lockedMode === "unlock" && !$("locked").hidden) input.focus();
  }
}

async function showUnlocked() {
  $("locked").hidden = true;
  $("unlocked").hidden = false;
  document.body.dataset.state = "unlocked";
  await refresh();
  if (CODE_WINDOW && widthFitted) fitCodeWindow();
  if (!timer && document.body.dataset.state === "unlocked") {
    tick();
    timer = setInterval(tick, 1000);
  }
}

// Codes only come from the background; this page never sees secrets or the key.
async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const r = await call("getCodes");
    codes = r.codes;
    // Biometric session: codes only, with the time of the copy (never a claim that it is current).
    $("viewOnly").hidden = r.level !== "biometric";
    if (r.level === "biometric") {
      $("viewOnly").textContent = t("bioViewOnly", [new Date(r.asOf).toLocaleString(uiLanguage().replace("_", "-"), { dateStyle: "short", timeStyle: "short" })]);
    }
    render();
  } catch (e) {
    if (e.code === "locked") showLocked();
    else throw e;
  } finally {
    refreshing = false;
  }
}

const icon = (id) => $(id).content.cloneNode(true);
function span(cls, text = "") {
  const s = document.createElement("span");
  s.className = cls;
  s.textContent = text;
  return s;
}

function render() {
  const shown = sortForView(codes, settings.sort).filter((c) => matchesQuery(c.name, query));
  if (!shown.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = t(codes.length ? "noMatches" : "noAccounts");
    $("list").replaceChildren(li);
  } else {
    // The rows are rebuilt when codes expire (every period); keep the keyboard focus on the
    // same entry so that keyboard users do not lose their place (issue #3).
    const active = document.activeElement;
    const focusedId = active?.classList?.contains("row") ? active.dataset.id : null;
    $("list").replaceChildren(...shown.map((c) => {
      const li = document.createElement("li");
      if (matchesSite(c.url, tabUrl)) li.className = "current";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "row";
      btn.title = c.name;
      btn.setAttribute("aria-label", t("copyCode", [c.name]));
      const ico = span("icon");
      ico.append(icon("copyIcon"));
      btn.append(span("name", c.name), span("code", c.code), ico);
      btn.addEventListener("click", () => { if (suppressClick) { suppressClick = false; return; } copy(btn, ico, c); });
      btn.dataset.id = c.id;
      if (c.id === expandedId) btn.dataset.expanded = "1";
      if (document.documentElement.dataset.platform === "android") longPress(btn, c);
      li.append(btn);
      return li;
    }));
    if (focusedId) [...$("list").querySelectorAll(".row")].find((b) => b.dataset.id === focusedId)?.focus({ preventScroll: true });
    if (!widthFitted && !query) fitWidth();
  }
  document.body.dataset.rendered = String(codes.length);
}

// U2 (A-U4, owner approval 2026-12-14): once per opening, widen the desktop popup just enough for
// the longest name, from 270 px (today's width) up to 360 px; longer names still end in "…".
// Never while searching or on a code refresh, so the popup does not jump. The Android layout
// ignores the variable (mobile.css, full-width overlay).
const POPUP_WIDTH = { min: 270, max: 360 };
function fitWidth() {
  widthFitted = true;
  if (CODE_WINDOW) document.body.style.width = `${POPUP_WIDTH.min}px`; // measure from the base width
  const over = Math.max(0, ...[...$("list").querySelectorAll(".row .name")].map((n) => n.scrollWidth - n.clientWidth));
  if (over > 0) document.documentElement.style.setProperty("--popup-width", `${Math.min(POPUP_WIDTH.max, POPUP_WIDTH.min + Math.ceil(over))}px`);
  if (CODE_WINDOW) { document.body.style.width = ""; fitCodeWindow(); }
}

// #46 (R3.3): Up and Down move the focus between rows, Home and End jump to the first and last
// row, without wrap-around. Every row stays a Tab stop as accepted in #3 (B8-4): the rows are
// independent buttons in a list, not a composite widget, so no roving tabindex and no listbox role.
function moveFocus(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const rows = [...$("list").querySelectorAll(".row")];
  const i = rows.indexOf(document.activeElement);
  // Type-to-search (A-U1): a printable key on a row (Shift allowed, Space still copies) opens the
  // search with that character.
  if (i >= 0 && e.key.length === 1 && e.key !== " ") { e.preventDefault(); openSearch($("search").value + e.key); return; }
  if (e.shiftKey) return;
  const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key];
  if (i < 0 || to === undefined) return;
  if (to < 0 && !$("search").hidden) { e.preventDefault(); $("search").focus(); return; } // Up from the first row
  e.preventDefault(); // no extra list scrolling; focus() scrolls the row into view
  rows[Math.max(0, Math.min(rows.length - 1, to))].focus();
}

// Popup search (1.2 U1, A-U1). In memory only: the query lives in this page and is dropped on
// close and lock. The list is filtered on every render, so the 30-second refresh keeps the filter.
function setQuery(value) {
  query = value;
  render();
  $("announce").textContent = query.trim() ? t("searchCount", [String($("list").querySelectorAll(".row").length)]) : "";
}
function openSearch(value = "") {
  const input = $("search");
  input.hidden = false;
  $("unlocked").dataset.searching = "1";
  $("searchBtn").setAttribute("aria-expanded", "true");
  input.value = value;
  setQuery(value);
  input.focus();
}
function resetSearch() {
  $("search").value = "";
  $("search").hidden = true;
  delete $("unlocked").dataset.searching;
  $("searchBtn").setAttribute("aria-expanded", "false");
  query = "";
}
function closeSearch() {
  resetSearch();
  render();
  $("announce").textContent = "";
  ($("list").querySelector(".row") ?? $("searchBtn")).focus();
}
function searchKeys(e) {
  if (e.key === "Escape") { e.preventDefault(); closeSearch(); }
  else if (e.key === "ArrowDown") { const first = $("list").querySelector(".row"); if (first) { e.preventDefault(); first.focus(); } }
}

// One handler on the row button; name, code, free space and icon are inert children
// (rows.css: pointer-events none), so every click fires exactly one copy. A click during
// a running copy or its 1 s confirmation is ignored (no double writes on double-click).
async function copy(btn, ico, c) {
  if (btn.dataset.busy) return;
  btn.dataset.busy = "1";
  let ok = true;
  try { await navigator.clipboard.writeText(c.code); } catch { ok = false; }
  btn.dataset.copied = ok ? "ok" : "error";
  ico.replaceChildren(icon(ok ? "checkIcon" : "copyIcon"));
  $("announce").textContent = t(ok ? "copied" : "copyFailed");
  setTimeout(() => {
    delete btn.dataset.copied;
    delete btn.dataset.busy;
    ico.replaceChildren(icon("copyIcon"));
  }, 1000);
  if (ok) call("activity").catch((e) => { if (e.code === "locked") showLocked(); });
}

// Android (1.1-B3): a long press shows the full account name (the row expands, the live region
// announces it) and never copies; a normal tap still copies at once. The accessible name of
// every row already carries the full name for screen readers.
let expandedId = null, suppressClick = false;
function setExpanded(id) {
  expandedId = id;
  for (const b of $("list").querySelectorAll(".row")) {
    if (b.dataset.id === id) b.dataset.expanded = "1"; else delete b.dataset.expanded;
  }
}
function longPress(btn, c) {
  let timer = null, x = 0, y = 0;
  const show = () => {
    timer = null;
    suppressClick = true; // the click that may follow the long press must not copy
    setExpanded(expandedId === c.id ? null : c.id);
    $("announce").textContent = c.name;
  };
  const cancel = () => { clearTimeout(timer); timer = null; };
  btn.addEventListener("pointerdown", (e) => { suppressClick = false; x = e.clientX; y = e.clientY; cancel(); timer = setTimeout(show, 550); });
  btn.addEventListener("pointermove", (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) cancel(); });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) btn.addEventListener(ev, cancel);
  // Firefox for Android reports a long press as contextmenu: no browser menu, show the name.
  btn.addEventListener("contextmenu", (e) => { e.preventDefault(); if (timer) { cancel(); show(); } });
}

function tick() {
  const now = Date.now();
  $("ticker").textContent = String(30 - (Math.floor(now / 1000) % 30));
  // Refreshing does not count as user activity, so it never extends the lock deadline.
  if (codes.some((c) => c.validUntil <= now)) refresh();
}

// Unified QR scan (1.1, docs/QR-SCAN-1.1.md). The screen capture is taken here (activeTab of this
// popup gesture) by the background. A failed method is reported and the choice stays usable;
// nothing is treated as done silently.
// Android (device test 2026-12-01): "Scan QR code" always shows CTA's choice first; a camera or
// file picker opens only after the user picked "Take a photo" or "Choose an image". The live camera
// is not offered there: Firefox blocks it for extensions (bug 1878830).
const SCAN_TEXT = { denied: "scanCapDenied", blocked: "scanCapBlocked", unavailable: "scanCapUnavailable", restricted: "scanCapRestricted" };
const android = () => document.documentElement.dataset.platform === "android";
function scanCaps() {
  return { camera: settings.scanCameraDenied ? "denied" : "unknown",
    screen: typeof browser.tabs?.captureVisibleTab === "function" ? "available" : "unavailable" };
}
let scanPlan = { skipped: [] }, decoding = null;
function setBusy(busy) {
  for (const b of $("scanChooser").querySelectorAll(".scan-choice")) b.disabled = busy;
  $("scanChooser").setAttribute("aria-busy", String(busy));
}
function showChooser(plan, message = "") {
  $("unlocked").hidden = true;
  $("locked").hidden = true;
  $("scanChooser").hidden = false;
  document.body.dataset.state = "scan";
  for (const b of $("scanChooser").querySelectorAll(".scan-choice")) {
    b.hidden = android() ? b.dataset.method === "camera" : b.dataset.method === "photo";
    const skip = plan.skipped.find((x) => x.method === b.dataset.method);
    b.querySelector(".scan-state").textContent = skip ? t(SCAN_TEXT[skip.state] ?? "scanCapFailed") : "";
    b.dataset.skipped = skip ? skip.state : "";
  }
  setBusy(false);
  $("scanMsg").textContent = message;
  $("scanChooser").querySelector('.scan-choice:not([hidden]):not([data-skipped="denied"]):not([data-skipped="unavailable"])')?.focus();
}
// Android: photo and image open the picker from this overlay, which survives the picker and
// receives the file (runs 46665504279, 46733844571). Must stay synchronous up to click(): the
// picker needs the user's tap. Desktop popups close on a file dialog, so the desktop keeps the
// options page.
function pickHere(method) {
  if (!android() || (method !== "photo" && method !== "image")) return false;
  const input = $(method === "photo" ? "scanPhotoInput" : "scanImageInput");
  input.value = ""; // the same picture can be picked again after a failure
  input.click();
  return true;
}
// Decodes offline in a worker, so the choice stays responsive; only a valid otpauth link (or a Google
// Authenticator export, previewed as an import there) goes to the background (one-time, 60 s) for the masked preview and explicit confirmation in the options page.
// The file is not kept. "Back" cancels a running decode.
async function scanFile(input) {
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  showChooser(scanPlan, t("qrReading"));
  setBusy(true);
  decoding = decodeInWorker(file);
  try {
    const text = await decoding.result;
    if (!isMigrationUri(text)) parseOtpauth(text); // refuse non-TOTP codes here, where the user can pick again
    await call("scanHold", { text });
    window.close();
  } catch (e) {
    if (e?.code !== "cancelled") showChooser(scanPlan, errorText(e));
  } finally {
    decoding = null;
    setBusy(false);
  }
}
async function runScan(method, plan) {
  if (pickHere(method)) return;
  if (method === "screen") {
    try { await call("scanCapture"); window.close(); }
    catch (e) {
      const next = { ...plan, skipped: [...plan.skipped.filter((x) => x.method !== "screen"), { method: "screen", state: "restricted" }] };
      showChooser(next, errorText(e));
    }
    return;
  }
  await browser.tabs.create({ url: browser.runtime.getURL(`options/options.html#scan=${method}`) });
  window.close();
}
async function startScan() {
  if (android()) { scanPlan = { skipped: [] }; showChooser(scanPlan); return; }
  const plan = methodOrder({ preference: settings.scanMethod, platform: "desktop", context: "popup", caps: scanCaps() });
  scanPlan = plan;
  if (plan.ask) { showChooser(plan); return; }
  await runScan(plan.order[0], plan);
}

// #140 (desktop): the code view in its own extension window (background.js opens it on one click on
// the toolbar icon). Same list, search, copy, settings access and lock behaviour as the popup; the
// grip below the footer changes only the window height (the width stays as fitted). The saved
// height is local to this profile (never synced); "auto" fits the list up to the height of the
// browser window it was opened from. All heights stay within the usable screen area.
let codeWindowInfo = { openerHeight: null, tabUrl: null };
const screenRoom = () => (screen.availTop ?? 0) + screen.availHeight - Math.max(screen.availTop ?? 0, window.screenY);
const frameH = () => window.outerHeight - window.innerHeight;
// Smallest window that still shows the list's minimum (one full row at the largest font and more).
const listContent = () => $("list").clientHeight - parseFloat(getComputedStyle($("list")).paddingTop);
const minWindowHeight = () => Math.ceil(frameH() + $("unlocked").offsetHeight - listContent() + LIST_MIN_HEIGHT);
// Width: the fitted list width (270-360 px). Height, once per shown state: the saved height, or
// "auto" = the view's natural height up to the opening window's height; always within the screen.
let fittedState = null;
async function fitCodeWindow() {
  const pw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--popup-width")) || POPUP_WIDTH.min;
  const update = { width: Math.round(window.outerWidth - window.innerWidth + pw) };
  const state = document.body.dataset.state;
  if (state !== fittedState) {
    fittedState = state;
    const unlocked = state === "unlocked", list = $("list");
    // The list fills the window, so its natural height is measured from its rows, not its box.
    const rowsH = list.lastElementChild ? list.lastElementChild.getBoundingClientRect().bottom - list.getBoundingClientRect().top + list.scrollTop : 0;
    const natural = frameH() + (unlocked ? $("unlocked").offsetHeight - list.clientHeight + Math.max(rowsH, LIST_MIN_HEIGHT) : $("locked").offsetHeight);
    const wanted = unlocked && settings.windowHeight !== "auto" ? settings.windowHeight : Math.min(natural, codeWindowInfo.openerHeight ?? natural);
    update.height = Math.round(Math.max(unlocked ? minWindowHeight() : 0, Math.min(wanted, screenRoom())));
  }
  await browser.windows.update(browser.windows.WINDOW_ID_CURRENT, update).catch(() => {});
}
function setupCodeWindow() {
  document.documentElement.dataset.view = "window";
  const grip = $("resizeGrip");
  let start = null, pending = null, queued = null;
  const apply = (h) => { queued = h; if (!pending) pending = (async () => { while (queued !== null) { const q = queued; queued = null; await setHeight(q).catch(() => {}); } pending = null; })(); };
  grip.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    grip.setPointerCapture(ev.pointerId);
    start = { y: ev.screenY, h: window.outerHeight, min: minWindowHeight(), max: screenRoom() };
  });
  grip.addEventListener("pointermove", (ev) => {
    if (!start) return;
    start.last = Math.round(Math.max(start.min, Math.min(start.max, start.h + ev.screenY - start.y)));
    apply(start.last);
  });
  const end = async () => {
    if (!start) return;
    const last = start.last;
    start = null;
    if (last === undefined) return;
    // Read-modify-write on the stored settings, so changes made elsewhere meanwhile are kept.
    const { settings: stored } = await browser.storage.local.get("settings");
    settings = validateSettings({ ...stored, windowHeight: last });
    await browser.storage.local.set({ settings });
  };
  // The window resizes under the pointer; Firefox may then end the capture without a pointerup.
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) grip.addEventListener(type, end);
  // The window stays open: follow the vault state at once (auto-lock, idle lock, lock elsewhere).
  setInterval(async () => {
    const st = await call("status").catch(() => null);
    if (!st) return;
    const shown = document.body.dataset.state;
    if (shown === "unlocked" && !st.unlocked) showLocked(st.initialized ? "unlock" : "setup");
    else if (shown === "locked" && st.unlocked && lockedMode !== "recover") await showUnlocked();
  }, 1000);
  // A new icon click may come from another tab: its address decides the site match.
  window.addEventListener("focus", async () => {
    const info = await call("codeWindowInfo").catch(() => null);
    if (info && info.tabUrl !== tabUrl) { codeWindowInfo = info; tabUrl = info.tabUrl; if (document.body.dataset.state === "unlocked") render(); }
  });
}

async function init() {
  await platformReady;
  await loadLanguage();
  localize();
  settings = await loadSettings(browser.storage.local);
  applyAppearance(settings);
  followSystemScheme(() => settings);
  // Desktop: the code view lives in its own window; a popup shown before the background disabled it
  // hands over at once, so one click on the icon still opens the code view.
  const isToolbarPopup = browser.extension.getViews?.({ type: "popup" }).includes(window) ?? false;
  if (!android() && !CODE_WINDOW && isToolbarPopup) { await call("openCodeWindow").catch(() => {}); window.close(); return; }
  if (CODE_WINDOW) {
    setupCodeWindow();
    codeWindowInfo = await call("codeWindowInfo").catch(() => codeWindowInfo);
    tabUrl = codeWindowInfo.tabUrl;
  } else {
    // URL is only available when the user opened the popup (activeTab).
    try { tabUrl = (await browser.tabs.query({ active: true, currentWindow: true }))[0]?.url ?? null; }
    catch { tabUrl = null; }
  }

  $("unlockForm").addEventListener("submit", unlock);
  $("list").addEventListener("keydown", moveFocus);
  $("searchBtn").addEventListener("click", () => { if ($("search").hidden) openSearch(); else closeSearch(); });
  $("search").addEventListener("input", () => setQuery($("search").value));
  $("search").addEventListener("keydown", searchKeys);
  $("lock").addEventListener("click", async () => { await call("lock"); showLocked("unlock"); });
  const openOptions = () => { browser.runtime.openOptionsPage(); window.close(); };
  $("settings").addEventListener("click", openOptions);
  $("scan").addEventListener("click", startScan);
  $("scanBack").addEventListener("click", () => { decoding?.cancel(); $("scanChooser").hidden = true; showUnlocked(); });
  for (const b of $("scanChooser").querySelectorAll(".scan-choice")) {
    b.addEventListener("click", () => { if (!decoding) runScan(b.dataset.method, scanPlan); });
  }
  $("openOptions").addEventListener("click", openOptions);
  for (const id of ["scanPhotoInput", "scanImageInput"]) {
    $(id).addEventListener("change", (ev) => scanFile(ev.target));
    $(id).addEventListener("cancel", () => { $("scanMsg").textContent = t("scanPickCancelled"); }); // the choice stays usable
  }

  $("bioBtn").addEventListener("click", async () => {
    if (android()) { location.replace(unlockPage()); return; }
    await browser.tabs.create({ url: unlockPage() });
    window.close();
  });
  const st = await call("status");
  bioReady = st.bioEnrolled && await biometricSupported() && await browser.permissions.contains(RP_ORIGINS).catch(() => false);
  if (st.unlocked) {
    await call("activity").catch(() => {}); // opening the popup is user activity
    await showUnlocked();
  } else {
    showLocked(st.initialized ? "unlock" : "setup", "", { onOpen: true });
  }
}

init();
