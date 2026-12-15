// B7 color diagnostics (#126). B7 reads the computed text color of the first account name and the
// computed body background and converts both to hex for the contrast check. Three CI runs crashed
// because one of them had no digits at all ("null.slice" in toHex). This module parses strictly
// and, for anything else, describes what was observed so the check FAILs with data instead of
// crashing. No default color is substituted and no unexpected value is accepted.

// Only rgb()/rgba() with three channels 0-255 and, if present, an alpha > 0. Firefox returns this
// form for every color the popup CSS uses (named, hex, inherit; no color-mix/oklch/light-dark).
export function parseRgb(value) {
  const m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(String(value ?? ""));
  if (!m) return null;
  const rgb = m.slice(1, 4).map(Number);
  if (rgb.some((v) => v > 255)) return null;
  if (m[4] !== undefined && Number(m[4]) === 0) return null;
  return rgb;
}
export const toHex = (rgb) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");

// What kind of unexpected value was seen (for the FAIL record).
export function colorKind(value) {
  if (value === undefined || value === null) return "missing";
  if (value === "") return "empty";
  if (/^rgba\([^)]*,\s*0(\.0+)?\s*\)$/.test(value) || value === "transparent") return "transparent";
  return parseRgb(value) ? "ok" : "unexpected";
}

// Runs in the page (passed as source to script.evaluate); must stay self-contained. Reads one
// computed color plus the element's state; no text, value or attribute content is read.
export function colorProbe(selector, property) {
  const el = document.querySelector(selector);
  if (!el) return { selector, property, value: null, found: false };
  const cs = getComputedStyle(el), r = el.getBoundingClientRect();
  return { selector, property, value: cs.getPropertyValue(property), found: true, connected: el.isConnected,
    visible: cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0,
    readyState: document.readyState, rendered: document.body?.dataset.rendered ?? null, theme: document.documentElement.dataset.theme ?? null };
}

// Contrast input for B7: { fg, bg } as hex, or { failure } describing every unusable color.
export function b7Colors(fgProbe, bgProbe) {
  const probes = { fg: fgProbe, bg: bgProbe };
  const bad = Object.entries(probes).filter(([, p]) => colorKind(p?.value) !== "ok")
    .map(([role, p]) => ({ role, kind: colorKind(p?.value), raw: p?.value ?? null, ...p }));
  if (bad.length) return { failure: bad };
  return { fg: toHex(parseRgb(fgProbe.value)), bg: toHex(parseRgb(bgProbe.value)) };
}
