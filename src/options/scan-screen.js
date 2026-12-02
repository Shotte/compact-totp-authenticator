// Screen-region QR scanning (1.1). The background captured the visible area of the user's tab
// (activeTab, popup gesture) and hands the image out once. This shows it full-page like a
// snipping tool: drag a rectangle (pointer or touch), or scan the whole capture; Escape or
// Cancel ends it. The selection is kept in pixels of the capture (zoom, pan and HiDPI
// independent) and decoded offline. The image is removed from the page when the overlay closes.
// Touch (device test 1.0.0.3, owner's gesture mapping): one finger draws the selection, two
// fingers pan and pinch-zoom the captured image (never the web page: only captured pixels are
// there); a second finger cancels an unfinished selection and restores the previous one.
// "Reset view" returns to the fitted view. On Android the capture is fitted to the free area.
import { luminance, decodeQrPixels, searchQr, selectionAttempts, qrAttempts } from "../lib/qr.js";
import { selectionToImage, pinchView } from "../lib/scan.js";

const $ = (id) => document.getElementById(id);

// Resolves with the decoded text, or null when the user cancels.
// onMiss(): called when a selection holds no QR code (the overlay stays for another try).
// t(key): localized text. Every scan click shows its result in the capture view itself (device test
// 1.0.0.4: a miss was only reported on the page below the full-screen view and looked ignored).
export function runScreenScan({ image, read, onMiss, t = (k) => k }) {
  return new Promise((resolve) => {
    const overlay = $("captureOverlay"), stage = $("captureStage"), viewEl = $("captureView"), img = $("captureImage"), box = $("captureSelection");
    const scanBtn = $("captureScan"), wholeBtn = $("captureWhole"), resetBtn = $("captureReset"), note = $("captureStatus");
    const android = document.documentElement.dataset.platform === "android";
    let busy = false, done = false;
    const say = (key, kind) => { note.textContent = key ? t(key) : ""; if (kind) note.dataset.kind = kind; else delete note.dataset.kind; };
    const natural = () => ({ width: img.naturalWidth, height: img.naturalHeight });
    let sel = null, start = null, before = null; // selection in capture pixels; drag start; selection before this drag
    let view = null, home = null, gesture = null; // { s, x, y } in stage coordinates; two-finger gesture state
    const pointers = new Map(); // touch pointers by pointerId (stage coordinates)
    let afterGesture = false; // after a two-finger gesture, no selection until every finger is up

    const at = (ev) => { const r = stage.getBoundingClientRect(); return { x: ev.clientX - r.left + stage.scrollLeft, y: ev.clientY - r.top + stage.scrollTop }; };
    // Client point to capture pixels, through every CSS scale and transform of the image.
    const toImage = (ev) => { const r = img.getBoundingClientRect(), n = natural(); return { x: (ev.clientX - r.left) * n.width / r.width, y: (ev.clientY - r.top) * n.height / r.height }; };
    const region = () => sel && selectionToImage(sel, natural(), natural());
    const draw = () => {
      if (!sel) { box.hidden = true; scanBtn.disabled = true; return; }
      const k = img.clientWidth / img.naturalWidth; // capture pixels to untransformed layout pixels
      const x = Math.min(sel.x, sel.x + sel.width), y = Math.min(sel.y, sel.y + sel.height);
      Object.assign(box.style, { left: `${x * k}px`, top: `${y * k}px`, width: `${Math.abs(sel.width) * k}px`, height: `${Math.abs(sel.height) * k}px`, borderWidth: `${2 / (view?.s ?? 1)}px` });
      box.hidden = false;
      scanBtn.disabled = busy || !region();
    };
    const applyView = () => {
      viewEl.style.transform = view && home ? `translate(${view.x - home.x}px, ${view.y - home.y}px) scale(${view.s})` : "";
      resetBtn.hidden = !view || !home || (view.s === 1 && view.x === home.x && view.y === home.y);
      draw();
    };
    // Android: fit the whole capture into the free area; the fitted view is the home view.
    const layout = () => {
      if (android && img.naturalWidth) {
        const k = Math.min(1, (stage.clientWidth - 8) / img.naturalWidth, (stage.clientHeight - 8) / img.naturalHeight);
        Object.assign(img.style, { width: `${Math.floor(img.naturalWidth * k)}px`, height: `${Math.floor(img.naturalHeight * k)}px` });
      }
      viewEl.style.transform = "";
      home = { s: 1, x: viewEl.offsetLeft, y: viewEl.offsetTop };
      view = { ...home };
      applyView();
    };
    const bounds = () => ({ stage: { width: stage.clientWidth, height: stage.clientHeight }, image: { width: img.clientWidth, height: img.clientHeight } });

    // Capture pixels of the region (the whole capture without one), as luminance. A selection is read
    // with the selection ladder, the whole capture like a picked image (qrAttempts). A very small
    // selection is also tried enlarged (nearest neighbour), as before.
    const decode = (r0) => {
      const r = r0 ?? { x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight };
      const canvas = new OffscreenCanvas(r.width, r.height);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, r.x, r.y, r.width, r.height, 0, 0, r.width, r.height);
      const data = ctx.getImageData(0, 0, r.width, r.height);
      const lum = luminance(data.data);
      try {
        let text = searchQr(read, lum, r.width, r.height, r0 ? selectionAttempts(r.width, r.height) : qrAttempts(r.width, r.height));
        const up = Math.min(3, Math.floor(400 / Math.max(r.width, r.height)));
        if (!text && r0 && up > 1) {
          const big = new OffscreenCanvas(r.width * up, r.height * up), bctx = big.getContext("2d", { willReadFrequently: true });
          bctx.imageSmoothingEnabled = false;
          bctx.drawImage(img, r.x, r.y, r.width, r.height, 0, 0, big.width, big.height);
          const bd = bctx.getImageData(0, 0, big.width, big.height);
          text = decodeQrPixels(read, bd.data, big.width, big.height);
          bd.data.fill(0);
          big.width = big.height = 1;
        }
        return text;
      } finally { data.data.fill(0); lum.fill(0); canvas.width = canvas.height = 1; }
    };
    const finish = (text) => {
      if (done) return;
      done = true;
      say(null);
      wholeBtn.disabled = false; scanBtn.disabled = true; // the next capture starts clean
      overlay.hidden = true;
      img.removeAttribute("src"); // the capture leaves the page
      img.removeAttribute("style");
      viewEl.style.transform = "";
      box.hidden = true;
      resetBtn.hidden = true;
      overlay.removeEventListener("keydown", onKey);
      stage.removeEventListener("pointerdown", onDown);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      removeEventListener("resize", layout);
      scanBtn.onclick = $("captureWhole").onclick = $("captureCancel").onclick = resetBtn.onclick = img.onload = null;
      resolve(text);
    };
    // One scan at a time; the click always shows "reading", then the preview or the miss message.
    const attempt = async (r) => {
      if (busy || done) return;
      busy = true;
      scanBtn.disabled = wholeBtn.disabled = true;
      say("scanCaptureReading", "progress");
      await new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0))); // paint the state first
      let text = null;
      try { text = decode(r); } catch { text = null; }
      busy = false;
      if (done) return;
      wholeBtn.disabled = false;
      draw();
      if (text) { finish(text); return; }
      say("scanNoQrInSelection", "error");
      onMiss?.();
    };

    const onDown = (ev) => {
      if (ev.target.closest("button")) return; // "Reset view" is a button on the stage
      if (ev.pointerType !== "touch") { // mouse and pen: select on the image, as before
        if (ev.target !== img || ev.button > 0) return;
        ev.preventDefault(); before = sel; start = toImage(ev); sel = { ...start, width: 0, height: 0 }; draw(); return;
      }
      ev.preventDefault();
      pointers.set(ev.pointerId, at(ev));
      if (pointers.size === 1 && !afterGesture) { before = sel; start = toImage(ev); sel = { ...start, width: 0, height: 0 }; draw(); }
      else if (pointers.size === 2) {
        if (start) { start = null; sel = before; draw(); } // second finger: the unfinished selection is dropped
        afterGesture = true;
        gesture = { view: { ...view }, from: [...pointers.values()].map((p) => ({ ...p })) };
      }
    };
    const onMove = (ev) => {
      if (ev.pointerType === "touch" && pointers.has(ev.pointerId)) {
        pointers.set(ev.pointerId, at(ev));
        if (gesture && pointers.size >= 2) {
          const ids = [...pointers.keys()].slice(0, 2);
          view = pinchView(gesture.view, gesture.from, ids.map((id) => pointers.get(id)), bounds());
          applyView();
          return;
        }
      }
      if (!start) return;
      const p = toImage(ev);
      sel = { x: start.x, y: start.y, width: p.x - start.x, height: p.y - start.y };
      draw();
    };
    const onUp = (ev) => {
      if (ev.pointerType === "touch") {
        pointers.delete(ev.pointerId);
        if (pointers.size < 2 && gesture) gesture = null;
        if (pointers.size === 0) afterGesture = false;
        if (ev.type === "pointercancel" && start) { sel = before; draw(); }
      }
      start = null;
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); finish(null); }
      else if (ev.key === "Enter" && ev.target.tagName !== "BUTTON") { ev.preventDefault(); attempt(region() ?? undefined); }
    };
    img.ondragstart = (ev) => ev.preventDefault(); // images are draggable by default: a drag would cancel the selection
    img.onload = () => { overlay.hidden = false; overlay.tabIndex = -1; overlay.focus(); layout(); };
    img.src = image;
    stage.addEventListener("pointerdown", onDown);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    addEventListener("resize", layout); // rotation: fit again; the selection is in capture pixels and stays
    overlay.addEventListener("keydown", onKey);
    scanBtn.onclick = () => attempt(region() ?? undefined);
    resetBtn.onclick = () => { view = { ...home }; applyView(); };
    $("captureWhole").onclick = () => attempt(undefined);
    $("captureCancel").onclick = () => finish(null);
  });
}
