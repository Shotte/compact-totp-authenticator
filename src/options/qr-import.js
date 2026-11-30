// QR import for Firefox for Android (1.1-B3). Sources: Android image selection, camera capture
// (file input with capture) or a pasted otpauth:// link. The QR decoder (vendor/jsqr, pinned) is
// loaded only when an image is picked. The decoded account lives only in this module until the
// user confirms "Add account"; it goes through the normal addAccount message (validated and
// encrypted by the background like a manual entry). Cancel, a new source, a lock or leaving the
// page discards it. Nothing is logged or stored. No code is computed here: pages never run TOTP
// (static test); the code appears in the list after the account is added.
import { parseOtpauth } from "../lib/otpauth.js";
import { decodeQrFile } from "../lib/qr.js";

const $ = (id) => document.getElementById(id);
let pending = null, shown = false, deps = null;

function loadDecoder() {
  if (globalThis.jsQR) return Promise.resolve(globalThis.jsQR.default ?? globalThis.jsQR);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "../vendor/jsqr/jsQR.js";
    s.onload = () => resolve(globalThis.jsQR.default ?? globalThis.jsQR);
    s.onerror = () => reject(Object.assign(new Error("decoder"), { code: "unknown" }));
    document.head.append(s);
  });
}

const masked = (secret) => "•".repeat(Math.min(secret.length, 16));
const grouped = (secret) => secret.replace(/(.{4})/g, "$1 ").trim();

// Removes every trace of the decoded account from the page.
export function clearQr() {
  pending = null;
  shown = false;
  for (const id of ["qrName", "qrUri", "qrCameraInput", "qrImageInput"]) if ($(id)) $(id).value = "";
  for (const id of ["qrIssuerValue", "qrAccountValue", "qrAlgorithmValue", "qrDigitsValue", "qrPeriodValue", "qrSecretValue"]) if ($(id)) $(id).textContent = "";
  if ($("qrPreview")) $("qrPreview").hidden = true;
  if ($("qrToggleSecret")) { $("qrToggleSecret").setAttribute("aria-pressed", "false"); $("qrToggleSecret").textContent = deps?.t("qrShowSecret") ?? ""; }
}

function showPreview(account) {
  clearQr();
  pending = account;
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
}

async function fromText(text) {
  const { say, errorText } = deps;
  try { showPreview(parseOtpauth(text)); $("qrStatus").textContent = ""; delete $("qrStatus").dataset.kind; } // the preview heading says it
  catch (e) { clearQr(); say(errorText(e), "error", "qrStatus"); }
}

async function fromFile(input) {
  const { say, t, errorText } = deps;
  const file = input.files?.[0];
  input.value = ""; // the File reference is not kept
  if (!file) return;
  clearQr();
  say(t("qrReading"), "progress", "qrStatus");
  try {
    const text = await decodeQrFile(file, await loadDecoder());
    await fromText(text);
  } catch (e) { clearQr(); say(errorText(e), "error", "qrStatus"); }
}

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

export function setupQrImport(d) {
  deps = d;
  $("qrImport").hidden = false;
  groupManualForm(d.t);
  $("qrScan").addEventListener("click", () => $("qrCameraInput").click());
  $("qrChoose").addEventListener("click", () => $("qrImageInput").click());
  $("qrCameraInput").addEventListener("change", (ev) => fromFile(ev.target));
  $("qrImageInput").addEventListener("change", (ev) => fromFile(ev.target));
  $("qrRead").addEventListener("click", () => { const v = $("qrUri").value; $("qrUri").value = ""; fromText(v); });
  $("qrToggleSecret").addEventListener("click", () => {
    if (!pending) return;
    shown = !shown;
    $("qrSecretValue").textContent = shown ? grouped(pending.secret) : masked(pending.secret);
    $("qrToggleSecret").setAttribute("aria-pressed", String(shown));
    $("qrToggleSecret").textContent = d.t(shown ? "qrHideSecret" : "qrShowSecret");
  });
  $("qrCancel").addEventListener("click", () => { clearQr(); delete document.body.dataset.qrPreview; d.say(d.t("qrDiscarded"), "ok", "qrStatus"); });
  $("qrAdd").addEventListener("click", async () => {
    if (!pending) return;
    const { secret, algorithm, digits, period } = pending;
    const account = { name: $("qrName").value, url: "", secret, algorithm, digits, period };
    const ok = await d.mutate("addAccount", { account }, undefined, "qrStatus");
    if (ok) { clearQr(); delete document.body.dataset.qrPreview; }
  });
  window.addEventListener("pagehide", clearQr);
}
