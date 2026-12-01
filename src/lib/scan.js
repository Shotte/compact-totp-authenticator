// Unified QR scanning (1.1): method order from the preference and the detected capabilities,
// and the mapping of a screen selection to capture pixels. Pure: no DOM, no storage, no logging.
// Detection itself runs in the pages (camera) and the background (screen capture); see
// docs/QR-SCAN-1.1.md.

export const SCAN_METHODS = ["camera", "screen", "image", "link"];
export const SCAN_PREFERENCES = ["auto", "camera", "screen", "image", "ask"];
// Capability states. Only "available" and "unknown" may be attempted without an explicit retry.
export const CAPABILITY_STATES = ["available", "unknown", "unavailable", "denied", "restricted", "failed"];
const TRY = new Set(["available", "unknown"]);

// Order of the methods to offer.
// preference: one of SCAN_PREFERENCES; platform: "android" | "desktop";
// context: "popup" (screen capture possible, activeTab gesture) | "page" (options page);
// caps: { camera, screen } capability states (image and link are always available).
// Returns { ask, order, skipped }: ask = show the chooser; order = methods to try in turn;
// skipped = methods left out with their state (shown to the user, never tried silently).
export function methodOrder({ preference = "auto", platform = "desktop", context = "page", caps = {} }) {
  const state = (m) => (m === "image" || m === "link") ? "available"
    : m === "screen" && context !== "popup" ? "restricted" // capture needs the popup gesture
    : caps[m] ?? "unknown";
  const auto = platform === "android"
    ? ["camera", "screen", "image"]
    : context === "popup" ? ["screen", "camera", "image"] : ["camera", "image"];
  const base = preference === "auto" || preference === "ask" ? auto
    : [preference, ...auto.filter((m) => m !== preference)];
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
export function cameraErrorState(name) {
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "NotReadableError") return "unavailable";
  return "failed";
}
