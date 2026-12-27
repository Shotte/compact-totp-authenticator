// Vault tab, section "Shared vault" (#24): set up, preview, status, review. All work happens in the
// background; this page never sees the shared file, a key or a stored password.
import { fileUrl, originOf } from "../lib/webdav.js";

const $ = (id) => document.getElementById(id);
const supported = () => !!browser.runtime.getManifest().optional_host_permissions?.includes("https://*/*");
// The host of the configured server plus Firefox's data consent (encrypted vault, server login).
const access = (origin) => ({ origins: [origin], data_collection: ["authenticationInfo"] });

const label = (a) => (a.url ? `${a.name} (${a.url})` : a.name);

export function setupSync({ t, say, run, call, passwordForm, refresh, showLocked, holdsUserState, reveal, when }) {
  let added = null; // the permissions granted for the setup in progress, not those that were there before
  let token = null, host = null, shownReview = "", stale = false, problem = null;
  const where = "syncStatus";

  function showMode() {
    const connect = $("syncForm").elements.mode.value === "connect";
    // Creating sets a new shared password (rules and confirmation, options.js), connecting enters the existing one.
    const { sharedPassword, sharedConfirm } = $("syncForm").elements;
    for (const f of [sharedPassword, sharedConfirm]) f.autocomplete = connect ? "off" : "new-password";
    $("syncConfirmLabel").hidden = connect;
    sharedConfirm.required = !connect;
    $("syncModeNote").textContent = t(connect ? "syncConnectNote" : "syncCreateNote");
    $("syncSubmit").textContent = t(connect ? "syncCheckButton" : "syncCreateButton");
  }
  async function release() {
    const mine = added;
    added = null;
    if (mine) await call("syncRelease", mine).catch(() => {});
  }
  function clear(tell = false) {
    release();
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
    $("syncOn").hidden = $("changeShared").hidden = !s.connected;
    if (!s.connected) return;
    $("syncServer").textContent = t("syncServer", [s.host, s.user]);
    $("syncLast").textContent = s.at ? t("syncLast", [when(s.at)]) : t("syncNever");
    const failed = s.error ? t(`syncErr_${s.error.replace(/^sync-/, "").replace(/-/g, "_")}`) : "";
    $("syncError").textContent = failed;
    $("syncError").hidden = !failed;
    problem = s.error;
    $("syncConfirm").hidden = !s.error?.startsWith("sync-confirm-");
    $("syncAdoptForm").hidden = s.error !== "sync-password-changed";
    $("syncRekey").hidden = !$("syncAdoptForm").hidden;
    $("syncUnconfirmed").hidden = !s.unconfirmed || !$("syncAdoptForm").hidden;
    $("syncReview").hidden = !s.review.length;
    const key = JSON.stringify(s.review);
    if (key === shownReview) return; // a regular sync must not take the focus out of the list
    shownReview = key;
    $("syncReviewList").replaceChildren(...s.review.map(conflict));
  }

  // One conflict: both versions side by side, then each choice with what it does to them.
  function conflict(r) {
    const li = document.createElement("li"), cur = r.current && label(r.current), name = r.current?.name ?? r.name;
    const add = (parent, tag, text = "") => { const el = document.createElement(tag); el.textContent = text; parent.append(el); return el; };
    add(li, "h4", t("syncEntry", [name]));
    const table = add(li, "table"), head = add(add(table, "thead"), "tr"), body = add(table, "tbody");
    add(head, "td");
    for (const key of ["syncShared", r.local ? "syncPendingLocal" : "syncPending"]) add(head, "th", t(key)).scope = "col";
    r.fields.forEach((f, i) => {
      const tr = add(body, "tr");
      add(tr, "th", t({ name: "fieldName", url: "syncAddressField", algorithm: "fieldAlgorithm", digits: "fieldDigits", period: "fieldPeriod" }[f.field])).scope = "row";
      if (r.inShared) add(tr, "td", f.shared || "–");
      else if (!i) add(tr, "td", t("syncDeletedState")).rowSpan = r.fields.length;
      add(tr, "td", f.kept || "–");
    });
    if (r.otherKey) { // the keys themselves are never shown
      const tr = add(body, "tr");
      add(tr, "th", t("fieldSecret")).scope = "row";
      add(tr, "td", t("syncKeyDiffers")).colSpan = 2;
    }
    if (r.current?.waiting) add(li, "p", t("syncWaitingHere", [cur]));
    else if (!r.current && r.inShared) add(li, "p", t("syncWaitingDeleted"));
    const choices = { deleted: [["syncRestoreDeleted", "syncRestoreEffect"], ["syncKeepDeleted", "syncKeepDeletedEffect"]],
      changed: [[r.local ? "syncUseLocal" : "syncUseOther", "syncUseEffect"]], secret: [["syncAddVersion", "syncAddEffect"]] }[r.kind];
    if (r.current) choices.push(r.current.waiting ? ["syncKeepCurrent", "syncKeepCurrentEffect"] : ["syncKeepShared", "syncKeepSharedEffect"]);
    choices.forEach(([key, effect], i) => {
      const box = add(li, "div"), b = add(box, "button", t(key)), note = add(box, "span", t(effect));
      note.id = `effect-${r.rid}-${i}`;
      b.type = "button";
      b.setAttribute("aria-label", `${t(key)}: ${name}`);
      b.setAttribute("aria-describedby", note.id);
      b.addEventListener("click", () => run(async () => {
        await call("syncDecide", { rid: r.rid, restore: !i });
        await refresh(false);
        say(!i ? t("syncRestored", [r.name]) : cur ? t("syncKept", [cur]) : t("syncStaysDeleted", [r.name]), "ok", where);
        (document.querySelector("#syncReviewList button") ?? $("syncNow")).focus();
      }, where));
    });
    return li;
  }

  // From the popup notice: the new password if it is asked for, else the list of open conflicts, or the section.
  async function showReview() {
    await show();
    if (!$("syncOn").hidden && !$("syncAdoptForm").hidden) { reveal($("syncAdoptForm").elements.password, $("syncError")); return; }
    reveal($($("syncOn").hidden || $("syncReview").hidden ? "syncTitle" : "syncReviewTitle"));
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

  passwordForm("syncForm", async ({ mode, address, user, appPassword, sharedPassword, sharedConfirm, masterPassword }) => {
    const origin = originOf(fileUrl(address, user.trim())); // a wrong address stops here, before any prompt
    const { origins, data_collection } = access(origin);
    const before = Promise.all([{ origins }, { data_collection }].map((p) => browser.permissions.contains(p).catch(() => true)));
    // permissions.request() must be the first await of the user's click.
    if (!(await browser.permissions.request(access(origin)).catch(() => false))) { say(t("syncPermissionDenied"), "error", where); return; }
    const [hadOrigin, hadConsent] = await before;
    if (!hadOrigin || !hadConsent) added = { origins: hadOrigin ? [] : origins, data_collection: hadConsent ? [] : data_collection };
    try {
      if (mode === "connect") { showPreview(await call("syncPreview", { address, user, appPassword, sharedPassword, masterPassword })); return; }
      await call("syncCreate", { address, user, appPassword, sharedPassword, sharedConfirm, masterPassword });
    } catch (e) { await release(); throw e; }
    added = null; // connected: they stay until "Disconnect"
    clear();
    await refresh(false);
    say(t("syncCreated"), "ok", where);
    $("syncNow").focus();
  }, { progress: "syncWorking", fieldOf: { "current-password": "masterPassword", "sync-password": "sharedPassword", "sync-address": "address",
    "sync-user": "user", "sync-login": "appPassword" } });
  $("syncForm").addEventListener("change", (ev) => { if (ev.target.name === "mode") showMode(); });

  $("syncConnect").addEventListener("click", () => run(async () => {
    say(t("syncWorking"), "progress", where);
    try { await call("syncConnect", { token }); added = null; } finally { await release(); clear(); await show(); }
    await refresh(false);
    say(t("syncConnected"), "ok", where);
    $("syncNow").focus();
  }, where));
  $("syncCancel").addEventListener("click", async () => { await release(); clear(true); await show(); say("", "ok", where); $("syncForm").elements.address.focus(); });

  passwordForm("syncAdoptForm", async ({ password }) => {
    await call("syncAdopt", { password });
    await call("syncNow").catch(() => {}); // what is left to solve is shown above the button
    await refresh(false);
    say(t("syncAdopted"), "ok", where);
    $("syncNow").focus();
  }, { progress: "syncWorking", fieldOf: { "sync-password": "password" } });

  passwordForm("syncRekeyForm", async ({ next, confirm, masterPassword }) => {
    try { await call("syncRekey", { next, confirm, masterPassword }); } catch (e) { await show(); throw e; }
    $("syncRekey").open = false;
    await refresh(false);
    say(t("syncRekeyed"), "ok", where);
    $("syncNow").focus();
  }, { progress: "syncWorking", fieldOf: { "current-password": "masterPassword" } });

  const syncNow = (confirmed) => run(async () => {
    // Withdrawn in the browser: ask again. permissions.request() must be the first await of the user's click.
    if (problem === "sync-permission" && !(await browser.permissions.request(access(originOf(`https://${host}`))).catch(() => false))) { say(t("syncPermissionDenied"), "error", where); return; }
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

  // A sync in the background: show the result, and the new entries unless the user is busy here. Typing a new
  // entry is no obstacle: renewing the list leaves the form alone. Editing one is (its revision must not move).
  browser.storage.onChanged.addListener((changes, area) => {
    const c = area === "local" && changes.sync_status;
    if (!c || document.body.dataset.state !== "unlocked") return;
    stale ||= c.newValue?.changed !== c.oldValue?.changed;
    if (stale && !holdsUserState($("accountForm"))) { stale = false; refresh(false).catch(() => {}); }
    else show().catch(() => {});
  });
  window.addEventListener("pagehide", () => clear(true));
  showMode();
  // The popup asks an open settings page first; a page in use says no and the popup opens another one.
  window.addEventListener("cta-conflicts", (ev) => {
    if (!document.body.dataset.state || holdsUserState()) return;
    ev.preventDefault();
    location.hash = "conflicts";
  });
  return { show, showReview, clear, open: () => !!token };
}
