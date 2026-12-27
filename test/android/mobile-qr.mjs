// Mobile UI and QR import checks for the Android smoke test (1.1-B3 prototype). Synthetic data
// only. QR images are drawn in page memory from a module matrix and handed to the real file input
// (DataTransfer), so no QR image is ever written to disk or to the CI artifacts; the system picker
// and the camera app themselves are covered by the real-device acceptance. Secrets never go into
// results; screenshots show the masked preview only.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkCode } from "./code-check.mjs";
import { REFLOW, reflowOk } from "../helpers/reflow.mjs";
import { decodeBase32 } from "../../src/lib/base32.js";
import { readFileSync } from "node:fs";

// A long German account name (1.1-B3 refinement: full name on touch devices).
export const LONG_NAME = "Synthetische Organisation mit sehr langem Kontonamen für die Abteilung Rechnungswesen"; // 85 of max. 100 characters
// Two accounts of one service (device test 1.0.0.3: names were cut before the address).
export const SAME_ISSUER = ["Example Mail (alice@example.test)", "Example Mail (bob@example.test)"];
const DE = JSON.parse(readFileSync(new URL("../../src/_locales/de/messages.json", import.meta.url), "utf8"));

const qrcode = createRequire(import.meta.url)("qrcode-generator");
const matrix = (text) => {
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (q.isDark(y, x) ? 1 : 0)));
};

export async function mobileQrChecks(h) {
  const { call, evalIn, msg, record, notTested, adb, sleep, OUT, BASE, ctx, popCtx, secrets, results } = h;
  const screenshot = async (context, name) => {
    try { const s = await call("browsingContext.captureScreenshot", { context }); writeFileSync(join(OUT, name), Buffer.from(s.data, "base64")); return true; } catch { return false; }
  };
  const rotate = async (landscape, context) => {
    adb("shell", "settings", "put", "system", "accelerometer_rotation", "0");
    adb("shell", "settings", "put", "system", "user_rotation", landscape ? "1" : "0");
    for (let i = 0; i < 40; i++) {
      const v = await evalIn(context, `Promise.resolve({ w: innerWidth, h: innerHeight })`).catch(() => null);
      if (v && (landscape ? v.w > v.h : v.h > v.w)) return v;
      await sleep(250);
    }
    return null;
  };

  // More synthetic accounts for a realistic list (names only in screenshots; codes are synthetic).
  let { result: { revision } } = await msg("listAccounts");
  for (const [i, name] of ["Example Mail", "Synthetic Bank", "Git Host", LONG_NAME, ...SAME_ISSUER].entries()) {
    const r = await msg("addAccount", { revision, account: { name, secret: secrets.extra[i] } });
    if (!r.ok) throw new Error(`seeding "${name}" failed: ${r.error ?? "?"} ${r.reason ?? ""}`);
    revision = r.result.revision;
  }

  // M-popup: touch layout of the popup document (Android platform attribute, 48 px targets,
  // full width, no horizontal scrolling), portrait and landscape.
  if (!popCtx) notTested("M-popup", "mobile popup layout", "popup document tab not available");
  else {
    await call("browsingContext.reload", { context: popCtx, wait: "complete" }).catch(() => {});
    await sleep(1500);
    const layout = `Promise.resolve((() => { const rows = [...document.querySelectorAll("#list .row")]; const btns = [...document.querySelectorAll(".icon-btn")];
      const list = document.getElementById("list");
      return { platform: document.documentElement.dataset.platform, width: innerWidth, height: innerHeight, rows: rows.length,
        minRow: Math.min(...rows.map((r) => r.getBoundingClientRect().height)), minButton: Math.min(...btns.map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))),
        rowWidth: Math.round(rows[0]?.getBoundingClientRect().width ?? 0), overflowX: document.documentElement.scrollWidth > innerWidth,
        columns: getComputedStyle(list).gridTemplateColumns.split(" ").filter(Boolean).length || 1 }; })())`;
    const portrait = await evalIn(popCtx, layout);
    await screenshot(popCtx, "mobile-popup-portrait.png");
    record("M-popup", "popup on Android: touch layout (rows and buttons at least 48 CSS px, full width, no horizontal scrolling)",
      portrait.platform === "android" && portrait.rows === 7 && portrait.minRow >= 48 && portrait.minButton >= 48 && !portrait.overflowX && portrait.rowWidth >= portrait.width * 0.9, portrait);
    const turned = await rotate(true, popCtx);
    await sleep(800);
    const landscape = turned ? await evalIn(popCtx, layout) : null;
    if (landscape) await screenshot(popCtx, "mobile-popup-landscape.png");
    if (!landscape) notTested("M-landscape", "popup in landscape", "the emulator did not rotate");
    else record("M-landscape", "popup in landscape: two columns from 600 CSS px, touch targets kept, no horizontal scrolling",
      landscape.width > landscape.height && (landscape.width < 600 || landscape.columns === 2) && landscape.minRow >= 48 && !landscape.overflowX, landscape);
    await rotate(false, popCtx);

    // M-rows: two-line account rows (device test 1.0.0.3). Per row: the whole code is visible and
    // ends before the copy icon, the name takes at most two lines, the row stays compact; the two
    // accounts of one service show their full names. Again at 200 % text size (root font size,
    // as Android's font scale enlarges rem-based text), then reset.
    const rowsCheck = `Promise.resolve((() => { const out = [];
      for (const r of document.querySelectorAll("#list .row")) { const n = r.querySelector(".name"), c = r.querySelector(".code"), i = r.querySelector(".icon");
        const rb = r.getBoundingClientRect(), cb = c.getBoundingClientRect(), ib = i.getBoundingClientRect(), lh = parseFloat(getComputedStyle(n).lineHeight) || n.getBoundingClientRect().height;
        out.push({ name: r.title, height: Math.round(rb.height), nameLines: Math.round(n.getBoundingClientRect().height / lh),
          nameFull: n.scrollHeight <= n.clientHeight + 1 && n.scrollWidth <= n.clientWidth + 1, codeFull: c.scrollWidth <= c.clientWidth + 1 && cb.right <= ib.left + 1 && cb.right <= rb.right,
          iconInside: ib.right <= rb.right && ib.width >= 20, codeLen: c.textContent.length }); }
      return { width: innerWidth, fontSize: getComputedStyle(document.documentElement).fontSize, overflowX: document.documentElement.scrollWidth > innerWidth, rows: out }; })())`;
    const rowsOk = (v, maxHeight) => !v.overflowX && v.rows.length === 7 && v.rows.every((r) => r.codeFull && r.iconInside && r.nameLines <= 2 && r.height <= maxHeight)
      && SAME_ISSUER.every((n) => v.rows.find((r) => r.name === n)?.nameFull);
    const normal = await evalIn(popCtx, rowsCheck);
    await screenshot(popCtx, "mobile-popup-rows.png");
    await evalIn(popCtx, `Promise.resolve(document.documentElement.style.fontSize = "200%")`);
    await sleep(300);
    const large = await evalIn(popCtx, rowsCheck);
    await screenshot(popCtx, "mobile-popup-rows-200.png");
    await evalIn(popCtx, `Promise.resolve(document.documentElement.style.fontSize = "")`);
    record("M-rows", "account rows: full code beside the copy icon, name on up to two lines, two accounts of one service distinguishable, compact, also at 200 % text size",
      rowsOk(normal, 110) && large.rows.every((r) => r.codeFull && r.iconInside && r.nameLines <= 2) && !large.overflowX, { normal, large });

    // M-height: CTA adds no minimum height or blank space; the document ends with its content
    // (the rest of the overlay belongs to Firefox).
    const height = await evalIn(popCtx, `Promise.resolve((() => { const cs = (e) => getComputedStyle(e).minHeight;
      const footer = document.querySelector("#unlocked footer");
      return { documentHeight: document.documentElement.scrollHeight, contentBottom: Math.ceil(footer.getBoundingClientRect().bottom + scrollY),
        viewport: innerHeight, minHeight: { html: cs(document.documentElement), body: cs(document.body), list: cs(document.getElementById("list")) } }; })())`);
    const noMin = Object.values(height.minHeight).every((v) => v === "0px" || v === "auto");
    record("M-height", "popup: no CTA minimum height; the document ends with its content (or fills only the viewport Firefox gives it)",
      noMin && (height.documentHeight <= height.contentBottom + 1 || height.documentHeight <= height.viewport), height);

    // M-longname: a long press on the long name expands the row, announces the name and does not copy.
    const lp = await evalIn(popCtx, `(async () => {
      const row = [...document.querySelectorAll("#list .row")].find((b) => b.title === ${JSON.stringify(LONG_NAME)});
      const name = row.querySelector(".name");
      const truncated = name.scrollWidth > name.clientWidth + 1 || name.scrollHeight > name.clientHeight + 1;
      document.getElementById("announce").textContent = "";
      const r = row.getBoundingClientRect(), opts = { bubbles: true, pointerId: 1, pointerType: "touch", clientX: r.left + 20, clientY: r.top + 20 };
      row.dispatchEvent(new PointerEvent("pointerdown", opts));
      await new Promise((res) => setTimeout(res, 800));
      row.dispatchEvent(new PointerEvent("pointerup", opts));
      row.click();
      await new Promise((res) => setTimeout(res, 200));
      // The list is redrawn when the codes refresh (every 30 s); read the row again (run 46771942662).
      const now = [...document.querySelectorAll("#list .row")].find((b) => b.title === ${JSON.stringify(LONG_NAME)}), nowName = now.querySelector(".name");
      return { truncatedBefore: truncated, expanded: now.dataset.expanded === "1", fullyVisible: nowName.scrollWidth <= nowName.clientWidth + 1 && nowName.scrollHeight <= nowName.clientHeight + 1,
        announced: document.getElementById("announce").textContent, copied: now.dataset.copied ?? null };
    })()`);
    await screenshot(popCtx, "mobile-popup-long-name.png");
    record("M-longname", "long press on a long account name: the row expands to the full name, the name is announced, nothing is copied",
      lp.truncatedBefore && lp.expanded && lp.fullyVisible && lp.announced === LONG_NAME && lp.copied === null, lp);
  }

  // M-options: responsive options page and the QR section (Android only).
  await call("browsingContext.reload", { context: ctx, wait: "complete" }).catch(() => {});
  for (let i = 0; i < 40; i++) { if (await evalIn(ctx, `Promise.resolve(document.body.dataset.state ?? null)`).catch(() => null)) break; await sleep(250); }
  const opt = await evalIn(ctx, `Promise.resolve((() => { const q = document.getElementById("qrImport");
    const sizes = ["qrPhoto", "qrChoose", "qrRead", "qrUri"].map((id) => document.getElementById(id).getBoundingClientRect().height);
    const tabs = [...document.querySelectorAll('[role="tab"]')].map((t) => t.getBoundingClientRect().height);
    q.scrollIntoView({ block: "start" });
    return { platform: document.documentElement.dataset.platform, qrVisible: !q.hidden && q.offsetParent !== null, minControl: Math.min(...sizes, ...tabs),
      width: innerWidth, overflowX: document.documentElement.scrollWidth > innerWidth }; })())`);
  await sleep(300);
  await screenshot(ctx, "mobile-options-qr.png");
  record("M-options", "options page on Android: QR section shown, controls at least 48 CSS px, no horizontal scrolling", opt.platform === "android" && opt.qrVisible && opt.minControl >= 48 && !opt.overflowX, opt);

  // M-table: the long name in the account table keeps a readable column (no letter-by-letter wrap).
  const table = await evalIn(ctx, `Promise.resolve((() => {
    const cell = [...document.querySelectorAll("#accounts td.name")].find((td) => td.textContent.trim() === ${JSON.stringify(LONG_NAME)});
    if (!cell) return { found: false };
    cell.scrollIntoView({ block: "center" });
    const words = Math.max(...${JSON.stringify(LONG_NAME)}.split(" ").map((w) => w.length));
    const probe = document.createElement("span"); probe.textContent = "Rechnungswesen"; cell.append(probe);
    const longestWordPx = probe.getBoundingClientRect().width; probe.remove();
    const tops = [...cell.closest("tr").querySelectorAll("td.actions button")].map((x) => Math.round(x.getBoundingClientRect().top));
    return { found: true, cellWidth: Math.round(cell.getBoundingClientRect().width), longestWordPx: Math.round(longestWordPx), longestWordChars: words,
      buttonsOneLine: tops.length === 5 && Math.max(...tops) - Math.min(...tops) <= 2,
      overflowX: document.documentElement.scrollWidth > innerWidth };
  })())`);
  await screenshot(ctx, "mobile-options-long-name.png");
  record("M-table", "account table on Android: the long name wraps at words on full width, the five buttons (favorite, edit, delete, up, down) stay in one line, no horizontal scrolling",
    table.found && table.cellWidth >= table.longestWordPx && table.buttonsOneLine && !table.overflowX, table);

  // Q-camera-blocked (owner decision 2026-12-01): on Firefox for Android the live camera is shown as
  // blocked by the browser (not as the user's denial), no retry button, no denial flag, and the
  // camera card offers the camera-app photo.
  await evalIn(ctx, `Promise.resolve(document.getElementById("tab-scanner").click()).then(() => true)`);
  let cam = null;
  for (let i = 0; i < 30; i++) { cam = await evalIn(ctx, `Promise.resolve({ state: document.body.dataset.cameraCapability ?? null, text: document.getElementById("capCamera").textContent, retryHidden: document.getElementById("scanRetryCamera").hidden })`); if (cam.state) break; await sleep(200); }
  await evalIn(ctx, `Promise.resolve(document.getElementById("tab-entries").click()).then(() => true)`);
  const tapCam = await evalIn(ctx, `(async () => { document.getElementById("qrLive").click(); await new Promise((r) => setTimeout(r, 3000));
    const { settings } = await browser.storage.local.get("settings");
    return { dialogOpen: document.getElementById("liveDialog").open, status: document.getElementById("qrStatus").textContent, focus: document.activeElement?.id ?? null, deniedFlag: settings?.scanCameraDenied ?? false }; })()`);
  record("Q-camera-blocked", "Firefox for Android: live camera shown as blocked by the browser (not a denial), no retry, no denial flag; the camera card offers the camera-app photo",
    cam.state === "blocked" && cam.retryHidden && !tapCam.dialogOpen && tapCam.deniedFlag === false && tapCam.focus === "qrPhoto" && /does not allow extensions/.test(tapCam.status), { capability: cam, tap: tapCam });

  // Q-cards (device test 2026-12-01): one card per working route on Android. "Take a photo" instead
  // of the blocked live camera and the separate camera-app button; the screen card stays (device test
  // 1.0.0.4: it captures the web page again, S-recapture); no method preference (the popup asks first).
  const cards = await evalIn(ctx, `Promise.resolve((() => { const shown = (id) => { const e = document.getElementById(id); return !!e && !e.hidden && e.getClientRects().length > 0; };
    return { photo: shown("qrPhoto"), image: shown("qrChoose"), link: shown("qrLinkChoice"), live: shown("qrLive"), screen: shown("qrScreen"), cameraAppButton: shown("qrScan"),
      preference: !document.getElementById("scanMethodGroup").hidden, androidNote: !document.getElementById("scanMethodAndroid").hidden,
      photoLabel: document.querySelector("#qrPhoto .scan-title").textContent }; })())`);
  record("Q-cards", "options page on Android: cards Take a photo, Choose an image, Capture a screen region, Paste a link; no live-camera card, no separate camera-app button; no method preference (the popup asks first)",
    cards.photo && cards.image && cards.link && !cards.live && cards.screen && !cards.cameraAppButton && !cards.preference && cards.androidNote, cards);

  // Q-sections: "Import QR code" open and "Add account manually" closed by default; collapsing
  // keeps typed form values; summaries are keyboard-focusable.
  const groups = await evalIn(ctx, `(async () => {
    const qr = document.getElementById("qrGroup"), manual = document.getElementById("manualGroup");
    const start = { qrOpen: qr?.open ?? null, manualOpen: manual?.open ?? null };
    manual.querySelector("summary").focus();
    const focusable = document.activeElement === manual.querySelector("summary");
    manual.open = true;
    const name = document.querySelector('#accountForm input[name="name"]');
    name.value = "Unsaved synthetic draft";
    manual.open = false; await new Promise((r) => setTimeout(r, 100)); manual.open = true;
    const kept = name.value === "Unsaved synthetic draft";
    name.value = ""; manual.open = false;
    return { ...start, focusable, draftKept: kept };
  })()`);
  await screenshot(ctx, "mobile-options-groups.png");
  record("Q-sections", "entry groups: QR import open and manual entry closed by default; a typed draft survives collapsing; summaries take keyboard focus",
    groups.qrOpen === true && groups.manualOpen === false && groups.draftKept && groups.focusable, groups);

  // M-german-narrow: the German labels at the narrowest width Firefox for Android allows here.
  const narrow = await call("browsingContext.setViewport", { context: ctx, viewport: { width: 320, height: 720 } }).then(() => true).catch((e) => e.message);
  const german = await evalIn(ctx, `(async () => {
    const de = ${JSON.stringify(DE)};
    for (const el of document.querySelectorAll("[data-i18n]")) { const m = de[el.dataset.i18n]?.message; if (m) el.textContent = m; }
    document.querySelector("#manualGroup summary h2").textContent = de.manualTitle.message;
    document.getElementById("manualGroup").open = true;
    await new Promise((r) => setTimeout(r, 200));
    document.getElementById("qrGroup").scrollIntoView({ block: "start" });
    return { width: innerWidth, overflowX: document.documentElement.scrollWidth > innerWidth,
      clipped: [...document.querySelectorAll("#qrImport button, #manualGroup button, #qrImport summary, #manualGroup summary")].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.trim()) };
  })()`);
  await screenshot(ctx, "mobile-options-german-narrow.png");
  if (narrow !== true) results.narrowViewport = narrow;
  record("M-german-narrow", "options page with the German labels (and 320 CSS px where the viewport can be set): no horizontal scrolling, no clipped button or section label",
    !german.overflowX && german.clipped.length === 0, { ...german, viewportSet: narrow === true ? 320 : `not settable: ${narrow}` });
  await call("browsingContext.setViewport", { context: ctx, viewport: null }).catch(() => {});
  await call("browsingContext.reload", { context: ctx, wait: "complete" }).catch(() => {});
  for (let i = 0; i < 40; i++) { if (await evalIn(ctx, `Promise.resolve(document.body.dataset.state ?? null)`).catch(() => null)) break; await sleep(250); }

  // QR helpers in the page: draw a module matrix to a canvas, hand the PNG to the real file input.
  const pickImage = (m, input = "qrImageInput") => evalIn(ctx, `(async () => {
    const m = ${JSON.stringify(m)}, s = 8, q = 4, n = m.length, size = (n + 2 * q) * s;
    const c = new OffscreenCanvas(size, size), g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, size, size); g.fillStyle = "#000";
    m.forEach((row, y) => row.forEach((d, x) => { if (d) g.fillRect((x + q) * s, (y + q) * s, s, s); }));
    const blob = await c.convertToBlob({ type: "image/png" });
    const dt = new DataTransfer(); dt.items.add(new File([blob], "qr.png", { type: "image/png" }));
    const el = document.getElementById("${input}"); el.files = dt.files; el.dispatchEvent(new Event("change", { bubbles: true }));
    return true; })()`);
  const pickFile = (expr) => evalIn(ctx, `(async () => { const dt = new DataTransfer(); dt.items.add(${expr});
    const el = document.getElementById("qrImageInput"); el.files = dt.files; el.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
  const view = () => evalIn(ctx, `Promise.resolve({ preview: !document.getElementById("qrPreview").hidden, name: document.getElementById("qrName").value,
    issuer: document.getElementById("qrIssuerValue").textContent, algorithm: document.getElementById("qrAlgorithmValue").textContent,
    digits: document.getElementById("qrDigitsValue").textContent, period: document.getElementById("qrPeriodValue").textContent,
    secretShown: /[A-Z2-7]{4}/.test(document.getElementById("qrSecretValue").textContent), status: document.getElementById("qrStatus").textContent,
    statusKind: document.getElementById("qrStatus").dataset.kind ?? null, inputs: ["qrUri", "qrImageInput", "qrCameraInput"].map((id) => document.getElementById(id).value).join("") })`);
  const waitView = async (pred) => { let v; for (let i = 0; i < 60; i++) { v = await view(); if (pred(v)) return v; await sleep(250); } return v; };
  const count = async () => (await msg("listAccounts")).result.accounts.length;
  const click = (id) => evalIn(ctx, `Promise.resolve(document.getElementById("${id}").click()).then(() => true)`);

  // Q-image: image route; preview with masked secret; nothing written before "Add account".
  const s1 = secrets.qr[0];
  const n0 = await count();
  await pickImage(matrix(`otpauth://totp/Synthetic%20QR:alice%40example.test?secret=${s1}&issuer=Synthetic%20QR`));
  const v1 = await waitView((v) => v.preview || v.statusKind === "error");
  const before = await count();
  await screenshot(ctx, "qr-preview-masked.png");
  const survives = await evalIn(ctx, `(async () => { const g = document.getElementById("qrGroup"); g.open = false; await new Promise((r) => setTimeout(r, 100)); g.open = true;
    return !document.getElementById("qrPreview").hidden && document.getElementById("qrName").value === "Synthetic QR (alice@example.test)"; })()`);
  record("Q-preview-kept", "an active QR preview survives collapsing and expanding the QR section", survives, { survives });
  record("Q-image", "QR from an image: decoded offline, preview shown with the secret masked, nothing written before confirmation",
    v1.preview && v1.name === "Synthetic QR (alice@example.test)" && v1.issuer === "Synthetic QR" && v1.algorithm === "SHA-1" && v1.digits === "6" && !v1.secretShown && before === n0,
    { preview: v1.preview, name: v1.name, secretShown: v1.secretShown, accountsBefore: n0, accountsAtPreview: before, status: v1.status });
  await click("qrAdd");
  await waitView((v) => !v.preview);
  const acc = (await msg("listAccounts")).result.accounts.find((a) => a.name === "Synthetic QR (alice@example.test)");
  const sentAt = Date.now();
  const codes = (await msg("getCodes")).result.codes;
  const answeredAt = Date.now();
  const code = await checkCode(codes.find((c) => c.id === acc?.id), decodeBase32(s1), { algorithm: "SHA-1", digits: 6, period: 30 }, sentAt, answeredAt);
  // Diagnostics for #128 (Q-confirm currentStep:false without a boundary): device clock against the host clock.
  const hostBefore = Date.now(), deviceNow = await evalIn(ctx, `Promise.resolve(Date.now())`), hostAfter = Date.now();
  const clock = { skewMs: deviceNow - Math.round((hostBefore + hostAfter) / 2), roundTripMs: hostAfter - hostBefore,
    validUntil: codes.find((c) => c.id === acc?.id)?.validUntil ?? null, hostStep: Math.floor(answeredAt / 30000) };
  const after1 = await view();
  record("Q-confirm", "\"Add account\" writes exactly the previewed account through the vault; the page forgets it",
    (await count()) === n0 + 1 && !!acc && code.match && !after1.preview && after1.inputs === "",
    { accounts: await count(), codeMatches: code.match, currentStep: code.currentStep, boundaryCrossed: code.boundaryCrossed, previewClosed: !after1.preview, inputsCleared: after1.inputs === "", clock });

  // Q-cancel: a second QR is previewed and discarded; nothing is written.
  await pickImage(matrix(`otpauth://totp/Discard%20Me?secret=${secrets.qr[1]}`));
  await waitView((v) => v.preview);
  const n1 = await count();
  await click("qrCancel");
  const vc = await waitView((v) => !v.preview);
  record("Q-cancel", "cancel discards the decoded account; nothing is written", !vc.preview && (await count()) === n1 && vc.inputs === "", { accounts: await count(), status: vc.status });

  // Q-uri: pasted otpauth link with SHA-256, 8 digits, 60 s.
  await evalIn(ctx, `Promise.resolve(document.getElementById("qrUri").value = ${JSON.stringify(`otpauth://totp/Pasted:bob?secret=${secrets.qr[2]}&algorithm=SHA256&digits=8&period=60`)}).then(() => true)`);
  await click("qrRead");
  const vu = await waitView((v) => v.preview || v.statusKind === "error");
  const uriOk = vu.preview && vu.algorithm === "SHA-256" && vu.digits === "8" && vu.period === "60" && vu.inputs === "";
  await click("qrAdd");
  await waitView((v) => !v.preview);
  const pasted = (await msg("listAccounts")).result.accounts.find((a) => a.name === "Pasted (bob)");
  record("Q-uri", "pasted otpauth:// link: parsed, previewed, added with SHA-256 / 8 digits / 60 s", uriOk && pasted?.algorithm === "SHA-256" && pasted?.digits === 8 && pasted?.period === 60,
    { preview: uriOk, stored: pasted ? { algorithm: pasted.algorithm, digits: pasted.digits, period: pasted.period } : null });

  // Q-reject: unsupported schemes, no QR, malformed and oversized files; nothing written.
  const n2 = await count();
  const outcomes = {};
  for (const [label, text] of [["hotp", `otpauth://hotp/x?secret=${secrets.qr[3]}&counter=1`], ["https", "https://example.com/"], ["no-secret", "otpauth://totp/x"]]) {
    await evalIn(ctx, `Promise.resolve(document.getElementById("qrUri").value = ${JSON.stringify(text)}).then(() => true)`);
    await click("qrRead");
    const v = await waitView((x) => x.statusKind === "error" || x.preview);
    outcomes[label] = { preview: v.preview, error: v.statusKind === "error" };
  }
  // A Google Authenticator export goes to the import preview in the Vault tab (F1, #105); a
  // broken one shows only an invalid row there, "Apply" stays disabled and nothing is written.
  // Cancel that preview and return to the entries tab (QR import) for the rest.
  await evalIn(ctx, `Promise.resolve(document.getElementById("qrUri").value = "otpauth-migration://offline?data=AAAA").then(() => true)`);
  await click("qrRead");
  let mig;
  for (let i = 0; i < 60; i++) {
    mig = await evalIn(ctx, `Promise.resolve({ vault: !document.getElementById("panel-vault").hidden, importShown: !document.getElementById("importCancel").hidden,
      applyDisabled: document.getElementById("importApply").disabled, summary: document.getElementById("importSummary").textContent,
      preview: !document.getElementById("qrPreview").hidden })`);
    if (mig.vault && mig.importShown) break;
    await sleep(250);
  }
  outcomes.migration = { preview: mig.preview, error: mig.vault && mig.importShown && mig.applyDisabled, summary: mig.summary };
  await click("importCancel");
  await click("tab-entries");
  await pickImage(Array.from({ length: 21 }, () => Array(21).fill(0))); // blank image: no QR code
  let v = await waitView((x) => x.statusKind === "error" || x.preview);
  outcomes.blank = { preview: v.preview, error: v.statusKind === "error" };
  await pickFile(`new File([crypto.getRandomValues(new Uint8Array(4096))], "broken.png", { type: "image/png" })`);
  v = await waitView((x) => x.statusKind === "error" || x.preview);
  outcomes.malformed = { preview: v.preview, error: v.statusKind === "error" };
  await pickFile(`new File([new Uint8Array(10 * 1024 * 1024 + 1)], "huge.png", { type: "image/png" })`);
  v = await waitView((x) => x.statusKind === "error" || x.preview);
  outcomes.oversized = { preview: v.preview, error: v.statusKind === "error" };
  await pickFile(`new File(["not an image"], "note.txt", { type: "text/plain" })`);
  v = await waitView((x) => x.statusKind === "error" || x.preview);
  outcomes.text = { preview: v.preview, error: v.statusKind === "error" };
  record("Q-reject", "unsupported schemes (hotp, https), a broken otpauth-migration export (import preview with only an invalid row, Apply disabled), missing secret, image without QR, malformed, oversized and non-image files are refused; nothing written",
    Object.values(outcomes).every((o) => o.error && !o.preview) && (await count()) === n2, { outcomes, accounts: await count() });

  // Q-storage: no plaintext secret or otpauth link in extension storage after the imports.
  const dump = await evalIn(ctx, `Promise.all([browser.storage.local.get(null), browser.storage.session.get(null)]).then(([l, s]) => JSON.stringify([l, Object.keys(s)]))`);
  const leaks = [...secrets.qr, ...secrets.extra].filter((s) => dump.includes(s)).length + (dump.includes("otpauth") ? 1 : 0);
  record("Q-storage", "no plaintext secret, otpauth link or image in extension storage (vault stays encrypted)", leaks === 0, { leaks });
}


// M-scale and M-narrow (G-13). They change Android's font and display settings, so they run last
// in the smoke test, after the camera and scan-route checks (runs 47411971374 and 47414908337:
// R-cam stalled when they ran before it). Android's settings are restored afterwards.
export async function scaleChecks(h) {
  const { call, evalIn, record, notTested, adb, sleep, OUT, BASE, ctx, results } = h;
  const screenshot = async (context, name) => {
    try { const s = await call("browsingContext.captureScreenshot", { context }); writeFileSync(join(OUT, name), Buffer.from(s.data, "base64")); return true; } catch { return false; }
  };
  // M-scale (G-13, device test 2026-12-04: settings clipped at the largest font and display
  // size). Android's own settings: font_scale 2.0 (the largest font size) and a display density
  // that leaves about 288 CSS px, as a phone at its largest display size. Every tab is measured
  // with all sections open (test/helpers/reflow.mjs). If Firefox does not apply the font scale,
  // the check is NOT_TESTED, never a pass. Android's settings are restored afterwards.
  {
    const font0 = adb("shell", "settings", "get", "system", "font_scale");
    const physW = Number((/(\d+)x\d+/.exec(adb("shell", "wm", "size")) ?? [])[1]);
    const density = physW ? Math.round((physW * 160) / 288) : null;
    const reload = async () => {
      await call("browsingContext.navigate", { context: ctx, url: BASE + "options/options.html", wait: "complete" }).catch(() => {});
      for (let i = 0; i < 40; i++) { if (await evalIn(ctx, `Promise.resolve(document.body.dataset.state ?? null)`).catch(() => null)) break; await sleep(250); }
    };
    const width0 = await evalIn(ctx, `Promise.resolve(innerWidth)`).catch(() => null);
    try {
      adb("shell", "settings", "put", "system", "font_scale", "2.0");
      if (density) adb("shell", "wm", "density", String(density));
      await sleep(4000);
      await reload();
      const views = {};
      for (const tab of ["tab-entries", "tab-vault", "tab-general", "tab-security", "tab-appearance", "tab-scanner"]) {
        await evalIn(ctx, `Promise.resolve((() => { document.getElementById(${JSON.stringify(tab)}).click(); document.querySelectorAll("details").forEach((d) => { d.open = true; }); return true; })())`);
        await sleep(300);
        views[tab.replace("tab-", "")] = await evalIn(ctx, `(${REFLOW})()`);
      }
      await screenshot(ctx, "mobile-options-scale.png");
      const first = views.entries;
      if (first.fontPx >= 24) await revealCheck(h, screenshot, "M-reveal-scale", null).catch((e) => record("M-reveal-scale", REVEAL_NAME, false, { error: e.message }));
      const applied = first.fontPx >= 24; // Android layout body 16 px at font_scale 1
      const summary = Object.fromEntries(Object.entries(views).map(([k, v]) => [k, { ok: reflowOk(v), overflowX: v.overflowX, beyond: v.beyond.slice(0, 5), clipped: v.clipped.slice(0, 5), scrollers: v.scrollers }]));
      const details = { fontScaleBefore: font0, density, width: first.width, dpr: first.dpr, bodyFontPx: first.fontPx, views: summary };
      // The display size alone (narrower CSS viewport from the density) is measurable either way.
      const narrowed = density && first.width < 360;
      if (narrowed) record("M-narrow", "settings page at the largest Android display size (narrow viewport from the density): no horizontal scrolling, nothing clipped or past the screen, every tab visible",
        Object.values(views).every(reflowOk), details);
      else notTested("M-narrow", "settings page at the largest Android display size", `density not applied (width ${first.width} CSS px)`);
      if (!applied) notTested("M-scale", "settings page at the largest Android font size and display size: no horizontal scrolling, nothing clipped or past the screen, every tab visible",
        `font scale not applied by Firefox in the emulator (body ${first.fontPx}px, width ${first.width} CSS px, dpr ${first.dpr})`);
      else record("M-scale", "settings page at the largest Android font size and display size: no horizontal scrolling, nothing clipped or past the screen, every tab visible",
        Object.values(views).every(reflowOk), details);
    } finally {
      adb("shell", "settings", "put", "system", "font_scale", /^\d/.test(font0) ? font0 : "1.0");
      adb("shell", "wm", "density", "reset");
      // Wait until Firefox reports the original width again (the configuration change has
      // settled) before the next checks run, instead of a fixed pause.
      let restored = null;
      for (let i = 0; i < 60 && restored !== width0; i++) { await sleep(500); restored = await evalIn(ctx, `Promise.resolve(innerWidth)`).catch(() => null); }
      results.scaleRestore = { width0, restored };
      await reload();
    }
  }
}

// M-reveal (#152, #175): the Show/Hide icons of setup, password change, export and backup check at the largest font and display
// size. Each icon button is tapped through Android's own input (uiautomator node of the button's
// accessible name); the field must flip, the icon must stay inside the field, at least 48 px and
// right of the text area, with a 16 px icon. The vault exists in this run, so the setup form is shown
// in place for the measurement and hidden again. Synthetic text only.
const REVEAL_NAME = "Show/Hide icons (setup, password change, export, backup check) at the largest Android font and display size: real tap toggles, 48 px target, 16 px icon, no overlap with the text";
// Firefox in the emulator does not apply Android's font scale (M-scale NOT_TESTED, body 16 px), so
// M-reveal runs early (before the camera stages that can stall BiDi) with the page's body font set to
// 32 px, the size font_scale 2.0 gives; M-reveal-scale repeats it when the real scale is applied.
export async function revealChecks(h) {
  const { call, OUT, ctx, record } = h;
  const screenshot = async (context, name) => {
    try { const s = await call("browsingContext.captureScreenshot", { context }); writeFileSync(join(OUT, name), Buffer.from(s.data, "base64")); return true; } catch { return false; }
  };
  await call("browsingContext.navigate", { context: ctx, url: h.BASE + "options/options.html", wait: "complete" }).catch(() => {});
  for (let i = 0; i < 40; i++) { if (await h.evalIn(ctx, `Promise.resolve(document.body.dataset.state ?? null)`).catch(() => null)) break; await h.sleep(250); }
  try { await revealCheck(h, screenshot, "M-reveal", 32); }
  catch (e) { record("M-reveal", REVEAL_NAME + " (body font 32 px, simulated)", false, { error: e.message }); }
}
async function revealCheck({ evalIn, sleep, ctx, record, notTested, uiNodes, tapNode }, screenshot, id, simulatePx) {
  const show = await evalIn(ctx, `Promise.resolve(browser.i18n.getMessage("showPassword"))`);
  const measure = (form) => evalIn(ctx, `Promise.resolve([...document.getElementById(${JSON.stringify(form)}).querySelectorAll(".reveal-field")].map((w) => {
    const i = w.querySelector("input"), b = w.querySelector("button"), s = [...b.querySelectorAll("svg")].find((x) => getComputedStyle(x).display !== "none");
    const ir = i.getBoundingClientRect(), br = b.getBoundingClientRect(), sr = s.getBoundingClientRect(), cs = getComputedStyle(i);
    const textRight = ir.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
    return { name: i.name, type: i.type, label: b.getAttribute("aria-label"), icon: s.classList[0], fontPx: parseFloat(cs.fontSize),
      button: [Math.round(br.width), Math.round(br.height)], iconPx: [Math.round(sr.width), Math.round(sr.height)],
      noOverlap: textRight <= br.left + 0.5, inside: br.right <= ir.right + 0.5 && br.top >= ir.top - 0.5 && br.bottom <= ir.bottom + 0.5 };
  }))`);
  const forms = {};
  let touch = true;
  const bodyFont = await evalIn(ctx, `Promise.resolve((() => { const b = document.body, was = b.style.fontSize;
    if (${simulatePx ?? "null"}) b.style.fontSize = "${simulatePx}px"; return { was, px: parseFloat(getComputedStyle(b).fontSize) }; })())`);
  for (const form of ["setupForm", "changeForm", "exportForm", "restoreExportForm"]) {
    await evalIn(ctx, `Promise.resolve((() => {
      if (${JSON.stringify(form)} === "setupForm") { document.getElementById("lockedView").hidden = false; document.getElementById("setupForm").hidden = false; }
      else document.getElementById(${JSON.stringify(form)} === "changeForm" ? "tab-security" : "tab-vault").click();
      if (${JSON.stringify(form)} === "restoreExportForm") document.getElementById("restoreExportForm").hidden = false;
      for (const i of document.getElementById(${JSON.stringify(form)}).querySelectorAll(".reveal-field input")) i.value = "Synthetic-152-" + "W".repeat(40);
      return true; })())`);
    await sleep(400);
    const before = await measure(form), taps = [];
    for (let k = 0; k < before.length; k++) {
      await evalIn(ctx, `Promise.resolve((document.getElementById(${JSON.stringify(form)}).querySelectorAll(".reveal-field")[${k}].scrollIntoView({ block: "center" }), true))`);
      await sleep(600);
      const node = uiNodes().find((n) => (n.desc === show || n.text === show) && n.bounds);
      if (node) { tapNode(node); await sleep(600); taps.push("tap"); }
      else { touch = false; taps.push("no-node"); await evalIn(ctx, `Promise.resolve((document.getElementById(${JSON.stringify(form)}).querySelectorAll("button.reveal")[${k}].click(), true))`); }
    }
    const after = await measure(form);
    await screenshot(ctx, `${id.toLowerCase()}-${form.replace(/Form$/, "")}.png`);
    await evalIn(ctx, `Promise.resolve((() => { const f = document.getElementById(${JSON.stringify(form)});
      for (const b of f.querySelectorAll("button.reveal")) if (b.previousElementSibling.type === "text") b.click();
      for (const i of f.querySelectorAll(".reveal-field input")) i.value = "";
      if (${JSON.stringify(form)} === "setupForm") { f.hidden = true; document.getElementById("lockedView").hidden = true; }
      if (${JSON.stringify(form)} === "restoreExportForm") f.hidden = true;
      return true; })())`);
    forms[form] = { before, after, taps };
  }
  const fieldOk = (m, type, icon) => m.type === type && m.icon === icon && m.button[0] >= 48 && m.button[1] >= 48 &&
    m.iconPx.every((x) => x >= 15 && x <= 17) && m.noOverlap && m.inside;
  const ok = Object.entries(forms).every(([k, f]) => f.before.length === { setupForm: 2, changeForm: 3, exportForm: 3, restoreExportForm: 2 }[k] && f.before.every((m) => fieldOk(m, "password", "eye")) && f.after.every((m) => fieldOk(m, "text", "eye-off")));
  const state = await evalIn(ctx, `Promise.resolve((() => { document.body.style.fontSize = ${JSON.stringify(bodyFont.was)}; return document.body.dataset.state ?? null; })())`);
  record(id, REVEAL_NAME + (simulatePx ? ` (body font ${simulatePx} px, simulated)` : ""), ok, { state, bodyFontPx: bodyFont.px, simulated: !!simulatePx, touch, forms });
  if (touch) record(`${id}-touch`, "real tap on each Show/Hide icon reveals its field (setup, password change, export, backup check)",
    Object.values(forms).every((f) => f.after.every((m) => m.type === "text")), { taps: Object.fromEntries(Object.entries(forms).map(([k, f]) => [k, f.taps])) });
  else notTested(`${id}-touch`, "real tap on the Show/Hide icon", "the button was not found in the uiautomator tree; toggled by script click instead");
}

// M-ime (#175): the password fields with Android's keyboard open. Real taps through adb (page coordinates from
// mozInnerScreenX/Y): the eye button keeps keyboard, focus and text; Enter on the keyboard with a short password
// shows the message above the keyboard. Without a detected keyboard the check is NOT_TESTED, never PASS.
export async function keyboardChecks({ call, evalIn, record, notTested, adb, sleep, shot, uiNodes, tapNode, BASE, ctx: from, password }) {
  const NAME = "password fields with the on-screen keyboard open: a real tap on Show/Hide keeps keyboard, focus and text; the field, its button and the message stay above the keyboard";
  // Run 51832483630: the home screen lay over the tab and the taps hit it. As in scan-routes.mjs: a new tab from the
  // extension, then the home screen's card of the most recent tab. No tap unless the page is seen on the screen.
  const tree = async () => (await call("browsingContext.getTree", {})).contexts, known = (await tree()).map((c) => c.context);
  await evalIn(from, `browser.tabs.create({ url: browser.runtime.getURL("popup/popup.html"), active: true }).then(() => true)`);
  let ctx = null;
  for (let i = 0; i < 40 && !ctx; i++) { await sleep(250); ctx = (await tree()).find((c) => !known.includes(c.context) && c.url.endsWith("/popup/popup.html"))?.context ?? null; }
  if (!ctx) { notTested("M-ime", NAME, "the new tab did not appear"); return; }
  await sleep(1500);
  const seen = () => uiNodes().some((n) => n.text === "Unlock" || n.desc === "Unlock");
  let front = seen();
  if (!front) { const card = uiNodes().find((n) => n.text === "Compact TOTP Authenticator" && n.bounds); if (card) { tapNode(card); await sleep(2000); front = seen(); } }
  if (!front) { shot("ime-no-page"); notTested("M-ime", NAME, "the CTA tab could not be brought to the front"); await call("browsingContext.close", { context: ctx }).catch(() => {}); return; }
  const page = (src) => evalIn(ctx, `(async () => { ${src} })()`);
  const imeShown = () => /mInputShown=true/.test(adb("shell", "dumpsys", "input_method"));
  const view = (sel) => page(`const i = document.querySelector(${JSON.stringify(sel)}), b = i.nextElementSibling, v = visualViewport, box = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, above: r.top >= v.offsetTop - 0.5 && r.bottom <= v.offsetTop + v.height + 0.5 }; };
    const err = [...document.querySelectorAll(".field-error")][0];
    return { type: i.type, focused: document.activeElement === i, length: i.value.length, field: box(i), eye: b ? box(b) : null, error: err ? { text: err.textContent, ...box(err) } : null, viewport: [innerWidth, innerHeight, Math.round(v.height)],
      screen: [mozInnerScreenX, mozInnerScreenY, devicePixelRatio, v.offsetLeft, v.offsetTop, v.scale] };`);
  const tap = async (sel, part) => { const s = await view(sel), r = s[part], [sx, sy, dpr, ox, oy, z] = s.screen;
    const at = [(sx + (r.x + r.w / 2 - ox) * z) * dpr, (sy + (r.y + r.h / 2 - oy) * z) * dpr].map((n) => String(Math.round(n)));
    adb("shell", "input", "tap", ...at); await sleep(1500); return at; };
  const hardBefore = adb("shell", "settings", "get", "secure", "show_ime_with_hard_keyboard");
  adb("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", "1");
  const run = async (sel, label) => {
    const taps = [await tap(sel, "field")];
    const open = imeShown(), before = await view(sel); shot(`ime-${label}-open`);
    if (!open || !before.focused) return { label, open, before, taps };
    taps.push(await tap(sel, "eye"));
    const after = await view(sel), stillOpen = imeShown(); shot(`ime-${label}-shown`);
    return { label, open, before, taps, after, stillOpen, ok: before.type === "password" && before.field.above && before.eye.above && after.type === "text" && after.focused && after.length === before.length && stillOpen && after.field.above };
  };
  try {
    await page(`document.getElementById("password").value = "Synthetic-175"; return true;`);
    const popup = await run("#password", "popup");
    await page(`return (await browser.runtime.sendMessage({ cmd: "unlock", password: ${JSON.stringify(password)} })).ok;`);
    await call("browsingContext.navigate", { context: ctx, url: BASE + "options/options.html#vault", wait: "complete" });
    for (let i = 0; i < 40 && !(await page(`return document.body.dataset.state === "unlocked";`)); i++) await sleep(250);
    await page(`document.getElementById("tab-vault").click(); const e = document.getElementById("exportForm").elements; e.exportPassword.value = e.confirm.value = "eleven chrs"; e.password.value = "Synthetic-175"; e.exportPassword.scrollIntoView({ block: "center" }); return true;`);
    await sleep(500);
    const sel = '#exportForm input[name="exportPassword"]', exp = await run(sel, "export");
    let sent = null;
    if (exp.ok) { adb("shell", "input", "keyevent", "KEYCODE_ENTER"); await sleep(2500); sent = { ...(await view(sel)), ime: imeShown() }; shot("ime-export-error"); }
    if (!popup.open || !exp.open || !popup.before.focused || !exp.before.focused) { notTested("M-ime", NAME, `keyboard or focus not reached by the tap: ${JSON.stringify({ popup, exp }).slice(0, 1500)}`); return; }
    record("M-ime", NAME, popup.ok && exp.ok === true && !!sent?.error?.above && sent.focused && sent.length === 11 && sent.ime, { popup, export: exp, afterEnter: sent });
    // Editing an entry with the keyboard open: a refused name is explained above the keyboard; after saving, the
    // result stands in the entry's row, in view.
    const EDIT = "editing an entry with the on-screen keyboard open: a refused name is explained at the field above the keyboard; the saved result is shown in the entry's row, in view", nameSel = '#accountForm input[name="name"]';
    const kept = await page(`document.getElementById("tab-entries").click(); const row = document.querySelector("#accounts tbody tr"); row.querySelectorAll("button")[3].click();
      const f = document.getElementById("accountForm").elements.name, old = f.value; f.value = "   "; f.scrollIntoView({ block: "center" }); return { old, id: row.dataset.id };`);
    await sleep(500);
    await tap(nameSel, "field");
    const open = imeShown(), focused = (await view(nameSel)).focused;
    if (!open || !focused) { notTested("M-edit", EDIT, `keyboard or focus not reached by the tap: ${JSON.stringify({ open, focused })}`); return; }
    adb("shell", "input", "keyevent", "KEYCODE_ENTER"); await sleep(1500);
    const refused = { ...(await view(nameSel)), ime: imeShown() }; shot("ime-edit-error");
    await page(`document.getElementById("accountForm").elements.name.value = ${JSON.stringify(kept.old)}; return true;`);
    adb("shell", "input", "keyevent", "KEYCODE_ENTER"); await sleep(2500);
    const saved = await page(`const td = document.querySelector('#accounts tr[data-id="${kept.id}"] td.name'), r = td.getBoundingClientRect(), v = visualViewport;
      return { note: td.dataset.note ?? "", inView: r.top >= v.offsetTop - 0.5 && r.bottom <= v.offsetTop + v.height + 0.5, focus: td.parentElement.contains(document.activeElement), announced: document.getElementById("listStatus").textContent };`);
    shot("ime-edit-saved");
    record("M-edit", EDIT, !!refused.error?.above && refused.focused && refused.ime && !!saved.note && saved.inView && saved.focus && saved.announced === saved.note, { refused, saved });
  } finally {
    if (hardBefore === "null") adb("shell", "settings", "delete", "secure", "show_ime_with_hard_keyboard"); else adb("shell", "settings", "put", "secure", "show_ime_with_hard_keyboard", hardBefore);
    if (imeShown()) { adb("shell", "input", "keyevent", "KEYCODE_BACK"); await sleep(800); }
    await call("browsingContext.close", { context: ctx }).catch(() => {});
  }
}

// Q-nolog: none of the synthetic secrets in the logs or the results (run at the end).
export function noSecretsIn(texts, secrets) {
  return secrets.filter((s) => texts.some((t) => t.includes(s))).length;
}
