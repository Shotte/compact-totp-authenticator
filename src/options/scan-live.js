// Live camera QR scanning (1.1). getUserMedia in the options page (no manifest permission; the
// browser asks), frames decoded offline with the pinned ZXing decoder about four times a second. The
// stream is stopped on a hit, on cancel, when the page is hidden or left. Frames are never
// stored; the pixel buffer is overwritten after each decode.
import { decodeQrPixels } from "../lib/qr.js";
import { cameraErrorState } from "../lib/scan.js";

const MAX_FRAME_EDGE = 720;
const INTERVAL_MS = 250;

// Opens the camera and scans until a QR code is found or stop() is called.
// Returns { ok: true, stop } or { ok: false, state, name } (state from cameraErrorState).
export async function startLiveScan({ video, read, deviceId = "", onText, blockedByBrowser = false }) {
  if (!navigator.mediaDevices?.getUserMedia) return { ok: false, state: "unavailable", name: "NoApi" };
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } } });
  } catch (e) {
    return { ok: false, state: cameraErrorState(e?.name, { blockedByBrowser }), name: e?.name ?? "Error" };
  }
  let timer = null, stopped = false;
  const canvas = new OffscreenCanvas(1, 1);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    for (const track of stream.getTracks()) track.stop();
    video.pause();
    video.srcObject = null;
    canvas.width = canvas.height = 1;
    removeEventListener("pagehide", stop);
    document.removeEventListener("visibilitychange", onHidden);
  };
  const onHidden = () => { if (document.hidden) stop(); };
  addEventListener("pagehide", stop);
  document.addEventListener("visibilitychange", onHidden);
  video.srcObject = stream;
  await video.play().catch(() => {});
  const tick = () => {
    if (stopped) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const scale = Math.min(1, MAX_FRAME_EDGE / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.round(video.videoWidth * scale), h = Math.round(video.videoHeight * scale);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.drawImage(video, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const text = decodeQrPixels(read, img.data, w, h);
      img.data.fill(0);
      if (text) { stop(); onText(text); return; }
    }
    timer = setTimeout(tick, INTERVAL_MS);
  };
  tick();
  return { ok: true, stop };
}

// Video inputs for the camera selection. Labels are empty until the user has granted the
// camera once; the caller then shows numbered entries.
export async function listCameras() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput").map((d) => ({ id: d.deviceId, label: d.label })); }
  catch { return []; }
}

// Camera capability without opening the camera: API presence, inputs and the permission state
// where the browser reports it. The final word is the result of a real open attempt.
// blockedByBrowser: Firefox for Android refuses the live camera for extension pages (bug 1878830);
// reported as "blocked" unless the browser reports the camera as granted (re-evaluated each time,
// so a future Firefox that allows it is picked up).
export async function cameraCapability(rememberedDenied, { blockedByBrowser = false } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) return "unavailable";
  if (rememberedDenied && !blockedByBrowser) return "denied";
  let permission = "prompt";
  try { permission = (await navigator.permissions.query({ name: "camera" })).state; } catch { permission = "unknown"; }
  if (permission === "denied" && !blockedByBrowser) return "denied";
  const cams = await listCameras();
  if (!cams.length) return "unavailable"; // no camera: reported before a browser block
  if (blockedByBrowser && permission !== "granted") return "blocked";
  return permission === "granted" ? "available" : "unknown";
}
