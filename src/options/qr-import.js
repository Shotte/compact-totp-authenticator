// Unified QR import (1.1, docs/QR-SCAN-1.1.md) on every platform: live camera, screen region of
// the user's tab (started from the popup), camera photo (file input with capture), image file
// and pasted otpauth:// link. The pinned decoder (vendor/zxing) is loaded on demand. A decoded
// account lives only in this module until the user confirms "Add account"; it goes through the
// normal addAccount message (validated and encrypted by the background like a manual entry).
// Cancel, a new source, a lock or leaving the page discards it. Nothing is logged or stored
// except non-secret scanner preferences. No code is computed here: pages never run TOTP.
import { parseOtpauth, isMigrationUri } from "../lib/otpauth.js";
import { decodeInWorker, loadQrReader } from "../lib/qr.js";
import { startLiveScan, listCameras, cameraCapability } from "./scan-live.js";
import { runScreenScan } from "./scan-screen.js";

const $ = (id) => document.getElementById(id);
let pending = null, shown = false, deps = null, live = null, queued = null, decoding = null;
// #85: this desktop tab was opened only for a screen-region selection (#scan=screen).
let scanOnlyTab = false;
let selecting = false; // the screen-region selection is open
// The preview from that first selection: after "Add account" saves exactly this account, the tab
// closes and the source page is shown, if the user keeps scanCloseCapture on. A later preview in
// the same tab is another object, so it never closes the tab.
let returnFor = null;

const masked = (secret) => "•".repeat(Math.min(secret.length, 16));
const grouped = (secret) => secret.replace(/(.{4})/g, "$1 ").trim();
const status = (key, kind = "error", subs) => deps.say(deps.t(key, subs), kind, "qrStatus");

// Removes every trace of the decoded account from the page.
export function clearQr() {
  pending = null;
  shown = false;
  if ($("qrPreview")) deps?.clearFieldErrors($("qrPreview"));
  for (const id of ["qrName", "qrUri", "qrCameraInput", "qrImageInput"]) if ($(id)) $(id).value = "";
  for (const id of ["qrIssuerValue", "qrAccountValue", "qrAlgorithmValue", "qrDigitsValue", "qrPeriodValue", "qrSecretValue", "qrDuplicateText"]) if ($(id)) $(id).textContent = "";
  if ($("qrDuplicate")) $("qrDuplicate").hidden = true;
  if ($("qrAdd")) $("qrAdd").disabled = false;
  if ($("qrPreview")) $("qrPreview").hidden = true;
  if ($("qrToggleSecret")) { $("qrToggleSecret").setAttribute("aria-pressed", "false"); $("qrToggleSecret").textContent = deps?.t("qrShowSecret") ?? ""; }
}

function showPreview(account) {
  clearQr();
  pending = account;
  $("qrGroup").open = true;
  $("qrName").value = account.name;
  $("qrIssuerValue").textContent = account.issuer || "–";
  $("qrAccountValue").textContent = account.account || "–";
  $("qrAlgorithmValue").textContent = account.algorithm;
  $("qrDigitsValue").textContent = String(account.digits);
  $("qrPeriodValue").textContent = String(account.period);
  $("qrSecretValue").textContent = masked(account.secret);
  $("qrWeak").hidden = !account.warnings.includes("short-secret");
  $("qrPreview").hidden = false;
  document.body.dataset.qrPreview = "shown";
  $("qrName").focus();
  checkDuplicate(account);
}

// Device test 1.0.0.4: the same code scanned again must not become a second entry. The preview says
// so at once (by the stored name, never a secret) and "Add account" is off; the background refuses a
// duplicate in any case (accounts.js addAccount).
async function checkDuplicate(account) {
  let name = null;
  try { ({ name } = await deps.call("findAccount", { account: { secret: account.secret, algorithm: account.algorithm, digits: account.digits, period: account.period } })); }
  catch { return; } // locked or not answered: the save itself still refuses a duplicate
  if (pending !== account || !name) return; // another preview meanwhile, or new
  $("qrDuplicateText").textContent = deps.t("qrDuplicate", [name]);
  $("qrDuplicate").hidden = false;
  $("qrAdd").disabled = true;
  document.body.dataset.qrPreview = "duplicate";
}

// Every scan route ends here. A Google Authenticator export (several accounts) goes to the
// multi-account import preview (F1, #105); a single otpauth link to this preview.
function fromText(text) {
  if (isMigrationUri(text)) {
    clearQr();
    $("qrStatus").textContent = "";
    delete $("qrStatus").dataset.kind;
    deps.importScanned(text.trim());
    return;
  }
  try { showPreview(parseOtpauth(text)); $("qrStatus").textContent = ""; delete $("qrStatus").dataset.kind; } // the preview heading says it
  catch (e) { clearQr(); deps.say(deps.errorText(e), "error", "qrStatus"); }
}

async function fromFile(input) {
  const file = input.files?.[0];
  input.value = ""; // the File reference is not kept
  if (!file) return;
  clearQr();
  decoding?.cancel(); // a newer picture replaces a running decode
  status("qrReading", "progress");
  const run = decodeInWorker(file); // off the main thread: the page stays usable (device test 2026-12-01)
  decoding = run;
  try { fromText(await run.result); }
  catch (e) { if (e?.code !== "cancelled") { clearQr(); deps.say(deps.errorText(e), "error", "qrStatus"); } }
  finally { if (decoding === run) decoding = null; }
}

// --- Camera (live) --------------------------------------------------------------------------

async function saveScan(patch) {
  const settings = { ...deps.getSettings(), ...patch };
  await deps.saveSettings(settings, "scannerStatus");
}

async function startCamera() {
  const s = deps.getSettings();
  if (s.scanCameraDenied && !deps.android) { status("scanCameraDeniedRetry"); offerFallback(); return; }
  if (deps.android) {
    const cap = await within(cameraCapability(false, { blockedByBrowser: true }), 2500, "blocked");
    if (cap === "blocked" || cap === "unavailable") { status(cap === "blocked" ? "scanCameraBlocked" : "scanCameraUnavailable"); offerFallback(); return; }
  }
  clearQr();
  const dialog = $("liveDialog");
  $("liveStatus").textContent = deps.t("scanCameraStarting");
  if (!dialog.open) dialog.showModal();
  const read = await loadQrReader();
  live = await startLiveScan({ video: $("liveVideo"), read, deviceId: s.scanCameraId, blockedByBrowser: deps.android, onText: (text) => {
    live = null;
    dialog.close();
    if (s.scanVibrate) navigator.vibrate?.(60);
    fromText(text);
  } });
  if (!live.ok) {
    const state = live.state;
    live = null;
    dialog.close();
    if (state === "denied") await saveScan({ scanCameraDenied: true }); // the user refused: not asked again until a retry
    // A browser block is not the user's refusal (owner decision 2026-12-01): no flag, own message.
    status({ denied: "scanCameraDenied", blocked: "scanCameraBlocked", unavailable: "scanCameraUnavailable" }[state] ?? "scanCameraFailed");
    offerFallback();
    await showCapabilities();
    return;
  }
  $("liveStatus").textContent = deps.t("scanCameraLooking");
}

function stopCamera() {
  live?.stop?.();
  live = null;
  if ($("liveDialog").open) $("liveDialog").close();
}

// After a failed method the next one is offered visibly; nothing is assumed to have worked.
function offerFallback() {
  $("qrGroup").open = true;
  (deps.android ? $("qrPhoto") : $("qrChoose")).focus(); // Android: the camera-app photo is the working camera route
}

// --- Screen region --------------------------------------------------------------------------

// Android (device test 1.0.0.4): the screen region again from this page. The background captures
// only the web page this page was opened from (its activeTab grant); otherwise it explains the way
// back and offers to switch to that page.
let recapturing = false;
async function recapture() {
  if (recapturing) return;
  recapturing = true;
  $("qrScreen").disabled = true;
  $("scanBackRow").hidden = true;
  status("scanScreenCapturing", "progress");
  try {
    const r = await deps.call("scanRecapture");
    await screenFromCapture(r.image);
  } catch (e) {
    if (e?.reason === "screen-source-lost") status("scanScreenSourceLost");
    else if (e?.reason === "screen-no-source") status("scanScreenNoSource");
    else deps.say(deps.errorText(e), "error", "qrStatus");
    $("scanBackRow").hidden = e?.reason !== "screen-source-lost"; // the page still exists: offer to switch to it
  } finally {
    recapturing = false;
    $("qrScreen").disabled = false;
  }
}

async function screenFromCapture(image) {
  clearQr();
  selecting = true;
  let text;
  try { text = await runScreenScan({ image, read: await loadQrReader(), onMiss: () => status("scanNoQrInSelection"), t: deps.t }); }
  finally { selecting = false; }
  const closeOnCancel = scanOnlyTab;
  scanOnlyTab = false; // only the first selection of a scan-only tab closes it
  if (text === null) {
    if (closeOnCancel && await returnToSource()) return;
    status("scanCaptureCancelled", "ok");
    return;
  }
  fromText(text);
  if (closeOnCancel) returnFor = pending; // null for a migration export or an unreadable link
}

// #85 (owner decision 2026-12-10): cancelling the selection in a tab opened only for it returns
// to the web page it came from and closes the tab. Nothing was imported. If the source page is
// gone, the tab stays with today's status. The same after a saved "Add account" when
// scanCloseCapture is on (owner decision 2026-12-15, option A).
async function returnToSource() {
  try {
    await deps.call("scanShowSource");
    const tab = await browser.tabs.getCurrent();
    await browser.tabs.remove(tab.id);
    return true;
  } catch { return false; }
}

// --- Capabilities and the scanner tab -------------------------------------------------------

const CAP_TEXT = { available: "scanCapAvailable", unknown: "scanCapUnknown", unavailable: "scanCapUnavailable",
  denied: "scanCapDenied", blocked: "scanCapBlocked", restricted: "scanCapRestricted", failed: "scanCapFailed" };

// Media device queries wait for a focused document (CI run 46625418231: an inactive window left
// the list empty). Image, link and screen are shown at once; the camera state has a deadline and
// falls back to "unknown" (the browser then asks when a scan starts).
const within = (promise, ms, fallback) => Promise.race([promise, new Promise((r) => setTimeout(() => r(fallback), ms))]);

export async function showCapabilities() {
  const text = (state) => deps.t(CAP_TEXT[state]);
  try {
    const s = deps.getSettings();
    $("capScreen").textContent = deps.screenApi ? deps.t("scanCapScreenPopup") : text("unavailable");
    $("capImage").textContent = text("available");
    $("capLink").textContent = text("available");
    $("qrScreenState").textContent = !deps.screenApi ? text("unavailable") : deps.t(deps.android ? "scanCapScreenRecapture" : "scanCapScreenPopup");
    const camera = await within(cameraCapability(s.scanCameraDenied, { blockedByBrowser: deps.android }), 2500, deps.android ? "blocked" : "unknown");
    $("capCamera").textContent = text(camera);
    $("scanRetryCamera").hidden = camera !== "denied";
    $("qrLiveState").textContent = camera === "available" || camera === "unknown" ? "" : text(camera);
    document.body.dataset.cameraCapability = camera;
    await within(fillCameras(s.scanCameraId), 2500, undefined);
  } catch (e) {
    document.body.dataset.capError = e?.name ?? "Error"; // diagnosis for the tests; no secret involved
  }
}

async function fillCameras(selected) {
  const select = $("scanCameraSelect");
  const cams = await listCameras();
  for (const o of [...select.options].slice(1)) o.remove();
  cams.forEach((c, i) => {
    const o = document.createElement("option");
    o.value = c.id;
    o.textContent = c.label || deps.t("scanCameraNumbered", [String(i + 1)]);
    select.append(o);
  });
  select.value = cams.some((c) => c.id === selected) ? selected : "";
  select.disabled = cams.length < 2;
}

// --- Entry ----------------------------------------------------------------------------------

// Android: the manual form goes into a collapsed "Add account manually" section (the QR section
// is open by default). Collapsing only hides content: form values and a QR preview stay.
function groupManualForm(t) {
  const section = $("accountForm").closest("section");
  const group = document.createElement("details");
  group.id = "manualGroup";
  group.className = "entry-group";
  const summary = document.createElement("summary");
  const title = document.createElement("h2");
  title.textContent = t("manualTitle");
  summary.append(title);
  group.append(summary, ...section.childNodes);
  section.append(group);
}

// #scan=<method> from the popup. A screen capture or a link the popup decoded (#scan=held,
// Android) is taken at once (it expires in the background); if the vault is locked, the scan
// waits for the unlock (resumeScan). reused (#84): the scan came to a tab that was already open, so
// that tab never counts as opened only for the scan and stays afterwards.
export async function scanFromHash(hash, { reused = false } = {}) {
  const m = /^#scan=(camera|photo|screen|image|link|ask|held)$/.exec(hash)?.[1];
  if (!m) return;
  scanOnlyTab = m === "screen" && !deps.android && !reused; // Android keeps the tab: it offers another selection
  let taken = {};
  if (m === "screen" || m === "held") {
    try { taken = await deps.call("scanTake", { kind: m }); }
    catch (e) { deps.say(deps.errorText(e), "error", "qrStatus"); offerFallback(); return; }
  }
  queued = { method: m, image: taken.image ?? null, text: taken.text ?? null };
  if (document.body.dataset.state === "unlocked") await resumeScan();
  else deps.say(deps.t("scanUnlockFirst"), "progress");
}

// #84: a decoded account, a queued scan, a running camera, decode or selection: not to be replaced.
export const scanBusy = () => !!(pending || queued || live || decoding || recapturing || selecting);

export async function resumeScan() {
  const q = queued;
  queued = null;
  if (!q) return;
  $("qrGroup").open = true;
  $("qrImport").scrollIntoView({ block: "start" });
  if (q.method === "screen") await screenFromCapture(q.image);
  else if (q.method === "held") fromText(q.text); // decoded in the popup: masked preview, explicit confirmation
  else if (q.method === "camera") await startCamera();
  else if (q.method === "photo") { status("scanPhotoTap", "progress"); (deps.android ? $("qrPhoto") : $("qrScan")).focus(); } // opening the camera app needs the user's tap
  else if (q.method === "image") { status("scanPickImage", "progress"); $("qrChoose").focus(); }
  else if (q.method === "link") $("qrUri").focus();
  else $("qrLive").focus(); // ask: the choices are shown
}

export function setupQrImport(d) {
  deps = d;
  $("qrImport").hidden = false;
  if (d.android) groupManualForm(d.t);
  // Firefox for Android adds its camera to the picker for any "image/…" accept value (and ignores
  // `capture`); file extensions alone open the document picker without it. Desktop keeps image/*.
  if (d.android) $("qrImageInput").accept = ".png,.jpg,.jpeg,.webp,.gif,.bmp";
  // Android (device test 2026-12-01): one card per working route. "Take a photo" replaces the live
  // camera (blocked by Firefox for extensions) and the separate camera-app button. The screen region
  // stays offered (device test 1.0.0.4): it captures the page this page was opened from again.
  if (d.android) {
    $("qrLive").hidden = true;
    $("qrScan").closest(".actions").hidden = true;
    $("qrPhoto").hidden = false;
    $("scanMethodGroup").hidden = true;
    $("scanMethodNote").hidden = true;
    $("scanMethodAndroid").hidden = false;
  }
  $("scanVibrateRow").hidden = !d.android;
  $("qrLive").addEventListener("click", startCamera);
  $("qrScreen").addEventListener("click", () => (d.android ? recapture() : status("scanScreenFromPopup", "progress")));
  $("scanBackToPage").addEventListener("click", () => deps.call("scanShowSource").catch(() => status("scanScreenNoSource")));
  $("qrScan").addEventListener("click", () => $("qrCameraInput").click());
  $("qrPhoto").addEventListener("click", () => { $("qrCameraInput").value = ""; $("qrCameraInput").click(); });
  $("qrChoose").addEventListener("click", () => { $("qrImageInput").value = ""; $("qrImageInput").click(); });
  $("qrLinkChoice").addEventListener("click", () => $("qrUri").focus());
  $("qrCameraInput").addEventListener("change", (ev) => fromFile(ev.target));
  $("qrImageInput").addEventListener("change", (ev) => fromFile(ev.target));
  $("qrRead").addEventListener("click", () => { const v = $("qrUri").value; $("qrUri").value = ""; fromText(v); });
  $("liveCancel").addEventListener("click", () => { stopCamera(); status("scanCameraCancelled", "ok"); });
  $("liveDialog").addEventListener("cancel", () => { stopCamera(); status("scanCameraCancelled", "ok"); }); // Escape
  $("scanRetryCamera").addEventListener("click", async () => {
    await saveScan({ scanCameraDenied: false });
    await showCapabilities();
    deps.selectTab("entries");
    await startCamera(); // an explicit retry by the user
  });
  $("qrToggleSecret").addEventListener("click", () => {
    if (!pending) return;
    shown = !shown;
    $("qrSecretValue").textContent = shown ? grouped(pending.secret) : masked(pending.secret);
    $("qrToggleSecret").setAttribute("aria-pressed", String(shown));
    $("qrToggleSecret").textContent = d.t(shown ? "qrHideSecret" : "qrShowSecret");
  });
  $("qrName").addEventListener("input", () => d.clearFieldErrors($("qrPreview")));
  $("qrCancel").addEventListener("click", () => { clearQr(); delete document.body.dataset.qrPreview; d.say(d.t("qrDiscarded"), "ok", "qrStatus"); });
  $("qrAdd").addEventListener("click", async () => {
    if (!pending) return;
    const { secret, algorithm, digits, period } = pending;
    const account = { name: $("qrName").value, url: "", secret, algorithm, digits, period };
    const back = returnFor === pending && d.getSettings().scanCloseCapture;
    const ok = await d.mutate("addAccount", { account }, undefined, "qrStatus", { fields: { name: $("qrName") } });
    if (ok) { clearQr(); delete document.body.dataset.qrPreview; }
    if (ok && back) await returnToSource(); // source page gone: the tab stays with the saved status
  });
  for (const id of ["qrCameraInput", "qrImageInput"]) $(id).addEventListener("cancel", () => status("scanPickCancelled", "ok"));
  addEventListener("pagehide", () => { stopCamera(); decoding?.cancel(); clearQr(); });
  showCapabilities();
}
