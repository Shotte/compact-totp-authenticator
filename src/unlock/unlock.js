// Biometric unlock tab (1.2, docs/S2-ARCHITECTURE-1.2.md §1.1, D-B4). The only page that runs
// the unlock ceremony: it reads the public enrolment data, asks the passkey for its PRF output
// and hands it to the background, which opens a read-only code-view session. Nothing is retried
// silently; the password path stays one click away.
import { call, t, localize, loadLanguage, applyAppearance } from "../lib/ui.js";
import { loadSettings } from "../lib/settings.js";
import { toB64 } from "../lib/crypto.js";
import { getPrf, RP_ORIGINS, autoStart } from "../lib/biometric.js";

const $ = (id) => document.getElementById(id);
let android = false;

async function closeTab() {
  const tab = await browser.tabs.getCurrent().catch(() => null);
  if (tab?.id !== undefined) await browser.tabs.remove(tab.id).catch(() => window.close());
  else window.close();
}
// Android: the popup is a page, so this tab becomes it; "#password" opens its password form
// without sending the user back here. Desktop: reopen the popup where the browser allows it,
// then close this tab.
async function back(password = false) {
  if (android) { location.replace(browser.runtime.getURL("popup/popup.html") + (password ? "#password" : "")); return; }
  await browser.action.openPopup?.().catch(() => {});
  await closeTab();
}

function fail(text, label = "bioRetry") {
  $("status").textContent = text;
  $("retry").textContent = t(label);
  $("retry").hidden = false;
  $("usePassword").hidden = false;
  $("retry").focus();
}

async function run() {
  $("retry").hidden = $("usePassword").hidden = true; // only the device prompt while it runs (§1a)
  $("status").textContent = t("bioUnlocking");
  let prf;
  try {
    const req = await call("bioRequest");
    if (!req.enrolled || !(await browser.permissions.contains(RP_ORIGINS))) { fail(t("bioUnavailable")); return; }
    prf = await getPrf(req.credentialId, req.prfSalt);
  } catch (e) {
    fail(e?.name === "NotAllowedError" || e?.name === "AbortError" ? t("bioCancelled") : t("bioUnavailable"));
    return;
  }
  const value = toB64(prf);
  prf.fill(0);
  try { await call("bioUnlock", { prf: value }); }
  catch { fail(t("bioUnavailable")); return; }
  $("status").textContent = t("bioDone");
  await back();
}

async function init() {
  android = (await browser.runtime.getPlatformInfo().catch(() => ({}))).os === "android";
  document.documentElement.dataset.platform = android ? "android" : "desktop";
  await loadLanguage();
  localize();
  applyAppearance(await loadSettings(browser.storage.local));
  $("retry").addEventListener("click", run);
  $("usePassword").addEventListener("click", () => back(true));
  const navType = performance.getEntriesByType?.("navigation")[0]?.type;
  if (autoStart({ hash: location.hash, navType, visibility: document.visibilityState })) run();
  else fail("", "bioUnlockButton"); // one tap starts it; nothing runs unasked
}

init();
