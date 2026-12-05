// Reflow measurement for large text and narrow screens (G-13, Android device test 2026-12-04).
// REFLOW is a page-side function source; it returns what a user would have to scroll or zoom
// out to reach, for visible elements only.
// - overflowX: the page scrolls horizontally.
// - beyond: an element reaches past the viewport, left or right.
// - clipped: a control or label whose text is cut by its own box.
// - scrollers: a container that hides content behind a horizontal scroll bar, such as a tab bar
//   with overflow-x: auto. The page does not grow in that case, so overflowX alone misses it.
// "Intended" truncations are excluded by selector: account names in the popup list (ellipsis
// with long press), the appearance preview rows, the code column, and screen-reader-only text
// (visually clipped by design).
export const REFLOW_EXCLUDE = ".rows .name, .rows .code, #appearancePreview, .preview, .sr-only";
export const REFLOW = `async () => {
  const vw = document.documentElement.clientWidth, out = { width: vw, dpr: devicePixelRatio,
    fontPx: parseFloat(getComputedStyle(document.body).fontSize), overflowX: document.documentElement.scrollWidth > vw + 1,
    beyond: [], clipped: [], scrollers: [] };
  const label = (el) => (el.id ? "#" + el.id : "") + (el.dataset?.i18n ? "[" + el.dataset.i18n + "]" : "") || el.tagName.toLowerCase();
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest("[hidden], dialog:not([open]), details:not([open]) > :not(summary)") && getComputedStyle(el).visibility !== "hidden"; };
  for (const el of document.querySelectorAll("body *")) {
    if (!shown(el) || el.closest(${JSON.stringify(REFLOW_EXCLUDE)})) continue;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const text = el.textContent.trim().slice(0, 40);
    if (["auto", "scroll"].includes(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && el !== document.scrollingElement)
      out.scrollers.push({ el: label(el), text, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth });
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const control = el.matches("button, summary, [role=tab], label, select, h1, h2, h3, legend, a");
    if (!own && !control) continue;
    if (r.right > vw + 1 || r.left < -1) out.beyond.push({ el: label(el), text, left: Math.round(r.left), right: Math.round(r.right) });
    if (control && el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== "visible") out.clipped.push({ el: label(el), text, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth });
  }
  return out;
}`;
export const reflowOk = (m) => !m.overflowX && m.beyond.length === 0 && m.clipped.length === 0 && m.scrollers.length === 0;
