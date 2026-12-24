// #175 in a real browser: messages at the field, focus, kept entries, Show/Hide buttons. Shared by the
// Firefox, Chromium and Android runs; synthetic data only. The buttons are clicked by script, so a form that
// the browser blocks on its own (no novalidate) fails here: no message of CTA appears.
// ev: (source of an async function) -> JSON value. press (optional): real key, "Tab" | "Enter" | "Space".
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NEW = "synthetic-new-175", SHORT = "eleven chrs";

async function attempt(ev, formId, values) {
  await ev(`async () => { const f = document.getElementById(${JSON.stringify(formId)});
    const tab = f.closest("[role=tabpanel]")?.getAttribute("aria-labelledby"); if (tab) document.getElementById(tab).click();
    for (const [k, v] of Object.entries(${JSON.stringify(values)})) { const el = f.elements[k]; if (typeof v === "boolean") el.checked = v; else el.value = v; }
    f.querySelector("[name]").dispatchEvent(new Event("change", { bubbles: true }));
    f.querySelector("button[type=submit]").click(); return true; }`);
  for (let i = 0; i < 100; i++) { // PBKDF2 can take seconds in the emulator
    if (!(await ev(`async () => [...document.querySelectorAll(".status")].some((e) => e.dataset.kind === "progress" && e.textContent)`))) break;
    await sleep(200);
  }
  return ev(`async () => { const f = document.getElementById(${JSON.stringify(formId)}), a = document.activeElement;
    const own = [...f.elements].filter((e) => e.name && e.getAttribute("aria-invalid") === "true");
    const text = (e) => (e.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)).find((p) => p?.className === "field-error");
    return { errors: Object.fromEntries(own.map((e) => [e.name, text(e)?.textContent ?? null])), focus: f.contains(a) ? a.name : null,
      visible: own.every((e) => { const r = text(e)?.getBoundingClientRect(); return !!r && r.height > 0; }) && (!own[0] || (() => { const r = text(own[0]).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()),
      kept: [...f.elements].filter((e) => e.name && ["password", "text"].includes(e.type) && !e.disabled && e.value).map((e) => e.name),
      status: [...document.querySelectorAll(".status")].map((e) => e.textContent).join("") }; }`);
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// forms: the forms to check on the open page ("setupForm" on a fresh profile; "changeForm", "exportForm" unlocked).
export async function passwordFormChecks({ ev, record, forms, password, wrong = "synthetic-wrong-175", press }) {
  const text = await ev(`async () => { const g = (k, a) => browser.i18n.getMessage(k, a), bad = (k) => g("errInvalid", [g(k)]);
    return { empty: g("fieldRequired"), tick: g("fieldTick"), short: bad("reason_password_short"), mismatch: bad("reason_password_mismatch"), same: bad("reason_export_password_same"),
      wrong: bad("reason_current_password"), show: g("showPassword"), hide: g("hidePassword") }; }`);
  for (const form of forms) {
    const [next, master] = { setupForm: ["password", null], changeForm: ["next", "current"], exportForm: ["exportPassword", "password"] }[form];
    const all = form === "changeForm" ? [master, next, "confirm"] : [next, "confirm", ...(master ? [master] : [])]; // page order
    const values = (a, b, m) => ({ ...(form === "exportForm" ? { kind: "encrypted" } : {}), [next]: a, confirm: b, ...(master ? { [master]: m } : {}) });
    const cases = [
      ["empty", values("", "", ""), Object.fromEntries(all.map((n) => [n, text.empty])), all[0], []],
      ["too short", values(SHORT, SHORT, password), { [next]: text.short }, next, all],
      ["different confirmation", values(NEW, NEW + "x", password), { confirm: text.mismatch }, "confirm", all],
    ];
    if (form === "exportForm") cases.push(
      ["same as the master password", values(password, password, password), { exportPassword: text.same }, "exportPassword", []],
      ["wrong master password", values(NEW, NEW, wrong), { password: text.wrong }, "password", []],
      ["unencrypted without the tick", { kind: "plain", password, confirmed: false }, { confirmed: text.tick }, "confirmed", ["password"]]);
    const seen = [];
    for (const [name, v, errors, focus, kept] of cases) {
      const r = await attempt(ev, form, v);
      const ok = eq(r.errors, errors) && r.focus === focus && eq(r.kept, kept) && r.visible && r.status === "";
      seen.push({ case: name, ok, ...r });
    }
    // Typing takes the message away.
    const gone = await ev(`async () => { const f = document.getElementById(${JSON.stringify(form)}); f.elements[${JSON.stringify(all[0])}].dispatchEvent(new Event("input", { bubbles: true }));
      const left = f.querySelectorAll(".field-error, [aria-invalid]").length; f.reset(); f.querySelector("[name]").dispatchEvent(new Event("change", { bubbles: true })); return left === 0; }`);
    record(`PF-${form}`, `#175: ${form}: every refused input shows its message at the field, with the focus there; empty, short and different entries are kept`,
      seen.every((s) => s.ok) && gone, { cases: seen, clearedByTyping: gone });
  }
  if (!forms.includes("exportForm")) return;

  // Show/Hide: export password and confirmation, and the export password of a backup check (form shown in place).
  const eyes = await ev(`async () => { document.getElementById("tab-vault").click(); const out = {};
    document.getElementById("restoreExportForm").hidden = false;
    for (const id of ["exportForm", "restoreExportForm"]) { const f = document.getElementById(id); out[id] = [];
      for (const b of f.querySelectorAll("button.reveal")) { const i = b.previousElementSibling, look = () => [i.type, b.getAttribute("aria-label")]; i.value = "Synthetic-175";
        const before = look(); b.click(); const on = look(); b.click(); out[id].push({ name: i.name, before, on, off: look(), kept: i.value === "Synthetic-175" }); i.value = ""; }
      out[id + "Master"] = f.elements[id === "exportForm" ? "password" : "masterPassword"].closest(".reveal-field") === null; }
    document.getElementById("restoreExportForm").hidden = true; return out; }`);
  const masked = ["password", text.show], shown = ["text", text.hide];
  const eyesOk = eq(eyes.exportForm.map((x) => x.name), ["exportPassword", "confirm"]) && eq(eyes.restoreExportForm.map((x) => x.name), ["password"]) && eyes.exportFormMaster && eyes.restoreExportFormMaster &&
    [...eyes.exportForm, ...eyes.restoreExportForm].every((x) => eq(x.before, masked) && eq(x.on, shown) && eq(x.off, masked) && x.kept);
  record("PF-eyes", "#175: Show/Hide on the export password, its confirmation and the export password of a backup check; name switches, text kept; master password without a button", eyesOk, eyes);

  if (!press) return;
  const at = () => ev(`async () => { const a = document.activeElement, i = a.previousElementSibling; return a.matches("button.reveal") ? { on: "eye of " + i.name, type: i.type, label: a.getAttribute("aria-label") } : { on: a.name ?? a.id }; }`);
  await ev(`async () => { const f = document.getElementById("exportForm"); window.__sent = 0; f.addEventListener("submit", () => { window.__sent++; }); f.elements.exportPassword.focus(); return true; }`);
  const walk = [];
  for (const k of ["Tab", "Enter", "Space", "Tab", "Tab", "Space", "Enter"]) { await press(k); await sleep(150); walk.push({ key: k, ...(await at()) }); }
  const sent = await ev(`async () => window.__sent`);
  const eye = (name, [type, label]) => ({ on: `eye of ${name}`, type, label });
  const want = [eye("exportPassword", masked), eye("exportPassword", shown), eye("exportPassword", masked), { on: "confirm" }, eye("confirm", masked), eye("confirm", shown), eye("confirm", masked)];
  record("PF-keys", "#175: keyboard: Tab reaches each eye button after its field, Enter and Space toggle it, the form is not submitted",
    sent === 0 && walk.every((w, i) => { const { key, ...rest } = w; return eq(rest, want[i]); }), { walk, sent });
}

// Wrong current password in the change form: the service locks the vault (unchanged); the message is shown and
// the unlock field has the focus. Leaves the vault locked.
export async function changeWrongPasswordCheck({ ev, record, wrong = "synthetic-wrong-175" }) {
  await ev(`async () => { document.getElementById("tab-security").click(); const f = document.getElementById("changeForm"), e = f.elements;
    e.current.value = ${JSON.stringify(wrong)}; e.next.value = e.confirm.value = ${JSON.stringify(NEW)}; f.querySelector("button[type=submit]").click(); return true; }`);
  let r;
  for (let i = 0; i < 100; i++) {
    r = await ev(`async () => { const m = document.getElementById("message"), b = m.getBoundingClientRect(), f = document.getElementById("unlockForm");
      return { locked: document.body.dataset.locked ?? null, message: m.textContent, kind: m.dataset.kind, inView: b.top >= 0 && b.bottom <= innerHeight, focusOnUnlock: document.activeElement === f.elements.password,
        cleared: [...document.getElementById("changeForm").elements].every((e) => e.type !== "password" || !e.value), expected: browser.i18n.getMessage("errInvalid", [browser.i18n.getMessage("reason_current_password")]) }; }`);
    if (r.kind === "error" && r.message) break;
    await sleep(200);
  }
  record("PF-change-wrong", "#175: a wrong current password on change locks the vault as before; the message is in view and the unlock field has the focus",
    r.locked === "unlock" && r.message === r.expected && r.inView && r.focusOnUnlock && r.cleared, r);
}
