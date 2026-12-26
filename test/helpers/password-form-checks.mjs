// #175 in a real browser: messages at the field, focus, kept entries, Show/Hide buttons. Shared by the
// Firefox, Chromium and Android runs; synthetic data only. The buttons are clicked by script, so a form that
// the browser blocks on its own (no novalidate) fails here: no message of CTA appears.
// ev: (source of an async function) -> JSON value. press (optional): real key, "Tab" | "Enter" | "Space".
// tap (optional): real mouse click on a selector.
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
export async function passwordFormChecks({ ev, record, forms, password, wrong = "synthetic-wrong-175", press, tap }) {
  const text = await ev(`async () => { const g = (k, a) => browser.i18n.getMessage(k, a), bad = (k) => g("errInvalid", [g(k)]);
    return { empty: g("fieldRequired"), tick: g("fieldTick"), short: bad("reason_password_short"), mismatch: bad("reason_password_mismatch"), same: bad("reason_export_password_same"),
      wrong: bad("reason_current_password"), show: g("showPassword"), hide: g("hidePassword"), showKey: g("showSecret"), hideKey: g("hideSecret") }; }`);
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
      ["same as the master password", values(password, password, password), { exportPassword: text.same }, "exportPassword", all],
      ["wrong master password", values(NEW, NEW, wrong), { password: text.wrong }, "password", ["exportPassword", "confirm", "password"]],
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
    record(`PF-${form}`, `#175: ${form}: every refused input shows its message at the field, with the focus there; refused entries are kept`,
      seen.every((s) => s.ok) && gone, { cases: seen, clearedByTyping: gone });
  }
  if (!forms.includes("exportForm")) return;

  // #177: backup check with empty fields. The file only has to look like a CTA backup; nothing is sent.
  const check = await ev(`async () => { document.getElementById("tab-vault").click(); const f = document.getElementById("restoreExportForm"), file = document.getElementById("importFile"), out = {};
    const dt = new DataTransfer(); dt.items.add(new File(['{"format":"cta-export"}'], "synthetic.json", { type: "application/json" })); file.files = dt.files; file.dispatchEvent(new Event("change", { bubbles: true }));
    for (let k = 0; k < 50 && f.hidden; k++) await new Promise((r) => setTimeout(r, 100));
    const look = () => ({ errors: [...f.elements].filter((e) => e.getAttribute("aria-invalid") === "true").map((e) => e.name), texts: [...f.querySelectorAll(".field-error")].map((p) => p.textContent), focus: document.activeElement.name, file: file.files.length, status: document.getElementById("restoreStatus").textContent });
    const go = () => { f.querySelector("button[type=submit]").click(); return look(); };
    out.both = go(); f.elements.password.value = "Synthetic-177"; out.one = go(); out.kept = f.elements.password.value === "Synthetic-177";
    f.elements.masterPassword.dispatchEvent(new Event("input", { bubbles: true })); out.typed = look();
    f.elements.password.value = ""; file.value = ""; file.dispatchEvent(new Event("change", { bubbles: true })); await new Promise((r) => setTimeout(r, 200)); document.getElementById("importCancel").click(); return out; }`);
  record("PF-check-empty", "#177: backup check with empty password fields: message at each empty field, focus on the first, file and other entry kept, nothing sent",
    eq(check.both, { errors: ["password", "masterPassword"], texts: [text.empty, text.empty], focus: "password", file: 1, status: "" }) &&
    eq(check.one, { errors: ["masterPassword"], texts: [text.empty], focus: "masterPassword", file: 1, status: "" }) && check.kept && check.typed.errors.length === 0 && check.typed.texts.length === 0, check);

  // Show/Hide on every password field of the page, hidden forms included: independent, text kept.
  const eyes = await ev(`async () => { const all = [...document.querySelectorAll("button.reveal")], input = (b) => b.previousElementSibling, look = (b) => [input(b).type, b.getAttribute("aria-label")];
    const shown = () => all.filter((b) => input(b).type === "text").length;
    const bare = [...document.querySelectorAll('input[type="password"]')].filter((i) => !i.closest(".reveal-field")).map((i) => i.name || i.id);
    const fields = all.map((b) => { const i = input(b), was = i.value; i.value = "Synthetic-175"; const before = look(b); b.click(); const on = look(b), alone = shown() === 1; b.click();
      const r = { name: (i.form?.id ?? "import") + "." + (i.name || i.id), before, on, off: look(b), alone, kept: i.value === "Synthetic-175" }; i.value = was; return r; });
    return { bare, fields }; }`);
  const masked = ["password", text.show], shown = ["text", text.hide]; // the secret key names itself
  const eyeOf = (x, type) => (x.name === "accountForm.secret" ? { password: ["password", text.showKey], text: ["text", text.hideKey] } : { password: masked, text: shown })[type];
  record("PF-eyes", "#175: every password field in Settings and the secret key field has its own Show/Hide button: masked at first, independent, name switches, text kept",
    eq(eyes.bare, []) && eyes.fields.length === 19 && eyes.fields.every((x) => eq(x.before, eyeOf(x, "password")) && eq(x.on, eyeOf(x, "text")) && eq(x.off, eyeOf(x, "password")) && x.alone && x.kept), eyes);

  // Masked again after a tab switch, a reset, a cancelled biometric form and a lock of the page.
  const again = await ev(`async () => { const out = {}, f = (id) => document.getElementById(id), rev = (i) => { i.value = "Synthetic-175"; i.nextElementSibling.click(); return i.type === "text"; };
    const e = f("exportForm").elements.password; f("tab-vault").click(); out.tabOn = rev(e); f("tab-general").click(); out.tab = e.type === "password" && !e.value;
    const c = f("changeForm").elements.current; out.resetOn = rev(c); f("changeForm").reset(); out.reset = c.type === "password" && !c.value;
    const b = f("bioForm").elements.masterPassword; f("bioForm").hidden = false; out.cancelOn = rev(b); f("bioCancel").click(); out.cancel = b.type === "password" && !b.value;
    const p = f("importMasterPassword"), st = f("importStatus"); st.textContent = ""; out.importOn = rev(p); f("importCancel").click(); out.import = p.type === "password" && !p.value; f("tab-vault").click();
    for (let i = 0; i < 100 && !st.textContent; i++) await new Promise((r) => setTimeout(r, 50)); // this message comes later and moves the export form: a click aimed before it missed the button in CI
    return out; }`);
  record("PF-mask", "#175: a shown password is masked again when its field is cleared: tab switch, form reset, cancelled biometric form, cancelled import", Object.values(again).every(Boolean), again);

  if (tap) { // a real click leaves the focus and the caret in the field
    await ev(`async () => { const i = document.getElementById("exportForm").elements.password; i.value = "Synthetic-175"; i.focus(); i.setSelectionRange(3, 3); return true; }`);
    const f0 = () => ev(`async () => { const i = document.getElementById("exportForm").elements.password; return { type: i.type, focused: document.activeElement === i, caret: i.selectionStart, kept: i.value === "Synthetic-175" }; }`);
    const steps = [];
    for (let k = 0; k < 2; k++) { await tap('#exportForm input[name="password"] + button.reveal'); await sleep(150); steps.push(await f0()); }
    await ev(`async () => { document.getElementById("exportForm").reset(); return true; }`);
    record("PF-focus", "#175: a real click on Show/Hide keeps focus, caret and text of the field", steps.every((x, i) => x.type === ["text", "password"][i] && x.focused && x.caret === 3 && x.kept), { steps });
  }

  if (!press) return;
  const at = () => ev(`async () => { const a = document.activeElement, i = a.previousElementSibling; return a.matches("button.reveal") ? { on: "eye of " + i.name, type: i.type, label: a.getAttribute("aria-label") } : { on: a.name ?? a.id }; }`);
  await ev(`async () => { const f = document.getElementById("exportForm"); window.__sent = 0; f.addEventListener("submit", () => { window.__sent++; }); f.elements.exportPassword.focus(); return true; }`);
  const walk = [];
  for (const k of ["Tab", "Enter", "Space", "Tab", "Tab", "Space", "Enter", "Tab", "Tab", "Tab", "Enter", "Space"]) { await press(k); await sleep(150); walk.push({ key: k, ...(await at()) }); }
  const sent = await ev(`async () => window.__sent`);
  const eye = (name, [type, label]) => ({ on: `eye of ${name}`, type, label });
  const want = [eye("exportPassword", masked), eye("exportPassword", shown), eye("exportPassword", masked), { on: "confirm" }, eye("confirm", masked), eye("confirm", shown), eye("confirm", masked),
    { on: "useMasterPassword" }, { on: "password" }, eye("password", masked), eye("password", shown), eye("password", masked)];
  record("PF-keys", "#175: keyboard: Tab reaches each eye button after its field, Enter and Space toggle it, the form is not submitted",
    sent === 0 && walk.every((w, i) => { const { key, ...rest } = w; return eq(rest, want[i]); }), { walk, sent });
}

// Wrong current password in the change form: the service locks the vault (unchanged); the message is shown and
// the unlock field has the focus. Leaves the vault locked.
export async function changeWrongPasswordCheck({ ev, record, wrong = "synthetic-wrong-175" }) {
  const shown = await ev(`async () => { document.getElementById("tab-security").click(); const f = document.getElementById("changeForm"), e = f.elements;
    e.current.value = ${JSON.stringify(wrong)}; e.next.value = e.confirm.value = ${JSON.stringify(NEW)};
    const x = document.getElementById("exportForm").elements.password; x.value = "Synthetic-175"; x.nextElementSibling.click(); // shown in another tab: only the lock can mask it
    f.querySelector("button[type=submit]").click(); return x.type === "text"; }`);
  let r;
  for (let i = 0; i < 100; i++) {
    r = await ev(`async () => { const m = document.getElementById("message"), b = m.getBoundingClientRect(), f = document.getElementById("unlockForm");
      return { locked: document.body.dataset.locked ?? null, message: m.textContent, kind: m.dataset.kind, inView: b.top >= 0 && b.bottom <= innerHeight, focusOnUnlock: document.activeElement === f.elements.password,
        cleared: [...document.getElementById("changeForm").elements].every((e) => e.type !== "password" || !e.value), masked: !document.querySelector('.reveal-field input[type="text"]'), expected: browser.i18n.getMessage("errInvalid", [browser.i18n.getMessage("reason_current_password")]) }; }`);
    if (r.kind === "error" && r.message) break;
    await sleep(200);
  }
  record("PF-change-wrong", "#175: a wrong current password on change locks the vault as before; the message is in view and the unlock field has the focus; the lock masks every shown password",
    r.locked === "unlock" && r.message === r.expected && r.inView && r.focusOnUnlock && r.cleared && shown && r.masked, { ...r, shown });
  // #177: an empty password field says so, also where the browser shows no message (Firefox for Android).
  const none = await ev(`async () => { const f = document.getElementById("unlockForm"), i = f.elements.password; i.value = ""; document.getElementById("exportForm").elements.password.focus(); f.querySelector("button[type=submit]").click();
    const p = f.querySelector(".field-error"), r = p?.getBoundingClientRect(); return { text: p?.textContent, expected: browser.i18n.getMessage("fieldRequired"), visible: !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight, focus: document.activeElement === i, sent: i.disabled }; }`);
  record("PF-unlock-empty", "#177: unlock in Settings with an empty password: message at the field, focus there, nothing sent", none.text === none.expected && none.visible && none.focus && !none.sent, none);
  // The page's own unlock form, still locked: a wrong password stays and only needs correcting.
  const u = await ev(`async () => { const f = document.getElementById("unlockForm"), i = f.elements.password; i.value = ${JSON.stringify(wrong)}; i.nextElementSibling.click(); f.querySelector("button[type=submit]").click();
    for (let k = 0; k < 100 && i.disabled; k++) await new Promise((r) => setTimeout(r, 100));
    return { kept: i.value === ${JSON.stringify(wrong)}, type: i.type, focus: document.activeElement === i, locked: document.body.dataset.state, message: document.getElementById("message").textContent === browser.i18n.getMessage("unlockFailed") }; }`);
  record("PF-unlock-wrong", "#175: a wrong password in the page's unlock form is refused; the entry stays masked in the field, with the focus there",
    u.kept && u.type === "password" && u.focus && u.locked === "locked" && u.message, u);
}

// The unlock form of the popup page, vault locked. Leaves the vault unlocked, then locked through the popup.
export async function popupPasswordCheck({ ev, record, password, wrong = "synthetic-wrong-175", press, tap }) {
  const until = async (cond) => { for (let i = 0; i < 100; i++) { if (await ev(`async () => !!(${cond})`)) return true; await sleep(200); } return false; };
  const look = () => ev(`async () => { const i = document.getElementById("password"), b = i.nextElementSibling, a = document.activeElement, r = b.getBoundingClientRect(), f = i.getBoundingClientRect();
    return { type: i.type, value: i.value.length, caret: i.selectionStart, focus: a === i ? "password" : a === b ? "eye" : a.id, label: b.getAttribute("aria-label"), button: [Math.round(r.width), Math.round(r.height)],
      inside: r.left >= f.left && r.right <= f.right + 0.5 && r.top >= f.top - 0.5 && r.bottom <= f.bottom + 0.5, noOverlap: f.right - parseFloat(getComputedStyle(i).paddingRight) - 1 <= r.left + 0.5, unlockBelow: document.getElementById("unlockBtn").getBoundingClientRect().top >= f.bottom, fits: document.documentElement.scrollWidth <= innerWidth }; }`);
  const names = await ev(`async () => ({ show: browser.i18n.getMessage("showPassword"), hide: browser.i18n.getMessage("hidePassword") })`);
  const ready = await until(`document.body.dataset.locked === "unlock" && !document.getElementById("unlockForm").hidden`);
  const toggle = () => ev(`async () => { document.querySelector("#unlockForm button.reveal").click(); return true; }`);
  const fill = (v) => ev(`async () => { const i = document.getElementById("password"); i.value = ${JSON.stringify(v)}; i.focus(); return true; }`);
  const d = { ready, start: await look() };
  await ev(`async () => { document.getElementById("unlockBtn").focus(); document.getElementById("unlockBtn").click(); return true; }`); // #177: empty
  d.empty = { ...(await look()), ok: await ev(`async () => document.getElementById("lockedMsg").textContent === browser.i18n.getMessage("fieldRequired") && !document.getElementById("password").disabled`) };
  await fill(wrong);
  if (press) { d.keys = []; for (const k of ["Tab", "Enter", "Space", "Tab"]) { await press(k); await sleep(150); const x = await look(); d.keys.push([x.focus, x.type, x.value]); } }
  if (tap) { await ev(`async () => { const i = document.getElementById("password"); i.focus(); i.setSelectionRange(2, 2); return true; }`); await tap("#unlockForm button.reveal"); await sleep(150); d.tapped = await look(); await toggle(); }
  await toggle(); d.shown = await look();
  await ev(`async () => { document.getElementById("unlockBtn").click(); return true; }`);
  d.pending = await look(); // masked at once, not only after the answer
  await until(`!document.getElementById("unlockBtn").disabled`); d.refused = await look();
  await fill(password); await toggle();
  await ev(`async () => { document.getElementById("unlockBtn").click(); return true; }`);
  d.unlocked = await until(`document.body.dataset.state === "unlocked"`); d.after = await look();
  await ev(`async () => { document.getElementById("lock").click(); return true; }`);
  d.lockedAgain = await until(`document.body.dataset.state === "locked"`); d.end = await look();
  const n = wrong.length, clean = (x) => x.type === "password" && x.value === 0 && x.label === names.show;
  record("PF-popup", "#175, #177: popup unlock: an empty field is explained, focus there; Show/Hide inside the field, masked at first, at submit, after a refusal (entry kept), after unlocking and after a lock; text, focus and caret kept while toggling; Enter and Space on it do not submit",
    ready && clean(d.start) && d.empty.ok && d.empty.focus === "password" && d.empty.fits && d.start.inside && d.start.noOverlap && d.start.unlockBelow && d.start.fits &&
    (!press || eq(d.keys, [["eye", "password", n], ["eye", "text", n], ["eye", "password", n], ["unlockBtn", "password", n]])) &&
    (!tap || (d.tapped.type === "text" && d.tapped.focus === "password" && d.tapped.caret === 2 && d.tapped.value === n)) &&
    d.shown.type === "text" && d.shown.label === names.hide && d.shown.value === n && d.pending.type === "password" && d.refused.type === "password" && d.refused.value === n && d.refused.label === names.show && d.refused.focus === "password" &&
    d.unlocked && clean(d.after) && d.lockedAgain && clean(d.end), d);
}
