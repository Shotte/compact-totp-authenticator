// Screen-region QR scanning (1.1). The background captured the visible area of the user's tab
// (activeTab, popup gesture) and hands the image out once. This shows it full-page like a
// snipping tool: drag a rectangle (pointer or touch), or scan the whole capture; Escape or
// Cancel ends it. The region is mapped to capture pixels (zoom and HiDPI independent) and
// decoded offline. The image is removed from the page when the overlay closes.
import { findQr } from "../lib/qr.js";
import { selectionToImage } from "../lib/scan.js";

const $ = (id) => document.getElementById(id);

// Resolves with the decoded text, or null when the user cancels.
// onMiss(): called when a selection holds no QR code (the overlay stays for another try).
export function runScreenScan({ image, read, onMiss }) {
  return new Promise((resolve) => {
    const overlay = $("captureOverlay"), img = $("captureImage"), box = $("captureSelection"), scanBtn = $("captureScan");
    let sel = null, start = null;
    const rel = (ev) => { const r = img.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
    const draw = () => {
      if (!sel) { box.hidden = true; scanBtn.disabled = true; return; }
      const x = Math.min(sel.x, sel.x + sel.width), y = Math.min(sel.y, sel.y + sel.height);
      Object.assign(box.style, { left: `${img.offsetLeft + x}px`, top: `${img.offsetTop + y}px`, width: `${Math.abs(sel.width)}px`, height: `${Math.abs(sel.height)}px` });
      box.hidden = false;
      scanBtn.disabled = Math.abs(sel.width) < 8 || Math.abs(sel.height) < 8;
    };
    const decode = (region) => {
      const r = region ?? { x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight };
      const up = Math.max(1, Math.min(3, Math.floor(400 / Math.max(r.width, r.height)))); // small QR codes: upscale for the decoder
      const canvas = new OffscreenCanvas(r.width * up, r.height * up);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, r.x, r.y, r.width, r.height, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const text = findQr(read, data.data, canvas.width, canvas.height); // the whole capture may show several codes
      data.data.fill(0);
      canvas.width = canvas.height = 1;
      return text;
    };
    const finish = (text) => {
      overlay.hidden = true;
      img.removeAttribute("src"); // the capture leaves the page
      box.hidden = true;
      overlay.removeEventListener("keydown", onKey);
      img.removeEventListener("pointerdown", onDown);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      $("captureScan").onclick = $("captureWhole").onclick = $("captureCancel").onclick = null;
      resolve(text);
    };
    const attempt = (region) => { const text = decode(region); if (text) finish(text); else onMiss?.(); };
    const onDown = (ev) => { ev.preventDefault(); start = rel(ev); sel = { ...start, width: 0, height: 0 }; draw(); };
    const onMove = (ev) => { if (!start) return; const p = rel(ev); sel = { x: start.x, y: start.y, width: p.x - start.x, height: p.y - start.y }; draw(); };
    const onUp = () => { start = null; };
    const onKey = (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); finish(null); }
      else if (ev.key === "Enter" && ev.target.tagName !== "BUTTON") { ev.preventDefault(); scanSelection(); }
    };
    const scanSelection = () => {
      const r = sel && selectionToImage(sel, { width: img.clientWidth, height: img.clientHeight }, { width: img.naturalWidth, height: img.naturalHeight });
      attempt(r ?? undefined);
    };
    img.ondragstart = (ev) => ev.preventDefault(); // images are draggable by default: a drag would cancel the selection
    img.onload = () => { overlay.hidden = false; overlay.tabIndex = -1; overlay.focus(); draw(); };
    img.src = image;
    img.addEventListener("pointerdown", onDown);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    overlay.addEventListener("keydown", onKey);
    $("captureScan").onclick = scanSelection;
    $("captureWhole").onclick = () => attempt(undefined);
    $("captureCancel").onclick = () => finish(null);
  });
}
