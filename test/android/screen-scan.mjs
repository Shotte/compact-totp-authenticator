// Screen-region QR scan on Firefox for Android with a real tap (1.1). A local page with a
// synthetic QR code is served to the emulator (host 10.0.2.2); the test opens CTA's popup
// overlay on it through the browser menu, taps "Scan QR code" and then "Capture a screen region"
// in CTA's choice (Android always asks first, device test 2026-12-01),
// and checks that the background captured the tab (activeTab of the real gesture), the options
// page shows the capture overlay, "Scan whole capture" decodes it and the masked preview opens.
// Synthetic data only; the capture never leaves page memory.
import { createServer } from "node:http";
import { createRequire } from "node:module";

const qrcode = createRequire(import.meta.url)("qrcode-generator");
export const SCAN_PAGE_PORT = 8765;
export const SCAN_PAGE_URL = `http://10.0.2.2:${SCAN_PAGE_PORT}/qr.html`; // the host as seen from the emulator
export const OTHER_PAGE_URL = `http://10.0.2.2:${SCAN_PAGE_PORT}/other.html`; // page B: another synthetic code, must never be captured

// Serves two pages with a large synthetic QR code each (GIF data URL, no external resources):
// /qr.html (the scan page) and /other.html (page B of the recapture safety check, its own code).
function codePage(text) {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Synthetic QR</title>
<body style="margin:0;background:#fff;display:flex;justify-content:center;padding-top:40px"><img alt="synthetic QR" src="${q.createDataURL(8, 4)}" style="width:300px;image-rendering:pixelated"></body>`;
}
export function startScanPage(secret) {
  const pages = { "/qr.html": codePage(`otpauth://totp/Screen%20Scan:android%40example.test?secret=${secret}&issuer=Screen%20Scan`),
    "/other.html": codePage("otpauth://totp/Other%20Page:b%40example.test?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXQ&issuer=Other%20Page") };
  const server = createServer((req, res) => {
    if (!pages[req.url]) { res.statusCode = 404; res.end(); return; }
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.end(pages[req.url]);
  });
  return new Promise((resolve) => server.listen(SCAN_PAGE_PORT, "0.0.0.0", () => resolve(server)));
}

export async function screenScanCheck(h) {
  const { call, evalIn, record, notTested, info, sleep, uiNodes, tapNode, shot, ctx, BASE } = h;
  const scanBtn = uiNodes().find((n) => n.text === "Scan QR code" || n.desc === "Scan QR code");
  if (!scanBtn) { notTested("S-capture", "screen-region scan from the real overlay", "scan button not found in the overlay"); return; }
  const before = new Set((await call("browsingContext.getTree", {})).contexts.map((c) => c.context));
  tapNode(scanBtn);
  await sleep(1500);
  const card = uiNodes().find((n) => (n.text === "Capture a screen region" || n.desc === "Capture a screen region") && n.bounds);
  if (!card) { shot("screen-scan-no-card"); notTested("S-capture", "screen-region scan from the real overlay", "\"Capture a screen region\" not found in CTA's choice"); return; }
  tapNode(card);
  let page = null;
  for (let i = 0; i < 40 && !page; i++) {
    await sleep(250);
    page = (await call("browsingContext.getTree", {})).contexts.find((c) => !before.has(c.context) && c.url.startsWith(BASE + "options/options.html"))?.context ?? null;
  }
  if (!page) {
    // The popup may report a refusal instead (e.g. no capture API or no grant): record it.
    const msg = uiNodes().map((n) => n.text).find((t) => /cannot be captured|does not offer screen capture|kann nicht erfasst|bietet keinen/i.test(t)) ?? null;
    shot("screen-scan-no-page");
    info("S-capture-refused", "screen capture from the overlay did not open the capture page", { popupMessage: msg });
    notTested("S-capture", "screen-region scan from the real overlay", msg ? `refused by the browser: ${msg}` : "no capture page opened");
    return;
  }
  let overlay = null;
  for (let i = 0; i < 40; i++) {
    overlay = await evalIn(page, `Promise.resolve({ shown: !document.getElementById("captureOverlay").hidden, width: document.getElementById("captureImage").naturalWidth, height: document.getElementById("captureImage").naturalHeight, status: document.getElementById("qrStatus").textContent, state: document.body.dataset.state ?? null })`).catch(() => null);
    if (overlay?.shown && overlay.width) break;
    await sleep(250);
  }
  shot("screen-scan-overlay");
  if (!overlay?.shown) { record("S-capture", "screen-region scan from the real overlay: capture page shows the frozen capture", false, overlay ?? {}); return; }
  // S-fit (device test 1.0.0.3, G-6a: the lower part of the capture was out of reach): the whole
  // capture is visible below the compact toolbar, without scrolling; the touch hint is shown.
  const fit = await evalIn(page, `Promise.resolve((() => { const r = document.getElementById("captureImage").getBoundingClientRect(), bar = document.querySelector(".capture-bar").getBoundingClientRect();
    return { viewport: [innerWidth, innerHeight], bar: Math.round(bar.height), image: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      wholeVisible: r.top >= bar.bottom - 1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1, overflowX: document.documentElement.scrollWidth > innerWidth,
      touchHint: getComputedStyle(document.getElementById("captureHintTouch")).display !== "none" && getComputedStyle(document.getElementById("captureHint")).display === "none" }; })())`);
  record("S-fit", "capture view on Android: the whole capture visible below a compact toolbar (no panning needed), touch hint shown, no horizontal scrolling",
    fit.wholeVisible && fit.touchHint && !fit.overflowX && fit.bar <= fit.viewport[1] * 0.25, fit);
  // S-gesture (owner's mapping): one finger selects, a second finger drops the unfinished selection
  // (nothing scanned), two fingers pinch-zoom the capture, "Reset view" restores the fitted view.
  // Touch pointer events with their own pointerIds, dispatched in the real extension page.
  const g = await evalIn(page, `(async () => { const img = document.getElementById("captureImage"), $ = (id) => document.getElementById(id);
    const r0 = img.getBoundingClientRect(), at = (fx, fy) => ({ x: r0.left + fx * r0.width, y: r0.top + fy * r0.height });
    const send = (type, id, p) => (type === "pointerdown" ? document.elementFromPoint(p.x, p.y) ?? img : window).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: "touch", isPrimary: id === 1, clientX: p.x, clientY: p.y }));
    send("pointerdown", 1, at(.2, .2)); send("pointermove", 1, at(.5, .5)); const drawing = !$("captureSelection").hidden;
    send("pointerdown", 2, at(.7, .7)); const dropped = $("captureSelection").hidden;
    send("pointerup", 2, at(.7, .7)); send("pointermove", 1, at(.6, .6)); send("pointerup", 1, at(.6, .6));
    const noSelection = $("captureSelection").hidden && $("captureScan").disabled;
    const c = at(.5, .5); send("pointerdown", 1, { x: c.x - 30, y: c.y }); send("pointerdown", 2, { x: c.x + 30, y: c.y });
    send("pointermove", 1, { x: c.x - 60, y: c.y }); send("pointermove", 2, { x: c.x + 60, y: c.y }); send("pointerup", 1, c); send("pointerup", 2, c);
    const zoom = img.getBoundingClientRect().width / r0.width, resetShown = !$("captureReset").hidden;
    $("captureReset").click(); const back = Math.abs(img.getBoundingClientRect().width - r0.width) < 1 && Math.abs(img.getBoundingClientRect().left - r0.left) < 1;
    return { drawing, dropped, noSelection, zoom: Math.round(zoom * 100) / 100, resetShown, back, stillOpen: !$("captureOverlay").hidden, touchAction: getComputedStyle($("captureStage")).touchAction }; })()`);
  record("S-gesture", "capture view gestures: one finger selects, a second finger drops the unfinished selection without scanning, two-finger pinch zooms, Reset view restores; browser gestures off (touch-action none)",
    g.drawing && g.dropped && g.noSelection && g.zoom >= 1.9 && g.resetShown && g.back && g.stillOpen && g.touchAction === "none", g);
  await evalIn(page, `Promise.resolve(document.getElementById("captureWhole").click()).then(() => true)`);
  let preview = null;
  for (let i = 0; i < 20; i++) {
    preview = await evalIn(page, `Promise.resolve({ preview: !document.getElementById("qrPreview").hidden, name: document.getElementById("qrName").value, masked: !/[A-Z2-7]{4}/.test(document.getElementById("qrSecretValue").textContent), overlayHidden: document.getElementById("captureOverlay").hidden, imageGone: !document.getElementById("captureImage").getAttribute("src") })`);
    if (preview.preview) break;
    await sleep(250);
  }
  shot("screen-scan-preview");
  record("S-capture", "screen-region scan on Firefox for Android from the real overlay tap: tab captured (activeTab), frozen capture shown, decoded offline, masked preview, capture removed from the page",
    overlay.width > 0 && preview.preview && preview.name === "Screen Scan (android@example.test)" && preview.masked && preview.overlayHidden && preview.imageGone,
    { capture: { width: overlay.width, height: overlay.height }, preview });
  await evalIn(page, `Promise.resolve(document.getElementById("qrCancel").click()).then(() => true)`).catch(() => {});
  await repeatChecks({ ...h, page });
  await evalIn(ctx, `browser.storage.local.get("settings").then(({ settings }) => browser.storage.local.set({ settings: { ...(settings ?? {}), scanMethod: "auto" } })).then(() => true)`).catch(() => {});
}

// Device test 1.0.0.4 (findings A, B and duplicates): another screen region from the options page
// without the web page's menu; a selection without a code answers inside the capture view; the same
// code scanned again is shown as already stored and is not added twice; an options page without a
// web page explains the way instead of capturing anything.
async function repeatChecks({ call, evalIn, record, sleep, shot, BASE, page, screenSecret }) {
  const waitFor = async (ctxId, expr, n = 60) => { for (let i = 0; i < n; i++) { const v = await evalIn(ctxId, `Promise.resolve(${expr})`).catch(() => null); if (v) return v; await sleep(250); } return null; };
  const overlayUp = `!document.getElementById("captureOverlay").hidden && document.getElementById("captureImage").naturalWidth > 0`;
  const count = () => evalIn(page, `browser.runtime.sendMessage({ cmd: "listAccounts" }).then((r) => r.result.accounts.filter((a) => a.name === "Screen Scan (android@example.test)").length)`);
  const recapture = async () => { await evalIn(page, `Promise.resolve(document.getElementById("qrScreen").click()).then(() => true)`); return waitFor(page, overlayUp); };
  const card = await evalIn(page, `Promise.resolve({ visible: !document.getElementById("qrScreen").hidden && document.getElementById("qrScreen").offsetParent !== null, state: document.getElementById("qrScreenState").textContent })`);
  const again = await recapture();
  shot("screen-scan-recapture");
  const back = await evalIn(page, `Promise.resolve({ visible: document.visibilityState, status: document.getElementById("qrStatus").textContent })`).catch(() => ({}));
  record("S-recapture", "options page on Android keeps \"Capture a screen region\"; it captures the same web page again (its activeTab grant), returns to the options page and shows the capture view",
    card.visible && !!again && back.visible === "visible", { card, overlay: !!again, page: back });
  if (!again) return;
  // S-miss: a selection on the white area below the code, then "Scan selection".
  const miss = await evalIn(page, `(async () => { const img = document.getElementById("captureImage"), $ = (id) => document.getElementById(id), r = img.getBoundingClientRect();
    const at = (fx, fy) => ({ bubbles: true, cancelable: true, pointerId: 1, pointerType: "touch", isPrimary: true, clientX: r.left + fx * r.width, clientY: r.top + fy * r.height });
    img.dispatchEvent(new PointerEvent("pointerdown", at(.15, .75))); window.dispatchEvent(new PointerEvent("pointermove", at(.6, .95))); window.dispatchEvent(new PointerEvent("pointerup", at(.6, .95)));
    $("captureScan").click();
    for (let i = 0; i < 40 && $("captureStatus").dataset.kind !== "error"; i++) await new Promise((res) => setTimeout(res, 250));
    const s = $("captureStatus"), b = s.getBoundingClientRect(), top = document.elementFromPoint(b.left + 4, b.top + 4);
    return { kind: s.dataset.kind ?? null, text: s.textContent, visible: top === s || s.contains(top), overlayOpen: !$("captureOverlay").hidden, scanUsable: !$("captureWhole").disabled }; })()`);
  shot("screen-scan-miss");
  record("S-miss", "a selection without a code answers inside the capture view (\"no QR code in the selection\"), the view stays open and usable",
    miss.kind === "error" && /QR/.test(miss.text) && miss.visible && miss.overlayOpen && miss.scanUsable, miss);
  // Scan the whole capture, add the account; then capture again: the preview says it is stored.
  const n0 = await count();
  await evalIn(page, `Promise.resolve(document.getElementById("captureWhole").click()).then(() => true)`);
  await waitFor(page, `!document.getElementById("qrPreview").hidden`);
  const fresh = await evalIn(page, `Promise.resolve({ duplicate: !document.getElementById("qrDuplicate").hidden, addEnabled: !document.getElementById("qrAdd").disabled })`);
  await evalIn(page, `Promise.resolve(document.getElementById("qrAdd").click()).then(() => true)`);
  await waitFor(page, `document.getElementById("qrPreview").hidden`);
  const n1 = await count();
  const third = await recapture();
  if (third) await evalIn(page, `Promise.resolve(document.getElementById("captureWhole").click()).then(() => true)`);
  const dup = third ? await waitFor(page, `!document.getElementById("qrPreview").hidden && !document.getElementById("qrDuplicate").hidden && { text: document.getElementById("qrDuplicate").textContent, addDisabled: document.getElementById("qrAdd").disabled }`) : null;
  shot("screen-scan-duplicate");
  // A click on the (disabled) button and a direct save attempt with the same configuration: nothing written.
  await evalIn(page, `Promise.resolve(document.getElementById("qrAdd").click()).then(() => true)`).catch(() => {});
  const direct = await evalIn(page, `browser.runtime.sendMessage({ cmd: "listAccounts" }).then((l) => browser.runtime.sendMessage({ cmd: "addAccount", revision: l.result.revision, account: { name: "Screen Scan again", secret: ${JSON.stringify(screenSecret)} } })).then((r) => r.ok ? "stored" : r.reason ?? r.error)`).catch((e) => e.message);
  const n2 = await count();
  record("S-duplicate", "the same code scanned again: the preview says it is already stored (by name, no secret) and \"Add account\" is off; no second entry, not even by a direct save",
    !fresh.duplicate && fresh.addEnabled && n1 === n0 + 1 && !!dup && dup.addDisabled && /Screen Scan/.test(dup.text) && n2 === n1, { before: n0, afterAdd: n1, afterRepeat: n2, firstPreview: fresh, duplicatePreview: dup, directSave: direct });
  await evalIn(page, `Promise.resolve(document.getElementById("qrCancel").click()).then(() => true)`).catch(() => {});
  // Owner's safety check (2026-12-02): the source tab navigated to page B, then closed. The card must
  // not capture page B (address check, not the tab id alone) and must explain the way back.
  const src = (await call("browsingContext.getTree", {})).contexts.find((c) => c.url === SCAN_PAGE_URL)?.context ?? null;
  const tryCard = async () => {
    await call("browsingContext.activate", { context: page }).catch(() => {});
    await evalIn(page, `Promise.resolve((() => { const s = document.getElementById("qrStatus"); s.textContent = ""; delete s.dataset.kind; document.getElementById("qrScreen").click(); return true; })())`);
    return waitFor(page, `document.getElementById("qrStatus").dataset.kind === "error" && { text: document.getElementById("qrStatus").textContent, back: !document.getElementById("scanBackRow").hidden,
      overlay: !document.getElementById("captureOverlay").hidden, image: !!document.getElementById("captureImage").getAttribute("src"), preview: !document.getElementById("qrPreview").hidden, previewName: document.getElementById("qrName").value }`, 60);
  };
  if (!src) record("S-navigated", "recapture after the source tab navigated to another page", false, { error: "source tab not found" });
  else {
    await call("browsingContext.navigate", { context: src, url: OTHER_PAGE_URL, wait: "complete" });
    const nav = await tryCard();
    shot("screen-scan-navigated");
    // The recovery action switches to the tab (page B now); nothing is captured.
    const backTap = nav?.back ? await evalIn(page, `Promise.resolve(document.getElementById("scanBackToPage").click()).then(() => true)`).catch(() => false) : false;
    await sleep(800);
    const tree = (await call("browsingContext.getTree", {})).contexts.map((c) => c.url);
    record("S-navigated", "source tab navigated to page B: no capture of page B (address check), an explanation and \"Go to the web page\"",
      !!nav && !nav.overlay && !nav.image && !nav.preview && !/Other Page/.test(nav.previewName) && /cannot be captured again|nicht erneut erfasst/.test(nav.text) && nav.back && backTap === true,
      { result: nav, recoveryTapped: backTap, pageBOpen: tree.includes(OTHER_PAGE_URL) });
    await call("browsingContext.close", { context: src });
    await sleep(500);
    const closed = await tryCard();
    shot("screen-scan-closed");
    record("S-closed", "source tab closed: nothing captured, an explanation how to start on a web page",
      !!closed && !closed.overlay && !closed.image && !closed.preview && /open CTA on the web page|CTA auf der Webseite/.test(closed.text) && !closed.back, closed ?? {});
  }
  // S-nosource: an options page that was not opened from a web page; nothing is captured.
  const lone = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: lone, url: BASE + "options/options.html", wait: "complete" });
  await waitFor(lone, `document.body.dataset.state === "unlocked"`);
  await evalIn(lone, `Promise.resolve(document.getElementById("qrScreen").click()).then(() => true)`);
  const ns = await waitFor(lone, `document.getElementById("qrStatus").dataset.kind === "error" && { text: document.getElementById("qrStatus").textContent, overlay: !document.getElementById("captureOverlay").hidden }`, 40);
  shot("screen-scan-nosource");
  record("S-nosource", "options page without a source web page: \"Capture a screen region\" explains how to start it on the web page; nothing is captured",
    !!ns && !ns.overlay && /web page|Webseite/.test(ns.text), ns ?? {});
  await call("browsingContext.close", { context: lone }).catch(() => {});
}
