// #84 in a real browser: a scan from the popup reuses an open settings tab without unsaved state and
// opens a new one otherwise. Shared by the Firefox and the Chromium suite; synthetic data only.
// b: { ev(tab, functionSource) -> JSON value, tabs() -> ids of open settings tabs, close(tab) }.
// opt: an unlocked settings tab, the only one open. secrets: three unused synthetic Base32 secrets.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function scanReuseChecks({ b, opt, record, secrets }) {
  const link = (name, secret) => `otpauth://totp/${name}?secret=${secret}`;
  const send = (m) => b.ev(opt, `async () => browser.runtime.sendMessage(${JSON.stringify(m)})`);
  const until = async (tab, cond) => { for (let i = 0; i < 40; i++) { if (await b.ev(tab, `async () => !!(${cond})`).catch(() => false)) return true; await sleep(150); } return false; };
  const view = (tab) => b.ev(tab, `async () => ({ preview: !document.getElementById("qrPreview").hidden, qrName: document.getElementById("qrName").value,
    typed: document.getElementById("accountForm").elements.name.value, importRows: document.getElementById("preview").tBodies[0].rows.length,
    importShown: !document.getElementById("preview").hidden, password: document.getElementById("exportForm").elements.password.value, visible: document.visibilityState === "visible" })`);
  const run = async (m) => { // one scan: which settings tabs are new afterwards
    const before = await b.tabs();
    const r = await send(m);
    await sleep(1200);
    return { ok: r?.ok === true, opened: (await b.tabs()).filter((t) => !before.includes(t)) };
  };
  const clean = async (list) => { for (const t of list) await b.close(t); await b.ev(opt, `async () => { document.getElementById("qrCancel").click(); return true; }`); };

  // Two scans in a row, the first one finished: one settings tab, the second preview shown.
  const s1 = await run({ cmd: "scanHold", text: link("Reuse%20One", secrets[0]) });
  await until(opt, `document.getElementById("qrName").value === "Reuse One"`);
  const v1 = await view(opt);
  await b.ev(opt, `async () => { document.getElementById("qrAdd").click(); return true; }`);
  const saved = await until(opt, `document.getElementById("qrPreview").hidden`);
  const s2 = await run({ cmd: "scanHold", text: link("Reuse%20Two", secrets[1]) });
  await until(opt, `document.getElementById("qrName").value === "Reuse Two"`);
  const v2 = await view(opt);
  const again = await send({ cmd: "scanTake", kind: "held" }); // still handed out once
  record("SR-1", "#84: two scans in a row use the one open settings tab, each shows its own preview; the link is handed out once",
    s1.ok && !s1.opened.length && v1.qrName === "Reuse One" && saved && s2.ok && !s2.opened.length && v2.preview && v2.qrName === "Reuse Two" && v2.visible && again.reason === "scan-expired",
    { first: { ...s1, view: v1 }, second: { ...s2, view: v2 }, again: again.reason });

  // An unconfirmed QR preview stays; the next scan opens a new tab.
  const s3 = await run({ cmd: "scanHold", text: link("Reuse%20Three", secrets[2]) });
  const v3 = await view(opt), n3 = s3.opened[0] ? (await until(s3.opened[0], `document.getElementById("qrName").value === "Reuse Three"`), await view(s3.opened[0])) : null;
  record("SR-2", "#84: an unconfirmed QR preview is kept; the next scan opens a new tab with its own preview",
    s3.opened.length === 1 && v3.preview && v3.qrName === "Reuse Two" && n3?.qrName === "Reuse Three", { opened: s3.opened.length, kept: v3.qrName, fresh: n3?.qrName });
  await clean(s3.opened);

  // Typed text in the manual form, a typed export password, and an import preview: each kept, new tab.
  const cases = [
    ["SR-3", "typed text in the manual form", `document.getElementById("accountForm").elements.name.value = "typed, not saved"`, (v) => v.typed === "typed, not saved", `document.getElementById("cancelEdit").click()`],
    ["SR-4", "a typed export password", `document.getElementById("exportForm").elements.password.value = "synthetic typed"`, (v) => v.password === "synthetic typed", `document.getElementById("exportForm").reset()`],
    ["SR-5", "an import preview in progress", `(() => { const d = new DataTransfer(), i = document.getElementById("importFile");
      d.items.add(new File([${JSON.stringify(link("Import%20Row", secrets[2]))}], "synthetic.txt", { type: "text/plain" })); i.files = d.files; i.dispatchEvent(new Event("change")); })()`,
      (v) => v.importShown && v.importRows === 1, `document.getElementById("importCancel").click()`],
  ];
  for (const [id, what, make, kept, undo] of cases) {
    await b.ev(opt, `async () => { ${make}; return true; }`);
    if (id === "SR-5") await until(opt, `!document.getElementById("preview").hidden`);
    const s = await run({ cmd: "scanOpen", method: "link" });
    const v = await view(opt);
    record(id, `#84: ${what} is kept; the scan opens a new tab`, s.ok && s.opened.length === 1 && kept(v), { opened: s.opened.length, view: v });
    await clean(s.opened);
    await b.ev(opt, `async () => { ${undo}; return true; }`);
    await sleep(300);
  }
  // Everything finished or cancelled: the same tab is used again, for a method without a capture too.
  const s6 = await run({ cmd: "scanOpen", method: "link" });
  const focused = await b.ev(opt, `async () => document.activeElement?.id`);
  record("SR-6", "#84: once the input is gone the tab is reused again (paste a link: the field has the focus)", s6.ok && !s6.opened.length && focused === "qrUri", { opened: s6.opened.length, focused });
}
