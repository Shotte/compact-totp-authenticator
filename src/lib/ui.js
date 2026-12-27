// Page helpers shared by popup and options: messaging, i18n, appearance. No secrets here.
import { themeTokens, rowHeightPx, lineHeightPx } from "./appearance.js";
import { createI18n } from "./i18n.js";
import { loadSettings } from "./settings.js";

// Commands that change nothing: safe to send again (C4 review, decision 3).
const REPEATABLE = new Set(["status", "getCodes", "listAccounts", "importPreview", "lock", "getSecuritySettings", "bioRequest"]);

// Calls the background. Throws an Error whose .code is locked|conflict|invalid|malformed|
// unknown|internal. A message that reaches no listener (event page restarting) is sent
// again only for REPEATABLE commands, at most twice. Any other command is never repeated:
// a failed delivery is reported as "unknown" and the caller reloads the real state.
export async function call(cmd, args = {}) {
  let r;
  for (let attempt = 0; ; attempt++) {
    try { r = await browser.runtime.sendMessage({ cmd, ...args }); break; }
    catch (e) {
      const repeat = REPEATABLE.has(cmd);
      if (repeat && attempt < 2 && /Receiving end does not exist/.test(e?.message)) {
        await new Promise((ok) => setTimeout(ok, 200 * (attempt + 1)));
        continue;
      }
      throw Object.assign(new Error("transport"), { code: repeat ? "internal" : "unknown" });
    }
  }
  if (!r?.ok) {
    throw Object.assign(new Error(r?.error ?? "internal"), { code: r?.error ?? "internal", reason: r?.reason });
  }
  return r.result;
}

// Page language (R1.8/R1.9): "auto" follows the browser; a manual choice reads the bundled
// _locales file. loadLanguage() runs before localize() on every page.
// JSON modules from the package itself (no network); literal paths, one per bundled locale.
const json = { with: { type: "json" } };
const LOCALE_FILES = {
  de: () => import("../_locales/de/messages.json", json), en: () => import("../_locales/en/messages.json", json),
  es: () => import("../_locales/es/messages.json", json), fr: () => import("../_locales/fr/messages.json", json),
  it: () => import("../_locales/it/messages.json", json), nl: () => import("../_locales/nl/messages.json", json),
  pl: () => import("../_locales/pl/messages.json", json), pt_BR: () => import("../_locales/pt_BR/messages.json", json),
};
const i18n = createI18n({
  getMessage: (key, subs) => browser.i18n.getMessage(key, subs),
  getUILanguage: () => browser.i18n.getUILanguage(),
  fetchJson: async (locale) => (await LOCALE_FILES[locale]()).default,
});
export async function loadLanguage(area = browser.storage.local) {
  return i18n.load((await loadSettings(area).catch(() => ({ language: "auto" }))).language);
}
export const uiLanguage = () => i18n.lang();
export const msg = (key, subs) => i18n.msg(key, subs); // "" when the key is missing
export const t = (key, subs) => i18n.t(key, subs);

// data-i18n="key" sets textContent; data-i18n-attr="title:key;aria-label:key2" sets attributes.
export function localize(root = document) {
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll("[data-i18n-attr]")) {
    for (const pair of el.dataset.i18nAttr.split(";")) {
      const [attr, key] = pair.split(":");
      el.setAttribute(attr, t(key));
    }
  }
  document.documentElement.lang = uiLanguage();
}

const darkQuery = matchMedia("(prefers-color-scheme: dark)");

// Applies colors (contrast-checked tokens), font size and row height. Returns the tokens.
export function applyAppearance(settings, root = document.documentElement) {
  const tokens = themeTokens(settings, darkQuery.matches);
  for (const k of ["bg", "fg", "muted", "hover", "active", "line", "current", "ok", "err"]) {
    root.style.setProperty(`--${k}`, tokens[k]);
  }
  root.style.setProperty("--current-hover", tokens.currentHover);
  root.style.setProperty("--font-size", `${settings.fontSize}px`);
  root.style.setProperty("--line-height", `${lineHeightPx(settings.fontSize)}px`);
  root.style.setProperty("--row-height", `${rowHeightPx(settings.fontSize, settings.rowHeight)}px`);
  // Android rows (popup/mobile.css) are sized in rem so they follow the system text size; this
  // factor makes the font-size setting scale them too (16 px = 1 = the 1.1.0 layout, #100).
  root.style.setProperty("--font-scale", String(settings.fontSize / 16));
  root.style.colorScheme = tokens.scheme;
  root.dataset.theme = tokens.mode;
  return tokens;
}

// Re-applies when the Firefox/system color scheme changes (theme "auto").
export function followSystemScheme(getSettings) {
  darkQuery.addEventListener("change", () => applyAppearance(getSettings()));
}

// Localized text for an error thrown by call().
export function errorText(e) {
  if (e.code === "invalid" && e.reason?.startsWith("sync-")) return t(`syncErr_${e.reason.slice(5).replace(/-/g, "_")}`); // full sentences (#24)
  if (e.code === "invalid" && e.reason) {
    const key = `reason_${e.reason.replace(/-/g, "_")}`;
    const reason = msg(key) || e.reason;
    return t("errInvalid", [reason]);
  }
  if (e.code === "locked" && e.reason === "password-required") return t("errPasswordRequired");
  const key = { locked: "errLocked", conflict: "errConflict", malformed: "errMalformed", unknown: "errUnknown" }[e.code];
  return t(key ?? "errInternal");
}

// A refused unlock. If the shared vault got a new password elsewhere (#24), the previous one is needed once more.
export async function unlockFailedText() {
  const { sync_status: s } = await browser.storage.local.get("sync_status").catch(() => ({}));
  return s?.error === "sync-password-changed" ? `${t("unlockFailed")} ${t("syncOldPassword")}` : t("unlockFailed");
}

// #152, #175: icon-only Show/Hide button at the right edge of every password field and the secret key field. Masked by default and after
// every submit, reset, tab switch or lock; switching keeps the text and the caret, and never submits the form.
function setReveal(button, on) {
  const input = button.previousElementSibling, { selectionStart: a, selectionEnd: b } = input;
  input.type = on ? "text" : "password";
  if (a !== null) input.setSelectionRange(a, b);
  const [show, hide] = input.name === "secret" ? ["showSecret", "hideSecret"] : ["showPassword", "hidePassword"];
  button.setAttribute("aria-label", t(on ? hide : show)); // the icon follows the input type (CSS)
}
export function hidePasswords(root) { for (const b of root.querySelectorAll("button.reveal")) setReveal(b, false); }
export function initReveal() {
  for (const b of document.querySelectorAll("button.reveal")) {
    b.addEventListener("click", () => setReveal(b, b.previousElementSibling.type === "password"));
    b.addEventListener("mousedown", (ev) => ev.preventDefault()); // a tap leaves the focus in the field: Android keeps its keyboard open
  }
  document.addEventListener("reset", (ev) => hidePasswords(ev.target));
}

// #24: an unlocked CTA page in front keeps the shared vault current: when it opens, comes back to the
// front (Android: Firefox was in the background), is online again, and every 15 seconds. Without a shared
// vault this does nothing; it never counts as user activity.
export function keepSynced() {
  const wake = () => { if (document.visibilityState === "visible" && document.body.dataset.state === "unlocked") call("syncWake").catch(() => {}); };
  document.addEventListener("visibilitychange", wake);
  for (const type of ["online", "pageshow", "focus"]) window.addEventListener(type, wake);
  setInterval(wake, 15_000); // another device may still be uploading when this page opens
  wake();
}
