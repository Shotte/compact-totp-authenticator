import { call, t, localize, loadLanguage, uiLanguage, applyAppearance, followSystemScheme, keepSynced, errorText, unlockFailedText, initReveal, hidePasswords } from "../lib/ui.js";
import { biometricSupported, RP_ORIGINS, unlockPageFirst, autoStart } from "../lib/biometric.js";
import { loadSettings, validateSettings, LIST_HEIGHT, POPUP_HEIGHT, heightAfterDrag } from "../lib/settings.js";
import { sortForView, matchesSite, matchesQuery } from "../lib/accounts.js";
import { methodOrder } from "../lib/scan.js";
import { decodeInWorker } from "../lib/qr.js";
import { parseOtpauth, isMigrationUri } from "../lib/otpauth.js";

const $ = (id) => document.getElementById(id);
// Android (1.1-B3): touch layout from mobile.css, scoped to this attribute; desktop unchanged.
const platformReady = browser.runtime.getPlatformInfo()
  .then((p) => { document.documentElement.dataset.platform = p.os === "android" ? "android" : "desktop"; })
  .catch(() => { document.documentElement.dataset.platform = "desktop"; });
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
  hidePasswords($("unlockForm"));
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
  if (mode === "unlock") $("password").focus();
}

async function unlock(ev) {
  ev.preventDefault();
  const input = $("password"), eye = input.nextElementSibling;
  hidePasswords($("unlockForm"));
  if (!input.value) { $("lockedMsg").textContent = t("fieldRequired"); input.focus(); return; } // #177: nothing sent
  $("unlockBtn").disabled = eye.disabled = input.disabled = true;
  $("lockedMsg").textContent = t("unlocking"); // PBKDF2 takes a moment
  try {
    const r = await call("unlock", { password: input.value });
    input.value = ""; // never keep the password in the page longer than needed
    if (r.recoverable) showLocked("recover");
    else await showUnlocked();
  } catch (e) {
    if (e.reason !== "unlock") input.value = ""; // a wrong password stays (masked) for correcting (#175)
    // Delivery failed (event page restarting): ask the background instead of guessing.
    if (e.code === "unknown" && (await call("status").catch(() => ({}))).unlocked) { await showUnlocked(); return; }
    showLocked("unlock", e.reason === "unlock" ? await unlockFailedText() : e.reason === "damaged" ? t("vaultDamagedShort") : errorText(e));
  } finally {
    $("unlockBtn").disabled = eye.disabled = input.disabled = false;
    if (lockedMode === "unlock" && !$("locked").hidden) input.focus();
  }
}

async function showUnlocked() {
  $("locked").hidden = true;
  $("unlocked").hidden = false;
  document.body.dataset.state = "unlocked";
  await refresh();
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
    const { sync_status: sync } = await browser.storage.local.get("sync_status");
    showNotice(r.review, !!sync?.action);
    render();
  } catch (e) {
    if (e.code === "locked") showLocked();
    else throw e;
  } finally {
    refreshing = false;
  }
}

// #24: shown until all sync conflicts are resolved and until a sync that waits for the user (new password,
// refused login, a question …) went through. The text changes only with these, so it is announced once.
function showNotice(count, action) {
  const text = [action && t("syncAttention"), count && t("syncConflicts", [String(count)])].filter(Boolean).join(" · ");
  if ($("conflictsText").textContent === text) return;
  $("conflicts").hidden = !text;
  $("conflictsBtn").textContent = t(action ? "syncAttentionButton" : "syncConflictsButton");
  $("conflictsText").textContent = text;
  if (!android()) updateListCap();
}
// The section or conflict list in Settings: an open settings tab unless it holds unsaved input, else a new one.
async function openConflicts() {
  const incognito = browser.extension.inIncognitoContext;
  for (const view of browser.extension.getViews({ type: "tab" })) {
    if (view.location.pathname !== "/options/options.html" || view.browser.extension.inIncognitoContext !== incognito) continue;
    if (view.dispatchEvent(new view.CustomEvent("cta-conflicts", { cancelable: true }))) continue; // in use
    const tab = await view.browser.tabs.getCurrent();
    await browser.tabs.update(tab.id, { active: true });
    await browser.windows?.update(tab.windowId, { focused: true }).catch(() => {});
    window.close();
    return;
  }
  await browser.tabs.create({ url: browser.runtime.getURL("options/options.html#conflicts") });
  window.close();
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
  const root = document.documentElement, cols = root.dataset.columns;
  delete root.dataset.columns; // measured in the one-column layout
  const over = Math.max(0, ...[...$("list").querySelectorAll(".row .name")].map((n) => n.scrollWidth - n.clientWidth));
  if (over > 0) document.documentElement.style.setProperty("--popup-width", `${Math.min(POPUP_WIDTH.max, POPUP_WIDTH.min + Math.ceil(over))}px`);
  if (cols) root.dataset.columns = cols;
}

// #140: "Columns" (Appearance, desktop). Two columns of complete rows, filled in reading order, so
// account order, DOM order and keyboard order stay the same. Each column is the single-column
// popup width scaled with the font size (fontSize / 16, as --font-scale), at least wide enough for
// a readable name (12 characters), the 8-digit code and the copy icon. Popup width = two columns +
// the gap between them + the outer padding (the list's scrollbar). When the popup cannot be that
// wide (popup limit, browser window, screen), it shows one column and keeps the setting.
const POPUP_MAX_WIDTH = 800; // toolbar popups (Firefox, Chrome, Edge)
const COLUMN_GAP = 8; // popup.css: column-gap
// Measured on an always-scrolling probe: the popup width must not change when dragging the grip
// makes the list start or stop scrolling.
let scrollbar;
function scrollbarWidth() {
  if (scrollbar === undefined) {
    const probe = document.createElement("div");
    probe.style.cssText = "position: absolute; visibility: hidden; width: 50px; overflow-y: scroll; scrollbar-width: thin";
    document.body.append(probe);
    scrollbar = probe.offsetWidth - probe.clientWidth;
    probe.remove();
  }
  return scrollbar;
}
function twoColumnWidth() {
  const list = $("list"), ctx = document.createElement("canvas").getContext("2d");
  ctx.font = getComputedStyle(list).font;
  // Row content: padding 12 + 12, name, gap 8, code, gap 8, icon 13 (rows.css).
  const content = 24 + 12 * ctx.measureText("0").width + 8 + ctx.measureText("00000000").width + 8 + 13;
  const column = Math.max(POPUP_WIDTH.min * (settings.fontSize / 16), content);
  const padding = Math.max(8, scrollbarWidth());
  return Math.ceil(2 * column + COLUMN_GAP + padding);
}
async function updateColumns() {
  const root = document.documentElement;
  let two = false;
  if (settings.columns === 2 && !android()) {
    const width = twoColumnWidth();
    const win = await browser.windows.getCurrent().catch(() => null);
    two = width <= Math.min(POPUP_MAX_WIDTH, win?.width ?? POPUP_MAX_WIDTH, screen.availWidth);
    if (two) root.style.setProperty("--popup-two", `${width}px`);
  }
  if ((root.dataset.columns === "2") !== two) root.dataset.columns = two ? "2" : "1";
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
  try { await call("scanOpen", { method }); window.close(); } // an open settings tab without unsaved input, or a new one (#84)
  catch (e) { showChooser(plan, errorText(e)); }
}
async function startScan() {
  if (android()) { scanPlan = { skipped: [] }; showChooser(scanPlan); return; }
  const plan = methodOrder({ preference: settings.scanMethod, platform: "desktop", context: "popup", caps: scanCaps() });
  scanPlan = plan;
  if (plan.ask) { showChooser(plan); return; }
  await runScan(plan.order[0], plan);
}

// #140: desktop height grip (vertical only; the width stays automatic). Live resize while dragging;
// on release the list height is saved in this profile's storage.local (never synced) as a ceiling.
// The saved height is a preference: the list gets at most what the popup can show now (its own
// limit, the height of the browser window it belongs to, the screen space below its top), so
// footer and grip stay visible and the list scrolls. Recomputed on every opening and while open;
// when space returns, the saved height applies again.
let listCap = LIST_HEIGHT.max;
async function updateListCap() {
  if (document.body.dataset.resizing !== undefined) return; // width and limits stay as they are while dragging
  const win = await browser.windows.getCurrent().catch(() => null);
  const top = window.mozInnerScreenY ?? window.screenY;
  const room = (screen.availTop ?? 0) + screen.availHeight - top;
  const list = $("list");
  // Footer (24 px + border) and grip (10 px) as laid out; the fallbacks while the list is hidden.
  const other = $("conflicts").offsetHeight + parseFloat(getComputedStyle(list).paddingTop) + (document.querySelector("#unlocked > footer").offsetHeight || 25) + ($("resizeGrip").offsetHeight || 10);
  const cap = Math.max(LIST_HEIGHT.min, Math.floor(Math.min(POPUP_HEIGHT, win?.height ?? POPUP_HEIGHT, room) - other));
  if (cap !== listCap) { listCap = cap; document.documentElement.style.setProperty("--list-cap", `${cap}px`); }
  await updateColumns();
}
function setupResize() {
  const root = document.documentElement.style;
  if (settings.listMaxHeight !== "auto") root.setProperty("--list-max", `${settings.listMaxHeight}px`);
  updateListCap();
  window.addEventListener("resize", updateListCap);
  setInterval(updateListCap, 1000); // browser window or display changes while the popup is open
  const grip = $("resizeGrip");
  let start = null;
  grip.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    grip.setPointerCapture(ev.pointerId);
    const list = $("list"), content = list.clientHeight - parseFloat(getComputedStyle(list).paddingTop);
    start = { y: ev.screenY, h: content, max: listCap };
    document.body.dataset.resizing = "";
  });
  grip.addEventListener("pointermove", (ev) => {
    if (!start) return;
    start.last = Math.round(Math.min(start.max, Math.max(LIST_HEIGHT.min, start.h + ev.screenY - start.y)));
    root.setProperty("--list-max", `${start.last}px`);
  });
  const end = async () => {
    if (!start) return;
    const { h: from, last: to, max } = start;
    start = null;
    delete document.body.dataset.resizing;
    if (to === undefined) return;
    const height = heightAfterDrag(settings.listMaxHeight, { from, to, max });
    if (height === "auto") root.removeProperty("--list-max"); else root.setProperty("--list-max", `${height}px`);
    if (height === settings.listMaxHeight) return;
    // Read-modify-write on the stored settings, so changes made elsewhere meanwhile are kept.
    const { settings: stored } = await browser.storage.local.get("settings");
    settings = validateSettings({ ...stored, listMaxHeight: height });
    await browser.storage.local.set({ settings });
  };
  // The popup may end the pointer capture without a pointerup; the height is saved either way.
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) grip.addEventListener(type, end);
}

async function init() {
  await platformReady;
  await loadLanguage();
  localize();
  settings = await loadSettings(browser.storage.local);
  applyAppearance(settings);
  followSystemScheme(() => settings);
  if (!android()) setupResize();
  // URL is only available when the user opened the popup (activeTab).
  try { tabUrl = (await browser.tabs.query({ active: true, currentWindow: true }))[0]?.url ?? null; }
  catch { tabUrl = null; }

  initReveal();
  $("unlockForm").addEventListener("submit", unlock);
  $("conflictsBtn").addEventListener("click", openConflicts);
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
  // #24: entries that arrive while the popup is open show at once.
  browser.storage.onChanged.addListener((changes, area) => {
    const c = area === "local" && changes.sync_status;
    if (c && ["changed", "action"].some((k) => c.newValue?.[k] !== c.oldValue?.[k]) && document.body.dataset.state === "unlocked") refresh().catch(() => {});
  });
  keepSynced();
}

init();
