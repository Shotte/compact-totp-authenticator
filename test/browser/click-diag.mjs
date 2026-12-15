// Diagnostics for clickAt (run-browser-tests.mjs), recorded only when a click fails because its
// target is outside the viewport (Windows Firefox, CI run 49422869034: R-1 "#restoreExportForm
// button" at y = 742 in a 1366 x 683 viewport after scrollIntoView). Diagnostics only: no retry,
// no delay, the original error is rethrown. Elements are described by tag, id, type and name;
// no value, text or attribute content is read, so no password, secret or code can appear.

// Runs in the page (passed as source to script.evaluate); must stay self-contained.
export function clickProbe(selector, phase) {
  const describe = (e) => (e && e.tagName ? { tag: e.tagName.toLowerCase(), id: e.id || null,
    type: e.getAttribute("type"), name: e.getAttribute("name") } : null);
  const el = document.querySelector(selector);
  const prev = window.__ctaClickTarget ?? null;
  if (phase === "before") window.__ctaClickTarget = el;
  const r = el ? el.getBoundingClientRect() : null;
  const rect = r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), height: Math.round(r.height) } : null;
  const cs = el ? getComputedStyle(el) : null;
  const visible = !!el && cs.display !== "none" && cs.visibility !== "hidden" && !el.closest("[hidden]") && r.width > 0 && r.height > 0;
  const cx = r ? r.left + r.width / 2 : 0, cy = r ? r.top + r.height / 2 : 0;
  const inside = !!r && cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight;
  const atPoint = inside ? document.elementFromPoint(cx, cy) : null;
  const se = document.scrollingElement;
  return {
    phase, readyState: document.readyState, page: location.pathname + location.hash,
    timeOrigin: Math.round(performance.timeOrigin), // changes when the document was reloaded
    viewport: [innerWidth, innerHeight],
    scroll: { x: Math.round(scrollX), y: Math.round(scrollY), maxY: se ? Math.round(se.scrollHeight - innerHeight) : null },
    found: !!el, rect, visible,
    sameNode: phase === "before" || !prev ? null : prev === el, // false: the target was replaced
    previousConnected: phase === "before" || !prev ? null : prev.isConnected,
    obscuredBy: atPoint && el && atPoint !== el && !el.contains(atPoint) ? describe(atPoint) : null,
    focus: describe(document.activeElement),
  };
}

// True when the probe shows the target's centre outside the viewport (or no target at all).
export const outOfView = (p) => !p?.rect || (p.rect.top + p.rect.height / 2) < 0 || (p.rect.top + p.rect.height / 2) >= p.viewport[1]
  || (p.rect.left + p.rect.width / 2) < 0 || (p.rect.left + p.rect.width / 2) >= p.viewport[0];

// Only the documented automation failure gets diagnostics; every other error passes unchanged.
export const isOutOfBounds = (e) => /move target out of bounds/i.test(String(e?.message ?? e));

// One record per failed click, kept in the run's evidence (browser-results.json).
export function clickDiagnostic(selector, error, probes) {
  const [before, afterScroll, atFailure] = probes;
  const reloaded = before?.timeOrigin != null && atFailure?.timeOrigin != null && before.timeOrigin !== atFailure.timeOrigin;
  const scrollLost = !!afterScroll && !!atFailure && afterScroll.scroll?.y !== atFailure.scroll?.y;
  return { selector, error: String(error?.message ?? error).split("\n")[0].slice(0, 200), at: new Date().toISOString(),
    findings: { reloaded, scrollLost, replaced: atFailure?.sameNode === false, outOfViewAfterScroll: afterScroll ? outOfView(afterScroll) : null, obscured: !!atFailure?.obscuredBy },
    before, afterScroll, atFailure };
}
