// Vault tab, section "Shared vault" (#24): set up, preview, status, review. All work happens in the
// background; this page never sees the shared file, a key or a stored password.
import { fileUrl, originOf } from "../lib/webdav.js";

const $ = (id) => document.getElementById(id);
const supported = () => !!browser.runtime.getManifest().optional_host_permissions?.includes("https://*/*");
// The host of the configured server plus Firefox's data consent (encrypted vault, server login).
const access = (origin) => ({ origins: [origin], data_collection: ["authenticationInfo"] });

export function setupSync({ t, say, run, call, passwordForm, refresh, showLocked, holdsUserState, reveal, when }) {
  let token = null, host = null;
  const where = "syncStatus";

  function showMode() {
    const connect = $("syncForm").elements.mode.value === "connect";
    $("syncSharedLabel").hidden = !connect;
    $("syncForm").elements.sharedPassword.required = connect;
    $("syncModeNote").textContent = t(connect ? "syncConnectNote" : "syncCreateNote");
    $("syncSubmit").textContent = t(connect ? "syncCheckButton" : "syncCreateButton");
  }
  function clear(tell = false) {
    if (token && tell) call("syncCancel").catch(() => {});
    token = null;
    $("syncPreview").hidden = true;
    $("syncForm").reset();
    showMode();
  }

  async function show() {
    $("syncSection").hidden = !supported();
    if (!supported()) return;
    let s = { connected: false };
    try { s = await call("syncInfo"); } catch { /* locked: the section is hidden */ }
    host = s.connected ? s.host : null;
    $("syncSetup").hidden = s.connected || !!token;
    $("syncOn").hidden = !s.connected;
    if (!s.connected) return;
    $("syncServer").textContent = t("syncServer", [s.host, s.user]);
    $("syncLast").textContent = s.at ? t("syncLast", [when(s.at)]) : t("syncNever");
    const failed = s.error ? t(`syncErr_${s.error.replace(/^sync-/, "").replace(/-/g, "_")}`) : "";
    $("syncError").textContent = failed;
    $("syncError").hidden = !failed;
    $("syncConfirm").hidden = !s.error?.startsWith("sync-confirm-");
    $("syncReview").hidden = !s.review.length;
    $("syncReviewList").replaceChildren(...s.review.map((r) => {
      const li = document.createElement("li"), text = document.createElement("span");
      const entry = r.url ? `${r.name} (${r.url})` : r.name;
      text.textContent = `${entry} – ${r.deleted ? t("syncReviewDeleted") : t(r.otherSecret ? "syncReviewSecret" : "syncReviewChanged", [r.current])}`;
      li.append(text, ...[["syncRestore", true], ["syncDismiss", false]].map(([key, restore]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = t(key);
        b.setAttribute("aria-label", `${t(key)}: ${r.name}`);
        b.addEventListener("click", () => run(async () => {
          await call("syncDecide", { rid: r.rid, restore });
          await refresh(false);
          say(t(restore ? "syncRestored" : "syncDismissed", [r.name]), "ok", where);
          $("syncNow").focus();
        }, where));
        return b;
      }));
      return li;
    }));
  }

  function showPreview(p) {
    token = p.token;
    $("syncSetup").hidden = true;
    $("syncPreview").hidden = false;
    $("syncPreviewList").replaceChildren(...[["syncPreviewIncoming", p.incoming], ["syncPreviewAdded", p.added], ["syncPreviewBoth", p.both], ["syncPreviewReview", p.review]]
      .filter(([, l]) => l.count).map(([key, l]) => {
        const li = document.createElement("li");
        li.textContent = `${t(key, [String(l.count)])} ${l.names.join(", ")}${l.count > l.names.length ? " …" : ""}`;
        return li;
      }));
    say("", "ok", where);
    reveal($("syncPreviewTitle"));
  }

  passwordForm("syncForm", async ({ mode, address, user, appPassword, sharedPassword, masterPassword }) => {
    const origin = originOf(fileUrl(address, user.trim())); // a wrong address stops here, before any prompt
    // permissions.request() must be the first await of the user's click.
    if (!(await browser.permissions.request(access(origin)).catch(() => false))) { say(t("syncPermissionDenied"), "error", where); return; }
    if (mode === "connect") { showPreview(await call("syncPreview", { address, user, appPassword, sharedPassword, masterPassword })); return; }
    await call("syncCreate", { address, user, appPassword, masterPassword });
    clear();
    await refresh(false);
    say(t("syncCreated"), "ok", where);
    $("syncNow").focus();
  }, { progress: "syncWorking", fieldOf: { "current-password": "masterPassword", "sync-password": "sharedPassword", "sync-address": "address",
    "sync-user": "user", "sync-login": "appPassword" } });
  $("syncForm").addEventListener("change", (ev) => { if (ev.target.name === "mode") showMode(); });

  $("syncConnect").addEventListener("click", () => run(async () => {
    say(t("syncWorking"), "progress", where);
    try { await call("syncConnect", { token }); } finally { clear(); await show(); }
    await refresh(false);
    say(t("syncConnected"), "ok", where);
    $("syncNow").focus();
  }, where));
  $("syncCancel").addEventListener("click", async () => { clear(true); await show(); say("", "ok", where); $("syncForm").elements.address.focus(); });

  const syncNow = (confirmed) => run(async () => {
    say(t("syncWorking"), "progress", where);
    try { await call("syncNow", { confirmed }); } catch (e) { await show(); if (e.code !== "invalid") throw e; say("", "ok", where); $("syncError").scrollIntoView({ block: "nearest" }); return; }
    await refresh(false);
    say(t("syncDone"), "ok", where);
  }, where);
  $("syncNow").addEventListener("click", () => syncNow(false));
  $("syncConfirm").addEventListener("click", () => syncNow(true));

  $("syncStop").addEventListener("click", () => $("syncDialog").showModal());
  $("syncDialogCancel").addEventListener("click", () => $("syncDialog").close());
  $("syncDialogConfirm").addEventListener("click", () => $("syncDialog").close("stop"));
  $("syncDialog").addEventListener("close", () => {
    if ($("syncDialog").returnValue !== "stop") { $("syncStop").focus(); return; }
    $("syncDialog").returnValue = "";
    run(async () => {
      const origin = originOf(`https://${host}`);
      const r = await call("syncStop");
      await browser.permissions.remove(access(origin)).catch(() => {});
      if (r.locked) { await showLocked(); return; }
      await refresh(false);
      say(t("syncStopped"), "ok", where);
      $("syncForm").elements.address.focus();
    }, where);
  });

  // A sync in the background: show the result, and the new entries unless the user is busy here.
  browser.storage.onChanged.addListener((changes, area) => {
    const c = area === "local" && changes.sync_status;
    if (!c || document.body.dataset.state !== "unlocked") return;
    if (c.newValue?.changed !== c.oldValue?.changed && !holdsUserState()) refresh(false).catch(() => {});
    else show().catch(() => {});
  });
  window.addEventListener("pagehide", () => clear(true));
  showMode();
  return { show, clear, open: () => !!token };
}
