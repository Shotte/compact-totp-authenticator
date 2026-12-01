// Unified QR scanning (1.1): method order from the preference and the detected capabilities,
// and the mapping of a screen selection to capture pixels. Pure: no DOM, no storage, no logging.
// Detection itself runs in the pages (camera) and the background (screen capture); see
// docs/QR-SCAN-1.1.md.

// camera = live camera (getUserMedia); photo = native camera app (file input with capture).
export const SCAN_METHODS = ["camera", "photo", "screen", "image", "link"];
export const SCAN_PREFERENCES = ["auto", "camera", "screen", "image", "ask"];
// Capability states. Only "available" and "unknown" may be attempted without an explicit retry.
// unavailable = no camera or API; denied = the user refused; blocked = the browser refuses the
// live camera for extension pages (Firefox for Android, bug 1878830) — never shown as a denial.
export const CAPABILITY_STATES = ["available", "unknown", "unavailable", "denied", "blocked", "restricted", "failed"];
const TRY = new Set(["available", "unknown"]);

// Order of the methods to offer.
// preference: one of SCAN_PREFERENCES; platform: "android" | "desktop";
// context: "popup" (screen capture possible, activeTab gesture) | "page" (options page);
// caps: { camera, photo, screen } capability states (image and link are always available;
// photo defaults to available on Android, where the camera app opens, and unavailable elsewhere).
// Returns { ask, order, skipped }: ask = show the chooser; order = methods to try in turn;
// skipped = methods left out with their state (shown to the user, never tried silently).
export function methodOrder({ preference = "auto", platform = "desktop", context = "page", caps = {} }) {
  const state = (m) => (m === "image" || m === "link") ? "available"
    : m === "screen" && context !== "popup" ? "restricted" // capture needs the popup gesture
    : m === "photo" ? caps.photo ?? (platform === "android" ? "available" : "unavailable")
    : caps[m] ?? "unknown";
  // Android: the live camera first where it works; when it is blocked, unavailable or denied the
  // camera app (photo) takes its place (owner decision 2026-12-01).
  const auto = platform === "android"
    ? ["camera", "photo", "screen", "image"]
    : context === "popup" ? ["screen", "camera", "image"] : ["camera", "image"];
  // A preferred "camera" on Android falls back to the camera app before other methods.
  const preferred = preference === "camera" && platform === "android" ? ["camera", "photo"] : [preference];
  const base = preference === "auto" || preference === "ask" ? auto
    : [...preferred, ...auto.filter((m) => !preferred.includes(m))];
  const order = [], skipped = [];
  for (const m of base) {
    const s = state(m);
    if (TRY.has(s)) order.push(m); else skipped.push({ method: m, state: s });
  }
  if (!order.includes("image")) order.push("image"); // image selection is the last resort
  return { ask: preference === "ask", order, skipped };
}

// Maps a selection rectangle in CSS pixels of the displayed capture to integer pixels of the
// captured image. Zoom and display scaling are handled because only the displayed size and the
// natural size of the image matter. Returns null for a selection smaller than 8 px.
export function selectionToImage(sel, displayed, natural) {
  if (!displayed.width || !displayed.height) return null;
  const sx = natural.width / displayed.width, sy = natural.height / displayed.height;
  const x1 = Math.max(0, Math.min(sel.x, sel.x + sel.width)), y1 = Math.max(0, Math.min(sel.y, sel.y + sel.height));
  const x2 = Math.min(displayed.width, Math.max(sel.x, sel.x + sel.width)), y2 = Math.min(displayed.height, Math.max(sel.y, sel.y + sel.height));
  const r = { x: Math.floor(x1 * sx), y: Math.floor(y1 * sy), width: Math.ceil((x2 - x1) * sx), height: Math.ceil((y2 - y1) * sy) };
  r.width = Math.min(r.width, natural.width - r.x);
  r.height = Math.min(r.height, natural.height - r.y);
  return r.width >= 8 && r.height >= 8 ? r : null;
}

// Classifies a getUserMedia failure into a capability state.
// blockedByBrowser: true where the browser is known to refuse the live camera for extension
// pages (Firefox for Android); a NotAllowedError there is the browser, not the user.
export function cameraErrorState(name, { blockedByBrowser = false } = {}) {
  if (name === "NotAllowedError" || name === "SecurityError") return blockedByBrowser ? "blocked" : "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "NotReadableError") return "unavailable";
  return "failed";
}
