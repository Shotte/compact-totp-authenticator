import { call, t, msg, localize, loadLanguage, uiLanguage, applyAppearance, keepSynced, errorText, unlockFailedText, initReveal, hidePasswords } from "../lib/ui.js";
import { LOCALES, LANGUAGE_NAMES } from "../lib/i18n.js";
import { loadSettings, validateSettings, DEFAULT_SETTINGS, APPEARANCE_KEYS } from "../lib/settings.js";
import { rowHeightPx, contrast, TEXT_CONTRAST } from "../lib/appearance.js";
import { MAX_IMPORT_BYTES, MAX_BACKUP_BYTES } from "../lib/legacy.js";
import { checkNewPassword } from "../lib/password-rules.js";
import { decodeMigrationUri } from "../lib/import-formats.js";
import { checkSecret, legacyCompatibility, secretWarnings } from "../lib/accounts.js";
import { backupReminderDue, validBackupInfo, recordBackup } from "../lib/backup-reminder.js";
import { biometricSupported, createPasskey, enrolBiometric, RP_ORIGINS } from "../lib/biometric.js";
import { setupQrImport, clearQr, scanFromHash, resumeScan, scanBusy, showCapabilities } from "./qr-import.js";
import { setupSync } from "./sync.js";
import { answerScans } from "../lib/scan-tab.js";

const $ = (id) => document.getElementById(id);
let state = { revision: 0, accounts: [] };
let editingId = null;
let sync = null; // section "Shared vault" (#24)

// Contextual status (operator feedback 01): every section has its own live region and the
// message appears where the user acts. Only one region holds text at a time, so a message is
// announced once. A region inside a hidden view (e.g. after a lock) falls back to the
// first status of its section (e.g. step 2 of a replacement that was just closed, F3-3),
// otherwise to the general vault status at the top.
// entryId: the message also appears in that entry's row, where the user acted.
let entryNote = null;
function say(text, kind = "ok", where = "message", entryId = null) {
  let target = $(where);
  if (target?.closest("[hidden]")) target = target.closest("section")?.querySelector(".status");
  if (!target || target.closest("[hidden]")) target = $("message");
  for (const el of document.querySelectorAll(".status")) {
    if (el !== target) { el.textContent = ""; delete el.dataset.kind; }
  }
  target.textContent = text;
  target.dataset.kind = kind;
  entryNote = entryId && text ? { id: entryId, text, kind } : null;
  showEntryNote();
}
// The region below the list stays the one that is announced; the copy in the row is for the eye only (CSS).
function showEntryNote() {
  for (const el of document.querySelectorAll("#accounts [data-note]")) delete el.dataset.note;
  const row = entryNote && rowOf(entryNote.id);
  $("listStatus").classList.toggle("sr-only", !!row);
  if (row) Object.assign(row.querySelector("td.name").dataset, { note: entryNote.text, kind: entryNote.kind });
}
const rowOf = (id) => [...$("accounts").tBodies[0].rows].find((r) => r.dataset.id === id);
// A step with its own buttons names its status region (data-status), else the section's first.
const areaOf = (el) => el.closest("[data-status]")?.dataset.status ?? el.closest("section")?.querySelector(".status")?.id ?? "message";
// Bring a newly shown part into view and move the focus there (F3-3). Instant on purpose: it
// follows the user's own click, and Firefox stalls smooth scrolling in a covered window.
function reveal(focusEl, viewEl = focusEl) {
  focusEl.focus({ preventScroll: true });
  viewEl.scrollIntoView({ block: viewEl === focusEl ? "start" : "center" });
}

// Options tabs (#21): WAI-ARIA tabs pattern with automatic activation (arrow keys, Home,
// End). The selected tab lives in the location hash, so re-rendering, saving, importing or an
// error never switches it; a fresh page opens on "2FA entries". Leaving a tab clears its
// password fields: no password survives a tab switch.
const TABS = ["entries", "vault", "general", "security", "appearance", "scanner"];
const currentTab = () => TABS.find((t) => $(`tab-${t}`).getAttribute("aria-selected") === "true");
function selectTab(name, { focus = false } = {}) {
  if (!TABS.includes(name)) name = "entries";
  for (const t of TABS) {
    const on = t === name, tab = $(`tab-${t}`), panel = $(`panel-${t}`);
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    if (!on && !panel.hidden) { hidePasswords(panel); clearFieldErrors(panel); for (const p of panel.querySelectorAll('input[type="password"]')) p.value = ""; }
    panel.hidden = !on;
  }
  if (focus) $(`tab-${name}`).focus();
  if (location.hash.slice(1) !== name) history.replaceState(null, "", `#${name}`);
}
function initTabs() {
  for (const t of TABS) $(`tab-${t}`).addEventListener("click", () => selectTab(t));
  $("tabs").addEventListener("keydown", (ev) => {
    const i = TABS.indexOf(currentTab());
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[ev.key];
    if (next === undefined) return;
    ev.preventDefault();
    selectTab(TABS[(next + TABS.length) % TABS.length], { focus: true });
  });
  addEventListener("hashchange", followHash);
  followHash();
}
// "#conflicts" (popup notice, #24): the Vault tab at the open sync conflicts, after the unlock if needed.
let conflictsWanted = false;
function followHash() {
  const name = location.hash.slice(1);
  if (name === "conflicts") conflictsWanted = true;
  selectTab(name === "conflicts" ? "vault" : name);
  showConflicts();
}
function showConflicts() {
  if (!conflictsWanted || document.body.dataset.state !== "unlocked") return;
  conflictsWanted = false;
  sync.showReview().catch(() => {});
}

// Vault-dependent parts of every tab are shown only while unlocked; a hint points to the
// setup or unlock form above the tabs otherwise.
function showVault(unlocked) {
  for (const el of document.querySelectorAll(".needs-vault")) el.hidden = !unlocked;
  for (const el of document.querySelectorAll(".locked-only")) el.hidden = unlocked;
}

// fields: service reason → input; such an error appears at that field instead of in `where`.
async function run(fn, where = "message", { fields, entryId } = {}) {
  try { return await fn(); } catch (e) {
    const field = e.code === "invalid" && fields?.[e.reason];
    if (field) { say("", "ok", where); showFieldErrors(field.closest("form, #qrPreview"), new Map([[field, errorText(e)]])); return undefined; }
    if (e.code === "locked") await showLocked();
    say(errorText(e), "error", where, entryId);
    if (e.code === "conflict" || e.code === "unknown") await refresh(false); // show what storage holds
    return undefined;
  }
}

// Locked view: "setup" (no vault), "unlock" or "recover" (explicit, confirmed restore).
async function showLocked(mode) {
  let biometric = false; // a biometric session (1.2) reaches this page: administration needs the password
  if (!mode) { const st = await call("status"); mode = st.initialized ? "unlock" : "setup"; biometric = st.level === "biometric"; }
  state = { revision: 0, accounts: [] };
  $("accounts").tBodies[0].replaceChildren();
  clearImport();
  clearQr();
  clearReplace();
  sync.clear();
  dropBackupConfirm();
  $("previousBox").hidden = true;
  $("lockedView").hidden = false;
  showVault(false);
  $("lockBtn").hidden = true;
  hidePasswords(document);
  for (const p of document.querySelectorAll('input[type="password"]')) p.value = ""; // refused entries are kept until here (#175)
  clearFieldErrors(document);
  for (const [id, m] of [["setupForm", "setup"], ["unlockForm", "unlock"], ["recoveryForm", "recover"]]) {
    $(id).hidden = m !== mode;
    $(id).reset();
  }
  resetForm();
  $("bioSetting").hidden = true;
  setSecurityEditable(false);
  document.body.dataset.state = "locked";
  document.body.dataset.locked = mode;
  if (biometric) say(t("errPasswordRequired"));
}

// 1.2 biometric setting (docs/S3-UI-PROPOSAL-1.2.md §3). Shown only in a password session on a
// validated platform. A revoked host permission keeps password unlock and is explained here;
// it is never re-requested without the user's click.
let bioHadPermission = true; // set when the enrolment form opens (UX-S3-01)
async function showBiometric() {
  const box = $("bioSetting");
  box.hidden = !(await biometricSupported());
  if (box.hidden) return;
  let sec;
  try { sec = await call("getSecuritySettings"); } catch { box.hidden = true; return; }
  // The display copy may be older than the vault: show the enforced values.
  settings = { ...settings, ...pickSecurity(sec) };
  fillSettingsForm(settings);
  const permitted = await browser.permissions.contains(RP_ORIGINS).catch(() => false);
  $("bioEnabled").checked = sec.biometric.enrolled && sec.biometric.active && permitted;
  $("bioForm").hidden = true;
  hidePasswords($("bioForm"));
  if (sec.biometric.enrolled && !permitted) say(t("bioPermissionRevoked"), "error", "bioStatus");
  else if (sec.biometric.enrolled && !sec.biometric.active) say(t("bioNeedsSetup"), "error", "bioStatus");
}

// Password forms: inputs are cleared after every attempt; progress shown while PBKDF2 runs.
// `errors` maps a service reason to a complete, form-specific sentence (feedback 02). A
// session that expired or was locked meanwhile switches to the locked view and says that
// the action was not carried out.
// #175: messages at the field. Firefox for Android blocks an invalid form without saying why (Mozilla bug
// 1510450), so these forms are novalidate and checked here; the service still enforces every rule itself.
function clearFieldErrors(root) {
  for (const p of root.querySelectorAll(".field-error")) {
    const input = document.querySelector(`[aria-describedby~="${p.id}"]`);
    const rest = input.getAttribute("aria-describedby").split(" ").filter((id) => id !== p.id).join(" ");
    if (rest) input.setAttribute("aria-describedby", rest); else input.removeAttribute("aria-describedby");
    input.removeAttribute("aria-invalid");
    p.remove();
  }
}
// errors: Map of input → text. The first field in the form gets the focus (opened, if it is in a closed group).
function showFieldErrors(form, errors) {
  clearFieldErrors(form);
  for (const [input, text] of errors) {
    const p = document.createElement("p");
    p.id = `${form.id}-${input.name || input.id}-error`;
    p.className = "field-error";
    p.textContent = text;
    input.closest("label").after(p);
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", `${p.id} ${input.getAttribute("aria-describedby") ?? ""}`.trim());
  }
  const first = [...form.querySelectorAll("input, select")].find((f) => errors.has(f));
  for (let d = first.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
  first.focus({ preventScroll: true });
  first.closest("label").scrollIntoView({ block: "center" });
}
function inputErrors(form) {
  const errors = new Map();
  for (const f of form.elements) {
    if (f.required && !f.disabled && !(f.type === "checkbox" ? f.checked : f.value)) errors.set(f, t(f.type === "checkbox" ? "fieldTick" : "fieldRequired"));
  }
  const [next, confirm] = form.querySelectorAll('input[autocomplete="new-password"]:enabled');
  if (next && !errors.has(next)) {
    try { checkNewPassword(next.value, confirm.value); }
    catch (e) {
      const field = e.reason === "password-mismatch" ? confirm : next;
      if (!errors.has(field)) errors.set(field, errorText(e));
    }
  }
  return errors;
}

// Empty or invalid input: messages at the fields, nothing sent, all entries kept (#175, #177).
function refusedInput(form, where) {
  clearFieldErrors(form);
  const wrong = inputErrors(form);
  if (!wrong.size) return false;
  say("", "ok", where);
  showFieldErrors(form, wrong);
  return true;
}

function passwordForm(id, handler, { progress = "unlocking", after, errors = {}, fieldOf = {} } = {}) {
  $(id).addEventListener("input", () => clearFieldErrors($(id)));
  $(id).addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const form = $(id), fields = [...form.elements], where = areaOf(form);
    const value = (f) => (f.type === "checkbox" ? f.checked : f.type === "file" ? f.files[0] : f.value);
    if (refusedInput(form, where)) return;
    let refused = null, kept = false, stopped = false; // stopped: the user said no (handler returns false)
    const shownState = document.body.dataset.state;
    const values = Object.fromEntries(fields.filter((f) => f.name && f.type !== "submit" && (f.type !== "radio" || f.checked)).map((f) => [f.name, value(f)]));
    values.action = ev.submitter?.value; // forms with more than one action (#25)
    hidePasswords(form); // masked at once, not only after the background answers (#152)
    fields.forEach((f) => { f.disabled = true; });
    say(t(progress), "progress", where);
    try { kept = stopped = (await handler(values, where)) === false; }
    catch (e) {
      if (e.code === "locked") {
        if (document.body.dataset.state === "unlocked") await showLocked();
        say(t("lockedDuringAction"), "error");
        return;
      }
      // #175: a refused entry stays (masked) and only needs correcting, unless the action locked the vault
      kept = e.code === "invalid" && document.body.dataset.state === shownState;
      const field = form.elements[fieldOf[e.reason]];
      if (field && !field.closest("[hidden]")) { refused = new Map([[field, errorText(e)]]); say("", "ok", where); return; }
      const key = (e.reason && errors[e.reason]) || errors[e.code];
      if (key && errors.onError) errors.onError(e);
      say(key ? t(key)
        : e.reason === "unlock" || e.reason === "restore" ? await unlockFailedText() : e.reason === "damaged" ? t("vaultDamaged") : errorText(e), "error", where);
      if (e.code === "unknown") await refresh(false).catch(() => {}); // show what storage holds
    }
    finally {
      hidePasswords(form);
      fields.forEach((f) => { f.disabled = false; if (f.type === "password" && !kept) f.value = ""; });
      after?.();
      if (kept && !refused) ((stopped && ev.submitter) || form.querySelector('input[type="password"]')).focus();
      if (refused) showFieldErrors(form, refused); // the fields can take the focus again
    }
  });
}

async function refresh(clearMessage = true) {
  try {
    state = await call("listAccounts");
  } catch (e) {
    if (e.code === "locked") { await showLocked(); return; }
    throw e;
  }
  if (clearMessage) say("");
  $("lockedView").hidden = true;
  showVault(true);
  $("lockBtn").hidden = false;
  setSecurityEditable(true);
  renderAccounts();
  updateExportForm();
  await showBackupReminder();
  await showBiometric();
  await sync.show();
  await showPrevious(); // before the state flips, so "unlocked" means the page is complete
  document.body.dataset.state = "unlocked";
  showConflicts();
  await resumeScan(); // a scan started from the popup while the vault was locked
}

function cell(cls, text) {
  const td = document.createElement("td");
  td.className = cls;
  td.textContent = text;
  return td;
}
// icon: a compact symbol instead of the word (F3-1); name and tooltip keep the word.
function button(key, name, onClick, disabled = false, icon = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = icon || t(key);
  if (icon) { b.className = "move"; b.title = t(key); } // not .icon: rows.css styles the popup copy icon
  b.setAttribute("aria-label", `${t(key)}: ${name}`);
  b.disabled = disabled;
  b.addEventListener("click", onClick);
  return b;
}

// Rows are rebuilt after every change: the focus stays on the same button of the same entry (or, if that is
// disabled or the entry is gone, on the nearest one), and nothing scrolls.
function renderAccounts() {
  const tbody = $("accounts").tBodies[0], active = tbody.contains(document.activeElement) ? document.activeElement : null;
  const at = active && { id: active.closest("tr").dataset.id, row: active.closest("tr").sectionRowIndex, button: [...active.parentElement.children].indexOf(active) };
  drawAccounts();
  showEntryNote();
  if (!at) return;
  const buttons = [...((rowOf(at.id) ?? tbody.rows[Math.min(at.row, tbody.rows.length - 1)]).querySelectorAll("button"))];
  const next = buttons[at.button]?.disabled ? buttons.slice(1, 4).find((b) => !b.disabled) : buttons[at.button];
  (next ?? $("panel-entries")).focus({ preventScroll: true });
}
function drawAccounts() {
  const list = state.accounts;
  const rows = list.map((a, i) => {
    const tr = document.createElement("tr");
    tr.dataset.id = a.id;
    const actions = cell("actions", "");
    // U1: favorites are the first block; ↑/↓ stay inside a block (the service enforces it too).
    const star = button("favorite", a.name, () => mutate("setFavorite", { id: a.id, favorite: !a.favorite }, undefined, "listStatus", { entryId: a.id }), false, a.favorite ? "★" : "☆");
    star.setAttribute("aria-pressed", String(a.favorite === true));
    if (a.favorite && list[i + 1] && !list[i + 1].favorite) tr.className = "fav-last";
    actions.append(star,
      button("moveUp", a.name, () => move(a, i - 1), i === 0 || !list[i - 1].favorite !== !a.favorite, "↑"),
      button("moveDown", a.name, () => move(a, i + 1), i === list.length - 1 || !list[i + 1].favorite !== !a.favorite, "↓"),
      button("edit", a.name, () => edit(a)),
      button("delete", a.name, () => remove(a)));
    tr.append(cell("name", a.name), cell("site", a.url), cell("type", `${a.algorithm} · ${a.digits} · ${a.period}s`), actions);
    return tr;
  });
  if (!rows.length) {
    const tr = document.createElement("tr");
    const td = cell("empty", t("noAccounts"));
    td.colSpan = 4;
    tr.append(td);
    rows.push(tr);
  }
  $("accounts").tBodies[0].replaceChildren(...rows);
}

const mutate = (cmd, args, done, where, { fields, entryId } = {}) => run(async () => {
  const r = await call(cmd, { ...args, revision: state.revision });
  state.revision = r.revision;
  if (r.locked) { await showLocked(); say(t("savedLocked")); return true; }
  await refresh(false);
  say(t(r.warnings?.includes("short-secret") ? "savedWeak" : done ?? "saved"), "ok", where, entryId);
  if (entryId) rowOf(entryId)?.scrollIntoView({ block: "nearest" }); // only if a move took it out of view
  return true;
}, where, { fields, entryId });

const move = (a, toIndex) => mutate("moveAccount", { id: a.id, toIndex }, undefined, "listStatus", { entryId: a.id });
function remove(a) {
  if (confirm(t("confirmDelete", [a.name]))) mutate("deleteAccount", { id: a.id }, "deleted", "listStatus", { entryId: a.id });
}

function edit(a) {
  editingId = a.id;
  const f = $("accountForm").elements;
  f.name.value = a.name;
  f.url.value = a.url;
  f.secret.value = "";
  f.secret.required = false; // empty keeps the stored key
  f.secret.setAttribute("aria-describedby", "secretHint");
  const group = $("accountForm").closest("details"); // Android: the manual section may be collapsed
  if (group) group.open = true;
  $("formTitle").dataset.mode = "edit";
  f.algorithm.value = a.algorithm;
  f.digits.value = String(a.digits);
  f.period.value = String(a.period);
  $("secretHint").hidden = false;
  $("cancelEdit").hidden = false;
  $("formTitle").textContent = t("editAccount");
  f.name.focus();
}

function resetForm() {
  editingId = null;
  $("accountForm").reset(); // clears and masks the key
  $("accountForm").elements.secret.required = true;
  $("accountForm").elements.secret.removeAttribute("aria-describedby");
  clearFieldErrors($("accountForm"));
  $("secretHint").hidden = true;
  $("secretWeak").hidden = true;
  $("cancelEdit").hidden = true;
  delete $("formTitle").dataset.mode;
  $("formTitle").textContent = t("addAccount");
}

async function submitAccount(ev) {
  ev.preventDefault();
  const form = $("accountForm"), f = form.elements;
  hidePasswords(form);
  if (refusedInput(form, "accountStatus")) return;
  try { if (f.secret.value) checkSecret(f.secret.value); }
  catch (e) { say("", "ok", "accountStatus"); showFieldErrors(form, new Map([[f.secret, errorText(e)]])); return; }
  const account = { name: f.name.value, url: f.url.value, algorithm: f.algorithm.value,
    digits: Number(f.digits.value), period: Number(f.period.value) };
  if (f.secret.value) account.secret = f.secret.value;
  const fields = { name: f.name, url: f.url, "secret-format": f.secret, duplicate: f.secret, algorithm: f.algorithm, digits: f.digits, period: f.period };
  const id = editingId;
  const ok = await (id
    ? mutate("updateAccount", { id, patch: account }, undefined, "accountStatus", { fields })
    : mutate("addAccount", { account }, undefined, "accountStatus", { fields }));
  if (ok && id && rowOf(id)) { // the form closes: back to the entry, with the result there
    say($("accountStatus").textContent, "ok", "listStatus", id);
    rowOf(id).querySelectorAll("button")[3].focus({ preventScroll: true });
    rowOf(id).scrollIntoView({ block: "nearest" });
  }
  if (ok) resetForm(); // a refused key stays, masked, and only needs correcting; saving, a tab switch or a lock clears it
}

// Import (C5): the page keeps the preview's revision and file hash, the replacement names the
// user types, and a reference to the chosen File (not its text). The file is read again for
// the apply; the background checks that its hash matches the preview (operator feedback 01).
// A scanned Google Authenticator export QR code takes the same path as a Blob of the decoded
// text, held like a scanned account (SECURITY.md §15) until apply, cancel, a lock or pagehide.
let importPlan = null;

function clearImport() {
  importPlan = null;
  $("preview").hidden = true;
  $("preview").tBodies[0].replaceChildren();
  $("importSummary").textContent = "";
  $("importSkipped").hidden = true;
  $("importSkippedList").replaceChildren();
  $("importApply").disabled = true;
  $("importApply").hidden = true; // shown with a preview only
  $("importCancel").hidden = true;
  $("importMasterLabel").hidden = true;
  hidePasswords($("importMasterLabel"));
  $("importMasterPassword").value = "";
  $("replaceSwitchBox").hidden = true;
}

// BR3: one file field. An encrypted CTA backup first needs its two passwords (the check form);
// every other file goes straight to the import preview.
async function previewFile() {
  const input = $("importFile");
  const file = input.files[0];
  clearReplace(true);
  $("restoreExportForm").hidden = true;
  say("", "ok", "restoreStatus");
  if (file && file.size <= MAX_BACKUP_BYTES && await isBackup(file)) {
    clearImport();
    say("", "ok", "importStatus");
    $("restoreExportForm").hidden = false;
    $("restoreExportForm").elements.password.focus();
    return true;
  }
  input.value = "";
  return previewImport(file);
}
// "cta-export" is EXPORT_FORMAT; that module stays out of pages (background-only).
const isBackup = async (file) => { try { return JSON.parse(await file.text())?.format === "cta-export"; } catch { return false; } };

// otpauth-migration QR code from any scan route (F1, #105): one QR code is one self-contained
// batch; its position ("2 of 3") is shown when the export has several.
async function previewScanned(text) {
  selectTab("vault");
  let batch = null;
  try { const d = decodeMigrationUri(text); if (d.batchSize > 1) batch = d; } catch { /* the preview shows the reason */ }
  if (await previewImport(new Blob([text]))) {
    say(batch ? t("importScannedBatch", [String(batch.batchIndex + 1), String(batch.batchSize)]) : t("importScanned"), "ok", "importStatus");
  }
  reveal($("importTitle"), $("importStatus"));
}

// Returns true when a preview is shown.
let importReading = 0; // files being read and checked: no preview yet, but an import in progress (#84)
async function previewImport(file) {
  importReading++;
  try { return await readImport(file); } finally { importReading--; }
}
async function readImport(file) {
  clearImport();
  if (!file) return false;
  if (file.size > MAX_IMPORT_BYTES) { say(t("errMalformed"), "error", "importStatus"); return false; }
  const text = await file.text();
  const p = await run(() => call("importPreview", { text }), "importStatus");
  if (!p) return false;
  say("", "ok", "importStatus");
  showPlan(p, { revision: p.revision, fileHash: p.fileHash, file });
  $("importMasterLabel").hidden = false;
  return true;
}

// The selection preview of a plaintext file or a checked backup (BR1): one checkbox per
// importable row, all ticked; duplicates, conflicts and invalid rows cannot be chosen (D-I1).
const IMPORTABLE = ["new", "name-conflict", "needs-name"];
function showPlan(p, plan) {
  const label = { new: "statusNew", duplicate: "statusDuplicate", "name-conflict": "statusNameConflict",
    "needs-name": "statusNeedsName", invalid: "statusInvalid", conflict: "statusConflict" };
  let unnamed = 0;
  const nameInputs = [];
  $("preview").tBodies[0].replaceChildren(...p.rows.map((r) => {
    const tr = document.createElement("tr");
    let status = t(label[r.status]);
    if (r.status === "invalid" && r.reason) status += ` (${msg(`reason_${r.reason.replace(/-/g, "_")}`) || r.reason})`;
    if (r.warnings.includes("short-secret")) status += ` (${t("warnShort")})`;
    const st = cell(`status-${r.status}`, status);
    tr.dataset.status = r.status;
    const name = cell("name", r.name);
    if (r.status === "needs-name") { // editable replacement name, validated again on apply
      const field = document.createElement("input");
      field.type = "text";
      field.maxLength = 100;
      field.required = true;
      field.value = t("importUnnamed", [String(++unnamed)]);
      field.setAttribute("aria-label", `${t("importNameLabel")} (${t("importGeneratedName")})`);
      field.dataset.index = String(r.index);
      nameInputs.push(field);
      const hint = document.createElement("span"); // the name was generated, not in the file
      hint.className = "generated";
      hint.textContent = t("importGeneratedName");
      name.replaceChildren(field, " ", hint);
    }
    const pick = document.createElement("td");
    if (IMPORTABLE.includes(r.status)) {
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = true;
      box.dataset.index = String(r.index);
      box.setAttribute("aria-label", r.name || t("importNameLabel"));
      pick.append(box);
    }
    tr.append(pick, name, cell("site", r.url), st);
    return tr;
  }));
  const c = p.counts;
  $("importSummary").textContent = t("importCounts", [String(c.new ?? 0), String(c.duplicate ?? 0),
    String(c["name-conflict"] ?? 0), String(c["needs-name"] ?? 0), String(c.invalid ?? 0)])
    + (c.conflict ? `, ${t("importConflictCount", [String(c.conflict)])}` : "");
  // Skipped rows with their reasons (names and reasons only), reported again after the apply.
  const skipped = p.rows.filter((r) => !IMPORTABLE.includes(r.status)).map((r) => ({
    name: r.name || "—",
    why: r.status !== "invalid" ? t(label[r.status])
      : `${t("statusInvalid")}${r.reason ? `: ${msg(`reason_${r.reason.replace(/-/g, "_")}`) || r.reason}` : ""}`,
  }));
  importPlan = { ...plan, nameInputs, skipped };
  $("importSelectAll").checked = true;
  $("preview").hidden = false;
  $("importApply").hidden = false;
  $("importCancel").hidden = false;
  updateSelection();
}
const picked = () => [...$("preview").tBodies[0].querySelectorAll("input[type=checkbox]")];
function updateSelection() {
  const boxes = picked();
  $("importApply").disabled = !boxes.some((b) => b.checked);
  $("importSelectAll").checked = boxes.length > 0 && boxes.every((b) => b.checked);
  $("importSelectAll").disabled = !boxes.length;
}

async function applyImport() {
  if (!importPlan) return;
  const { revision, fileHash, nameInputs, file, token, skipped: notImportable } = importPlan;
  const names = Object.fromEntries(nameInputs.map((f) => [f.dataset.index, f.value]));
  const boxes = picked();
  const selected = boxes.filter((b) => b.checked).map((b) => Number(b.dataset.index));
  // unticked rows are reported like skipped ones: never silent
  const unticked = boxes.filter((b) => !b.checked).map((b) => ({ name: b.getAttribute("aria-label"), why: t("importNotSelected") }));
  const skipped = [...notImportable, ...unticked];
  if (token) { await addFromBackup(token, selected, names, skipped); return; }
  const masterPassword = $("importMasterPassword").value;
  hidePasswords($("importMasterLabel"));
  $("importApply").disabled = true; // the password stays after a refusal (#175); clearImport() empties it otherwise
  say(t("importing"), "progress", "importStatus");
  let text;
  try { text = await file.text(); } catch { clearImport(); say(t("importReread"), "error", "importStatus"); return; }
  let r;
  try { r = await call("importApply", { revision, fileHash, text, names, masterPassword, selected }); } catch (e) {
    // Only a fixable input error (e.g. a missing name) keeps this preview; anything else
    // (conflict, lock, unknown outcome) needs a new preview of the current vault.
    if (e.code === "invalid") $("importApply").disabled = false; else clearImport();
    if (e.code === "locked") await showLocked();
    else if (e.code !== "invalid") await refresh(false);
    say(errorText(e), "error", "importStatus");
    return;
  }
  await importDone(r, skipped);
}

// backup: from an encrypted backup, so no advice to delete a plaintext file.
async function importDone(r, skipped, backup = false) {
  clearImport();
  const done = skipped.length
    ? t(backup ? "importBackupDoneSkipped" : "importDoneSkipped", [String(r.imported), String(skipped.length)])
    : t(backup ? "importBackupDone" : "importDone", [String(r.imported)]);
  if (r.locked) { await showLocked(); say(`${done} ${t("errLocked")}`); return; }
  state.revision = r.revision;
  await refresh(false);
  if (skipped.length) { // never silent: each skipped entry with its reason
    $("importSkippedSummary").textContent = t("importSkippedSummary", [String(skipped.length)]);
    $("importSkippedList").replaceChildren(...skipped.map((x) => {
      const li = document.createElement("li");
      li.textContent = `${x.name}: ${x.why}`;
      return li;
    }));
    $("importSkipped").hidden = false;
  }
  say(done, "ok", "importStatus");
}

// Appearance and behaviour settings (storage.local "settings", never vault data).
let settings;

function fillSettingsForm(s) {
  const f = $("settingsForm").elements;
  f.theme.value = s.theme;
  f.customColors.checked = s.customColors;
  f.fg.value = s.fg;
  f.bg.value = s.bg;
  f.fontSize.value = String(s.fontSize);
  f.rowHeight.value = String(s.rowHeight);
  f.columns.value = String(s.columns);
  f.sort.value = s.sort;
  f.autoLockMinutes.value = String(s.autoLockMinutes);
  f.idleLock.checked = s.idleLock;
  f.idleLockMinutes.value = String(s.idleLockMinutes);
  // D-10a: the lock settings are editable only in a password session; the background enforces
  // the same rule (setSecuritySettings needs level "password").
  f.autoLockMinutes.disabled = f.idleLock.disabled = !securityEditable;
  f.idleLockMinutes.disabled = !securityEditable || !s.idleLock;
  f.scanMethod.value = s.scanMethod;
  f.language.value = s.language;
  f.scanCameraId.value = s.scanCameraId;
  f.scanVibrate.checked = s.scanVibrate;
  f.scanCloseCapture.checked = s.scanCloseCapture;
  f.backupReminder.checked = s.backupReminder;
}

function readSettingsForm() {
  const f = $("settingsForm").elements;
  // Starts from the current settings, so state that has no form field (scanCameraDenied) is kept.
  return validateSettings({ ...settings, theme: f.theme.value, customColors: f.customColors.checked, fg: f.fg.value,
    bg: f.bg.value, fontSize: Number(f.fontSize.value), rowHeight: f.rowHeight.value, columns: Number(f.columns.value), sort: f.sort.value,
    autoLockMinutes: Number(f.autoLockMinutes.value), idleLock: f.idleLock.checked,
    idleLockMinutes: Number(f.idleLockMinutes.value), scanMethod: f.scanMethod.value, scanCameraId: f.scanCameraId.value,
    scanVibrate: f.scanVibrate.checked, scanCloseCapture: f.scanCloseCapture.checked, language: f.language.value,
    backupReminder: f.backupReminder.checked });
}

// The options page follows only the theme (auto, light, dark). Custom colors, font size and
// row height belong to the popup list and are applied only to the preview box, which uses
// the same rows.css as the popup (operator feedback 01).
function showAppearance(s) {
  applyAppearance({ ...s, customColors: false });
  const tokens = applyAppearance(s, document.querySelector("#appearance .preview"));
  const f = $("settingsForm").elements;
  f.fg.disabled = f.bg.disabled = !s.customColors;
  $("fontSizeOut").textContent = `${s.fontSize} px`;
  // The chosen text color is kept in the settings; if it is too faint on the background the
  // popup uses a readable one. Say which color is used and why (feedback 02).
  $("contrastNote").hidden = !tokens.fgAdjusted;
  if (tokens.fgAdjusted) {
    const ratio = (Math.floor(contrast(s.fg, s.bg) * 10) / 10).toLocaleString(uiLanguage());
    $("contrastNote").textContent = t("contrastAdjustedDetail", [s.fg, tokens.fg, ratio, String(TEXT_CONTRAST).replace(".", t("decimalSep"))]);
  }
  // Effective height of every choice, so that equal results at large font sizes are visible.
  for (const input of f.rowHeight) {
    const choice = input.value === "auto" ? "auto" : Number(input.value);
    input.parentElement.querySelector(".eff").textContent = ` (${t("rowEffective", [String(rowHeightPx(s.fontSize, choice))])})`;
  }
  const px = rowHeightPx(s.fontSize, s.rowHeight);
  $("rowNote").hidden = false;
  $("rowNote").textContent = s.rowHeight !== "auto" && px !== s.rowHeight
    ? t("rowRaised", [String(px)]) : t("rowEffectiveNote", [String(px)]);
}

let securityEditable = false; // true only while a password session is open (D-10a)
function setSecurityEditable(on) {
  securityEditable = on;
  $("lockSettingsLocked").hidden = on;
  if (settings) fillSettingsForm(settings);
}

// A lock-setting save writes the storage.local display copy in the background after the vault
// commit. Other settings are written only after it, or the two read-modify-writes can overwrite
// each other (lost update, e.g. a language choice reverted; #112).
// The reverse order holds too: a lock-setting save starts only after a pending page write.
let securityWrite = null, plainWrite = null;
async function saveSettings(next, where = "appearanceStatus") {
  await securityWrite?.catch(() => {});
  settings = next;
  showAppearance(settings);
  await (plainWrite = browser.storage.local.set({ settings }));
  say(t("saved"), "ok", where);
}

// C3.4: the idle lock needs the optional "idle" permission. permissions.request() must run
// directly in the user's change handler; a denied or revoked permission switches it off.
const IDLE = { permissions: ["idle"] };
// 1.2 (S2 §5): the lock settings are written only through the background, into the vault, in a
// password session. storage.local keeps a display copy that is never enforced.
const SECURITY_FIELDS = ["autoLockMinutes", "idleLock", "idleLockMinutes"];
const pickSecurity = (s) => Object.fromEntries(SECURITY_FIELDS.map((k) => [k, s[k]]));
async function saveSecurity(name, where) {
  const next = pickSecurity(readSettingsForm());
  // The permission request must run in the user's change handler; it is given back only after
  // the vault no longer asks for the idle lock, so a failed save never weakens the lock.
  if (name === "idleLock" && next.idleLock && !(await browser.permissions.request(IDLE).catch(() => false))) {
    fillSettingsForm(settings);
    say(t("idlePermissionDenied"), "error", where);
    return;
  }
  await plainWrite?.catch(() => {}); // after the permission request, which needs the user's click
  try { await (securityWrite = call("setSecuritySettings", next)); }
  catch (e) {
    fillSettingsForm(settings);
    say(e.code === "locked" ? t("lockSettingsNeedUnlock") : errorText(e), "error", where);
    return;
  }
  if (name === "idleLock" && !next.idleLock) await browser.permissions.remove(IDLE).catch(() => {});
  settings = { ...settings, ...next };
  fillSettingsForm(settings);
  say(t("saved"), "ok", where);
}
// Language choices (R1.9): "automatic" plus every bundled locale, named in its own language.
function fillLanguageChoices() {
  const sel = $("settingsForm").elements.language;
  for (const l of LOCALES) { const o = document.createElement("option"); o.value = l; o.lang = l.replace("_", "-"); o.textContent = LANGUAGE_NAMES[l]; sel.append(o); }
}

function showPopupSize() {
  const auto = settings.listMaxHeight === "auto";
  $("popupSizeNote").textContent = auto ? t("popupSizeAuto") : t("popupSizeSaved", [String(settings.listMaxHeight)]);
  $("restoreAutoSize").disabled = auto;
}

async function initSettings() {
  settings = await loadSettings(browser.storage.local);
  // The enforced values (vault), when a session is open; otherwise the plain copy.
  try { settings = { ...settings, ...pickSecurity(await call("getSecuritySettings")) }; } catch { /* locked */ }
  if (settings.idleLock && !(await browser.permissions.contains(IDLE))) {
    settings = { ...settings, idleLock: false };
    await browser.storage.local.set({ settings });
  }
  fillSettingsForm(settings);
  showAppearance(settings);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => showAppearance(settings));
  const form = $("settingsForm");
  // Settings in other tabs (language, lock, backup reminder) belong to this form through the form attribute; their
  // events do not bubble through it, so both listeners sit on the document (#21).
  const ofForm = (t) => t === form || t.form === form;
  document.addEventListener("input", (ev) => { if (ofForm(ev.target)) showAppearance(readSettingsForm()); }); // live preview while dragging
  document.addEventListener("change", async (ev) => {
    if (!ofForm(ev.target)) return;
    if (SECURITY_FIELDS.includes(ev.target.name)) { await saveSecurity(ev.target.name, areaOf(ev.target)); return; }
    const next = readSettingsForm();
    fillSettingsForm(next); // normalizes rejected values
    const where = areaOf(ev.target);
    const languageChanged = next.language !== settings.language;
    await saveSettings(next, where);
    await showBackupReminder();
    // The new language applies to every page opened from now on; this page reloads in it (tab kept in the hash).
    if (languageChanged) {
      // #93: the reload drops a checked replacement (pagehide → clearReplace); the new page says so.
      if (replacePlan) sessionStorage.setItem(REPLACE_DROPPED, "1");
      location.reload();
    }
  });
  // #140: the grip in the popup writes listMaxHeight; take it over here so a
  // later save from this page does not overwrite them, and offer the way back to automatic sizing.
  showPopupSize();
  browser.storage.onChanged.addListener((changes, area) => {
    const v = area === "local" && changes.settings?.newValue;
    if (!v) return;
    settings = { ...settings, listMaxHeight: validateSettings(v).listMaxHeight };
    showPopupSize();
  });
  $("restoreAutoSize").addEventListener("click", async () => {
    await saveSettings({ ...settings, listMaxHeight: "auto" });
    showPopupSize();
    say(t("popupSizeRestored"), "ok", "appearanceStatus");
  });
  $("resetAppearance").addEventListener("click", async () => {
    const next = { ...settings };
    for (const k of APPEARANCE_KEYS) next[k] = DEFAULT_SETTINGS[k];
    fillSettingsForm(next);
    await saveSettings(next);
  });
}

// Export (C4). The file is created in the background after a fresh master-password check;
// the page only receives the finished text, downloads it once and keeps no copy.
function download(fileName, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0); // after the download has started
}

const LEGACY_REASONS = { algorithm: (a) => a.algorithm, digits: (a) => `${a.digits}`, period: (a) => `${a.period} s` };
function updateExportForm() {
  const f = $("exportForm").elements;
  const kind = f.kind.value, encrypted = kind === "encrypted", own = encrypted && !f.useMasterPassword.checked;
  $("exportEncryptedFields").hidden = !encrypted;
  $("exportPlainFields").hidden = encrypted;
  f.exportPassword.disabled = f.confirm.disabled = !own;
  f.exportPassword.required = f.confirm.required = own;
  if (!own) { hidePasswords($("exportEncryptedFields")); clearFieldErrors($("exportEncryptedFields")); }
  for (const i of [f.exportPassword, f.confirm]) i.nextElementSibling.disabled = !own;
  f.confirmed.required = !encrypted;
  let blocked = false;
  $("legacyReport").hidden = kind !== "legacy";
  $("exportUrisNote").hidden = kind !== "uris";
  if (kind === "legacy") {
    const c = legacyCompatibility(state.accounts);
    blocked = !c.compatible;
    $("legacyStatus").textContent = c.compatible ? t("legacyCompatible", [String(state.accounts.length)]) : t("legacyIncompatible");
    $("legacyList").replaceChildren(...c.incompatible.map((r) => {
      const li = document.createElement("li");
      li.textContent = `${r.name}: ${r.reasons.map((k) => LEGACY_REASONS[k](r)).join(", ")}`;
      return li;
    }));
  }
  $("exportButton").disabled = blocked;
}

// Backup reminder (#106): the background records the last verified encrypted export in
// storage.local "backupInfo"; the page only reads it and decides with the shown vault state.
async function showBackupReminder() {
  const { backupInfo } = await browser.storage.local.get("backupInfo");
  const due = backupReminderDue({ enabled: settings.backupReminder, info: backupInfo,
    revision: state.revision, count: state.accounts.length, now: Date.now() });
  $("backupReminder").hidden = !due;
  if (due) {
    const last = validBackupInfo(backupInfo);
    $("backupReminder").textContent = last ? t("backupReminderDue", [when(last.exportedAt)]) : t("backupReminderNever");
  }
}

// Mark of the last encrypted export on this page; recorded only when the user confirms the save.
// The line belongs to exactly one export: a new export attempt (of any kind, even a failed one)
// and a lock drop it, so it can never acknowledge another file or a newer state.
let backupMark;
function dropBackupConfirm() {
  backupMark = undefined;
  $("backupConfirm").hidden = true;
}
async function confirmBackup() {
  const mark = backupMark;
  dropBackupConfirm();
  if (!mark) return;
  await recordBackup(browser.storage.local, mark);
  await showBackupReminder();
  say(t("backupRecorded"), "ok", "exportStatus");
}

async function submitExport({ kind, password, exportPassword, confirm, useMasterPassword, confirmed }, where) {
  dropBackupConfirm();
  const r = await call("exportVault", { kind, password, exportPassword, confirm, useMasterPassword, confirmed });
  download(r.fileName, r.text);
  backupMark = r.backup; // only an encrypted export offers the save confirmation
  $("backupConfirm").hidden = !backupMark;
  $("exportForm").elements.confirmed.checked = false;
  await showBackupReminder();
  say(t(kind === "encrypted" ? "exportDone" : "exportPlainDone", [String(r.count)]), "ok", where);
}

// Restore or replace from an encrypted backup (#25 V2, docs/PLAN-25-REPLACE-V2.md). One check
// sends the file text and both passwords once; the password fields are cleared on the answer.
// The page keeps only the single-use token (this variable, never the DOM or storage) until the
// replacement, a cancel, a lock, the expiry or leaving the page; the backup contents stay in
// the background, sealed.
let replacePlan = null;
const REPLACE_DROPPED = "cta-replace-dropped-by-language"; // a flag only, never a token or a preview
let replaceTimer = 0;
const listItems = (el, names, total) => {
  el.replaceChildren(...names.map((n) => { const li = document.createElement("li"); li.textContent = n; return li; }));
  if (total > names.length) { const li = document.createElement("li"); li.textContent = t("replaceMore", [String(total - names.length)]); el.append(li); }
};

// Forgets the checked replacement in the page; tellService also drops it in the background.
function clearReplace(tellService = false) {
  if (tellService && replacePlan) call("replaceCancel").catch(() => {});
  replacePlan = null;
  clearTimeout(replaceTimer);
  if (importPlan?.token) clearImport(); // the backup selection uses the same token
  if ($("replaceDialog").open) $("replaceDialog").close();
  $("replacePreview").hidden = true;
  for (const id of ["replaceLoseList", "replaceGainList"]) $(id).replaceChildren();
  // UX-1: "checked" no longer holds once the preview is gone (changed input, page left)
  const s = $("restoreStatus");
  if (s.textContent === t("replaceVerified")) { s.textContent = ""; delete s.dataset.kind; }
}

// An error of the check: shown in view, the field at fault focused, all entries and the file kept.
function checkFailed(e) {
  const f = $("restoreExportForm").elements;
  const field = e.reason === "current-password" ? f.masterPassword
    : ["import-decrypt", "password"].includes(e.reason) ? f.password : null;
  const key = { "current-password": "restoreWrongMaster", "import-decrypt": "restoreDecryptFailed",
    "replace-too-large": "replaceTooLarge", malformed: "replaceInvalidFile" }[e.reason ?? e.code];
  say(key ? t(key) : errorText(e), "error", "restoreStatus");
  for (const x of f) x.disabled = false; // a disabled field cannot take the focus
  if (field) field.setAttribute("aria-invalid", "true"); // the entry stays for correcting (#175)
  (field ?? f.file).focus({ preventScroll: true });
  // finding 1: never at or below the edge of the visible area
  const r = $("restoreStatus").getBoundingClientRect();
  if (r.top < 40 || r.bottom > innerHeight - 40) $("restoreStatus").scrollIntoView({ block: "center" });
}

async function checkReplace(ev) {
  ev.preventDefault();
  const form = $("restoreExportForm"), f = form.elements, file = f.file.files[0];
  clearReplace(); // the new check itself drops an older pending replacement in the background
  if (!file || refusedInput(form, "restoreStatus")) return;
  const fields = [...f];
  hidePasswords(form);
  fields.forEach((x) => { x.disabled = true; x.removeAttribute("aria-invalid"); });
  say(t("replaceChecking"), "progress", "restoreStatus");
  try {
    let text;
    try { text = await file.text(); } catch { say(t("importReread"), "error", "restoreStatus"); return; }
    const p = await call("replacePreview", { text, password: f.password.value, masterPassword: f.masterPassword.value });
    f.password.value = ""; f.masterPassword.value = ""; // validated: never kept in the page
    showReplacePreview(p);
  } catch (e) {
    if (e.code === "locked") { await showLocked(); say(t("lockedDuringAction"), "error"); return; }
    checkFailed(e);
  } finally {
    fields.forEach((x) => { x.disabled = false; });
  }
}

// BR1 + BR3: after the check, the default is the selection ("add selected"); replacing the whole
// vault is prepared here too but shown only through the secondary link, and never for an empty
// vault (adding everything is the restore there).
function showReplacePreview(p) {
  const populated = p.currentCount > 0;
  replacePlan = { token: p.token, expiresAt: p.expiresAt, currentCount: p.currentCount, backupCount: p.backupCount };
  $("replaceSummary").textContent = t("replaceCounts", [String(p.currentCount), String(p.backupCount), String(p.inBoth)]);
  $("replaceLoseIntro").textContent = p.onlyCurrent.count ? t("replaceLoseIntro", [String(p.onlyCurrent.count)]) : t("replaceLoseNone");
  listItems($("replaceLoseList"), p.onlyCurrent.names, p.onlyCurrent.count);
  $("replaceGainIntro").hidden = $("replaceGainList").hidden = !p.onlyBackup.count;
  if (p.onlyBackup.count) {
    $("replaceGainIntro").textContent = t("replaceGainIntro", [String(p.onlyBackup.count)]);
    listItems($("replaceGainList"), p.onlyBackup.names, p.onlyBackup.count);
  }
  $("replaceKeepNote").textContent = t("replaceKeepsCopy");
  $("replaceOverwritesCopy").hidden = !p.keptCopy.exists; // exactly one kept copy (review B)
  if (p.keptCopy.exists) $("replaceOverwritesCopy").textContent = t("replaceOverwritesCopy", [when(p.keptCopy.replacedAt)]);
  $("replaceButton").textContent = t("replaceNow");
  showPlan(p, { token: p.token });
  $("replaceSwitchBox").hidden = !populated;
  say(t("replaceVerified"), "ok", "restoreStatus"); // UX-1: the only message; it sits right above the selection
  replaceTimer = setTimeout(replaceExpired, Math.max(0, p.expiresAt - Date.now()));
  $("importApply").focus({ preventScroll: true });
  $("restoreStatus").scrollIntoView({ block: "start" });
}

// BR3: the secondary path. The selection goes away; the replacement preview shows what is lost first.
function switchToReplace() {
  if (!replacePlan) return;
  if (Date.now() >= replacePlan.expiresAt) { replaceExpired(); return; }
  clearImport(); // the token stays in replacePlan
  $("replacePreview").hidden = false;
  $("replacePreviewTitle").focus({ preventScroll: true });
  $("restoreStatus").scrollIntoView({ block: "start" }); // message and preview heading both in view
}

const resetBackupFile = () => { hidePasswords($("restoreExportForm")); clearFieldErrors($("restoreExportForm")); $("importFile").value = ""; $("restoreExportForm").hidden = true; };

// BR1: appends the ticked accounts of the checked backup (D-I1); the token is single use.
async function addFromBackup(token, selected, names, skipped) {
  if (!replacePlan) return;
  if (Date.now() >= replacePlan.expiresAt) { replaceExpired(); return; }
  clearReplace(); // the token is gone from the page now
  say(t("importing"), "progress", "importStatus");
  let r;
  try { r = await call("replaceAdd", { token, selected, names }); }
  catch (e) {
    if (e.code === "locked") { await showLocked(); say(t("lockedDuringAction"), "error"); return; }
    say(e.reason === "replace-expired" ? t("replaceExpired") : errorText(e), "error", "importStatus");
    if (e.code === "unknown") await refresh(false).catch(() => {}); // show what storage holds
    reveal($("importTitle"), $("importStatus"));
    return;
  }
  resetBackupFile();
  await importDone(r, skipped, true);
}

function replaceExpired() {
  if (!replacePlan) return;
  clearReplace(true);
  say(t("replaceExpired"), "error", "restoreStatus");
  reveal($("importTitle"), $("restoreStatus"));
}

const when = (ms) => new Date(ms).toLocaleString(uiLanguage());

// "Replace vault now": the one confirmation (only reachable for a populated vault).
function askReplace() {
  if (!replacePlan) return;
  if (Date.now() >= replacePlan.expiresAt) { replaceExpired(); return; }
  $("replaceDialogText").textContent = t("replaceDialogText", [String(replacePlan.currentCount), String(replacePlan.backupCount)]);
  $("replaceDialog").showModal(); // focus starts on Cancel (autofocus)
}

async function applyReplace() {
  if (!replacePlan) return;
  if (Date.now() >= replacePlan.expiresAt) { replaceExpired(); return; }
  const { token } = replacePlan;
  clearReplace(); // the token is single use: gone from the page now
  say(t("replacing"), "progress", "restoreStatus");
  let r;
  try { r = await call("replaceApply", { token }); }
  catch (e) {
    if (e.code === "locked") { await showLocked(); say(t("lockedDuringAction"), "error"); return; }
    const key = { "replace-expired": "replaceExpired", "replace-failed": "replaceFailed", conflict: "replaceConflict" }[e.reason ?? e.code];
    say(key ? t(key) : errorText(e), "error", "restoreStatus");
    if (e.code === "unknown") await refresh(false).catch(() => {}); // show what storage holds
    reveal($("importTitle"), $("restoreStatus"));
    return;
  }
  const done = t("replaceDone", [String(r.replaced), String(r.previous)]);
  resetBackupFile();
  if (r.locked) { await showLocked(); say(`${done} ${t("errLocked")}`); return; }
  await refresh(false);
  say(done, "ok", "restoreStatus");
  reveal($("importTitle"), $("restoreStatus"));
}

let previousInfo = null; // what the box shows: time and count of the kept copy
const PREVIOUS_AGE_NOTE_MS = 30 * 24 * 60 * 60 * 1000; // UX-3: reminder from 30 days on
async function showPrevious() {
  let p = { exists: false };
  try { p = await call("previousStatus"); } catch { /* locked: the box stays hidden */ }
  previousInfo = p.exists ? p : null;
  if (!p.exists && $("previousDialog").open) $("previousDialog").close();
  $("previousBox").hidden = !p.exists;
  $("changePrevious").hidden = !p.exists; // a password change would drop it: say so first
  $("changeForm").elements.discardPrevious.required = p.exists;
  if (p.exists) {
    $("previousText").textContent = t("previousText", [when(p.replacedAt), p.count === null ? "?" : String(p.count)]);
    $("previousAge").hidden = !(Date.now() - p.replacedAt >= PREVIOUS_AGE_NOTE_MS);
    $("changePreviousText").textContent = t("changePreviousText", [when(p.replacedAt)]);
  }
}

// Restore or discard the kept copy (#25 V2 §7): the master password is typed once in the box;
// the button opens one dialog (focus on Cancel); only its confirm button sends the request,
// with confirmed: true. The service still verifies the password and the confirmation.
let previousAction = null;
function askPrevious(ev) {
  ev.preventDefault();
  if (previousAction || !previousInfo) return; // a request is running, or nothing is kept
  if (refusedInput($("previousForm"), "previousStatus")) return;
  const action = ev.submitter?.value === "discard" ? "discard" : "restore";
  hidePasswords($("previousForm"));
  const vars = [when(previousInfo.replacedAt), previousInfo.count === null ? "?" : String(previousInfo.count)];
  $("previousDialogTitle").textContent = t(action === "discard" ? "previousDiscardTitle" : "previousRestoreTitle");
  $("previousDialogText").textContent = action === "discard" ? t("previousDiscardText", vars)
    : t("previousRestoreText", [String(state.accounts.length), ...vars]);
  $("previousDialogConfirm").textContent = t(action === "discard" ? "previousDiscardConfirm" : "previousRestoreConfirm");
  $("previousDialogConfirm").className = action === "discard" ? "danger" : "primary";
  $("previousDialog").dataset.action = action;
  $("previousDialog").showModal(); // focus starts on Cancel (autofocus)
}

async function runPrevious(action) {
  const f = $("previousForm").elements, fields = [...f];
  previousAction = action;
  fields.forEach((x) => { x.disabled = true; x.removeAttribute("aria-invalid"); });
  say(t("replacing"), "progress", "previousStatus");
  try {
    const args = { masterPassword: f.masterPassword.value, confirmed: true };
    if (action === "discard") {
      await call("discardPrevious", args);
      f.masterPassword.value = "";
      await showPrevious(); // the box closes: the message falls back to the section's status
      say(t("previousDiscarded"), "ok", "previousStatus");
      reveal($("importTitle"), $("restoreStatus"));
      return;
    }
    const r = await call("restorePrevious", args);
    f.masterPassword.value = "";
    if (r.locked) { await showLocked(); say(`${t("previousRestored", [String(r.replaced)])} ${t("errLocked")}`); return; }
    await refresh(false);
    say(t("previousRestored", [String(r.replaced)]), "ok", "previousStatus");
    fields.forEach((x) => { x.disabled = false; });
    reveal($("previousRestoreButton"), $("previousStatus")); // back to the opening button; the message in view
  } catch (e) {
    if (e.code === "locked") { await showLocked(); say(t("lockedDuringAction"), "error"); return; }
    fields.forEach((x) => { x.disabled = false; });
    const key = { "current-password": "restoreWrongMaster", "replace-failed": "replaceFailed", conflict: "replaceConflict",
      "no-previous": "previousGone" }[e.reason ?? e.code];
    say(key ? t(key) : errorText(e), "error", "previousStatus");
    if (e.reason === "current-password") f.masterPassword.setAttribute("aria-invalid", "true"); // the entry stays for correcting (#175)
    f.masterPassword.focus({ preventScroll: true });
    $("previousStatus").scrollIntoView({ block: "center" });
    if (e.code === "unknown") await refresh(false).catch(() => {}); // show what storage holds
  } finally {
    fields.forEach((x) => { x.disabled = false; });
    previousAction = null;
  }
}

// #84: true while the page holds anything a new scan could discard or disturb: typed or chosen input
// outside the saved settings, an account being edited, an import or replacement preview, an open
// dialog, a QR scan, a running operation. When in doubt the scan opens a new tab.
function holdsUserState(ignoredForm) {
  if (editingId || sync.open() || importPlan || replacePlan || previousAction || importReading || scanBusy()) return true;
  if (document.querySelector('dialog[open], .status[data-kind="progress"]:not(#message):not(#qrStatus)')) return true;
  if (document.activeElement?.matches('#settingsForm input[type="number"], input[form="settingsForm"][type="number"]')) return true; // maybe not saved yet
  const settingsForm = $("settingsForm");
  return [...document.querySelectorAll("input, textarea, select")].some((el) => {
    if (el.form === settingsForm || (ignoredForm && el.form === ignoredForm) || el.id === "bioEnabled" || el.id === "importSelectAll") return false; // saved settings; set by the page
    if (el.type === "file") return el.files.length > 0;
    if (el.type === "checkbox" || el.type === "radio") return el.checked !== el.defaultChecked;
    if (el.localName === "select") return el.selectedIndex !== Math.max(0, [...el.options].findIndex((o) => o.defaultSelected));
    return el.value !== el.defaultValue;
  });
}

async function init() {
  const scanRequest = location.hash; // read before initTabs() normalizes the hash to a tab name
  await loadLanguage();
  fillLanguageChoices();
  localize();
  // Android: touch layout (options.css, scoped to data-platform) and QR import (1.1-B3).
  // Desktop keeps its layout; desktop QR import is planned for 1.4.
  const android = (await browser.runtime.getPlatformInfo().catch(() => ({}))).os === "android";
  document.documentElement.dataset.platform = android ? "android" : "desktop";
  initTabs();
  await initSettings();
  // Unified QR scanning on every platform (1.1); the manual form is grouped on Android only.
  setupQrImport({ t, say, errorText, mutate, clearFieldErrors, call, android, selectTab, importScanned: previewScanned, getSettings: () => settings,
    saveSettings: (next, where) => { fillSettingsForm(next); return saveSettings(next, where); },
    screenApi: typeof browser.tabs?.captureVisibleTab === "function" });
  $("tab-scanner").addEventListener("click", () => showCapabilities()); // re-evaluated whenever shown
  document.addEventListener("reset", (ev) => clearFieldErrors(ev.target));
  $("accountForm").addEventListener("submit", submitAccount);
  $("accountForm").addEventListener("input", () => clearFieldErrors($("accountForm")));
  // Shared secret policy: a valid but short secret is accepted with a visible warning.
  $("accountForm").elements.secret.addEventListener("input", (ev) => {
    $("secretWeak").hidden = !secretWarnings(ev.target.value).includes("short-secret");
  });
  $("cancelEdit").addEventListener("click", resetForm);
  $("importFile").addEventListener("change", previewFile);
  $("importApply").addEventListener("click", applyImport);
  $("importSelectAll").addEventListener("change", (ev) => {
    for (const b of picked()) b.checked = ev.target.checked;
    updateSelection();
  });
  $("preview").tBodies[0].addEventListener("change", (ev) => { if (ev.target.type === "checkbox") updateSelection(); });
  $("replaceSwitch").addEventListener("click", switchToReplace);
  $("importCancel").addEventListener("click", async () => {
    const backup = !!importPlan?.token;
    clearImport();
    if (backup) { clearReplace(true); resetBackupFile(); say("", "ok", "restoreStatus"); }
    else await call("importCancel").catch(() => {});
    say(t("importCancelled"), "ok", "importStatus");
  });
  $("lockBtn").addEventListener("click", async () => { await call("lock"); await showLocked("unlock"); });
  // The checkbox only opens the confirmation; the state changes after the master password.
  $("bioEnabled").addEventListener("change", (ev) => {
    const on = ev.target.checked;
    ev.target.checked = !on;
    $("bioForm").dataset.intent = on ? "on" : "off";
    // UX-S3-01: explain Firefox's site-access prompt before it appears; remember whether the
    // permission existed, so a failed attempt removes only what it added itself.
    $("bioPermNote").hidden = true;
    bioHadPermission = true;
    if (on) browser.permissions.contains(RP_ORIGINS).catch(() => false).then((had) => { bioHadPermission = had; $("bioPermNote").hidden = had; });
    $("bioForm").hidden = false;
    say("", "ok", "bioStatus");
    $("bioForm").elements.masterPassword.focus();
  });
  $("bioCancel").addEventListener("click", () => { $("bioForm").hidden = true; $("bioForm").reset(); });
  passwordForm("bioForm", async ({ masterPassword }, where) => {
    if ($("bioForm").dataset.intent === "on") {
      // permissions.request() must be the first await of the user's submit (enrolBiometric calls it first).
      const r = await enrolBiometric({
        hadPermission: bioHadPermission,
        request: () => browser.permissions.request(RP_ORIGINS).catch(() => false),
        check: () => call("bioCheck", { masterPassword }), // a wrong password stops here, before any passkey exists
        create: createPasskey,
        enrol: (ceremony) => call("bioEnrol", { masterPassword, ...ceremony }),
        remove: () => browser.permissions.remove(RP_ORIGINS).catch(() => {}),
      });
      if (r.result === "denied") { say(t("bioPermissionDenied"), "error", where); return; }
      if (r.result === "ceremony") {
        const e = r.error;
        say(e?.reason === "no-prf" ? t("bioNoPrf") : e?.name === "NotAllowedError" ? t("bioCancelled") : t("bioUnavailable"), "error", where);
        return;
      }
      await showBiometric();
      say(t("bioEnabledDone"), "ok", where);
    } else {
      await call("bioDisable", { masterPassword });
      await browser.permissions.remove(RP_ORIGINS).catch(() => {});
      await showBiometric();
      say(t("bioDisabledDone"), "ok", where);
    }
  }, { progress: "bioWorking", errors: { "current-password": "bioWrongPassword" } });
  sync = setupSync({ t, say, run, call, passwordForm, refresh, showLocked, holdsUserState, reveal, when });
  initReveal();
  passwordForm("setupForm", async ({ password, confirm }) => {
    await call("setup", { password, confirm });
    await refresh(false);
    say(t("setupDone"));
  });
  passwordForm("unlockForm", async ({ password }) => {
    const r = await call("unlock", { password });
    if (r.recoverable) { await showLocked("recover"); say(t("recoverableText"), "error"); return; }
    await refresh();
  });
  passwordForm("recoveryForm", async ({ password, confirmed }) => {
    await call("restore", { password, confirmed });
    await refresh(false);
    say(t("restoreDone"));
  });
  passwordForm("changeForm", async ({ current, next, confirm, discardPrevious }) => {
    try { await call("changePassword", { current, next, confirm, discardPrevious: discardPrevious === true }); }
    catch (e) { if (e.code === "locked" || !(await call("status").catch(() => ({}))).unlocked) await showLocked();
      if (e.reason === "current-password") $("unlockForm").elements.password.focus(); // the vault is locked now; the message is right above
      throw e;
    }
    await showLocked("unlock"); // the old session is gone; unlock with the new password
    say(t("passwordChanged"));
  }, { errors: { "previous-exists": "changePreviousNeeded", "current-password": "changeWrongCurrent" } });
  passwordForm("exportForm", submitExport, { progress: "exporting", after: updateExportForm,
    fieldOf: { "current-password": "password", "export-password-same": "exportPassword" } });
  $("previousForm").addEventListener("submit", askPrevious);
  $("previousForm").addEventListener("input", (ev) => { clearFieldErrors($("previousForm")); ev.target.removeAttribute("aria-invalid"); });
  $("previousDialogConfirm").addEventListener("click", () => { $("previousDialog").close("confirm"); });
  $("previousDialogCancel").addEventListener("click", () => { $("previousDialog").close(); });
  $("previousDialog").addEventListener("close", () => {
    const d = $("previousDialog"), action = d.dataset.action;
    if (d.returnValue === "confirm") { d.returnValue = ""; runPrevious(action); return; }
    // Cancel or Escape: back to the button that opened the dialog
    if (!$("previousBox").hidden) $(action === "discard" ? "previousDiscardButton" : "previousRestoreButton").focus();
  });
  $("restoreExportForm").addEventListener("submit", checkReplace);
  // A changed file or password after the check makes the preview stale (another check needed).
  $("restoreExportForm").addEventListener("input", (ev) => {
    clearFieldErrors($("restoreExportForm"));
    ev.target.removeAttribute("aria-invalid");
    if (replacePlan) clearReplace(true);
  });
  $("replaceButton").addEventListener("click", askReplace);
  $("replaceDialogConfirm").addEventListener("click", () => { $("replaceDialog").close("replace"); });
  $("replaceDialogCancel").addEventListener("click", () => { $("replaceDialog").close(); });
  $("replaceDialog").addEventListener("close", () => {
    if ($("replaceDialog").returnValue === "replace") { $("replaceDialog").returnValue = ""; applyReplace(); }
    else if (replacePlan) $("replaceButton").focus(); // Cancel or Escape: back where the user was
  });
  $("replaceCancel").addEventListener("click", () => {
    clearReplace(true);
    say(t("replaceCancelled"), "ok", "restoreStatus");
    reveal($("importTitle"), $("restoreStatus"));
  });
  window.addEventListener("pagehide", () => clearReplace(true)); // best effort; the token dies with the page anyway
  $("exportForm").addEventListener("change", updateExportForm);
  $("backupConfirmButton").addEventListener("click", confirmBackup);
  // Startup, "Try again" and a return to the page share one load: none of them can start a second
  // one while it runs, and the work after the first successful load runs exactly once.
  let loading = null;
  let loaded = false;
  const load = () => loading ??= (async () => {
    try {
      if (!(await firstRefresh()) || loaded) return;
      loaded = true;
      if (sessionStorage.getItem(REPLACE_DROPPED)) {
        sessionStorage.removeItem(REPLACE_DROPPED);
        say(t("replaceDroppedLanguage"), "error", "restoreStatus");
      }
      await scanFromHash(scanRequest);
    } finally { loading = null; }
  })();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (loading || !loaded) load();
    else refresh(false).catch(() => {});
  });
  $("loadRetry").addEventListener("click", load);
  // #84: a scan from the popup may use this tab instead of opening another one.
  const tab = await browser.tabs.getCurrent().catch(() => null);
  let starting = false;
  if (tab) answerScans({ tabId: tab.id, isFree: () => loaded && !loading && !starting && !holdsUserState(), start: async (method) => {
    starting = true;
    selectTab("entries");
    say("");
    await run(async () => { await refresh(false); await scanFromHash(`#scan=${method}`, { reused: true }); });
    starting = false;
  } });
  await load();
  keepSynced();
}

// #86: a first refresh() that fails must not leave an empty page. Only a transport failure (the
// background did not answer) is retried automatically, LOAD_ATTEMPTS times in all; then, or at once
// for any other error, the page says what failed and offers "Try again".
const LOAD_ATTEMPTS = 4;
const LOAD_TEXTS = ["loadRetrying", "loadFailed"];
function clearLoadError() {
  $("loadRetry").hidden = true;
  if (LOAD_TEXTS.some((k) => $("message").textContent === t(k))) say("");
}
async function firstRefresh() {
  $("loadRetry").hidden = true;
  for (let i = 1; ; i++) {
    try { await refresh(); clearLoadError(); return true; }
    catch (e) {
      const transport = e.message === "transport"; // call(): runtime.sendMessage itself failed
      if (transport && i < LOAD_ATTEMPTS) {
        say(t("loadRetrying"), "error");
        await new Promise((r) => setTimeout(r, i * 1000));
        continue;
      }
      say(transport ? t("loadFailed") : errorText(e), "error");
      $("loadRetry").hidden = false;
      return false;
    }
  }
}

init();
