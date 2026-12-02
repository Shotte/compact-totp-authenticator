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

// Serves one page: a large synthetic QR code (GIF data URL, no external resources).
export function startScanPage(secret) {
  const q = qrcode(0, "M");
  q.addData(`otpauth://totp/Screen%20Scan:android%40example.test?secret=${secret}&issuer=Screen%20Scan`);
  q.make();
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Synthetic QR</title>
<body style="margin:0;background:#fff;display:flex;justify-content:center;padding-top:40px"><img alt="synthetic QR" src="${q.createDataURL(8, 4)}" style="width:300px;image-rendering:pixelated"></body>`;
  const server = createServer((req, res) => {
    if (req.url !== "/qr.html") { res.statusCode = 404; res.end(); return; }
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.end(html);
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
  await evalIn(ctx, `browser.storage.local.get("settings").then(({ settings }) => browser.storage.local.set({ settings: { ...(settings ?? {}), scanMethod: "auto" } })).then(() => true)`).catch(() => {});
}
