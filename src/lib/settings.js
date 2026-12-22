// Plaintext UI settings in storage.local under "settings". Contains no secrets and is
// stored separately from the vault.
import { LANGUAGE_PREFS } from "./i18n.js";
export const DEFAULT_SETTINGS = Object.freeze({
  theme: "auto",          // auto (follows prefers-color-scheme) | light | dark
  customColors: false,
  fg: "#e8e6e3",
  bg: "#1c1b22",
  fontSize: 16,           // 12–20 px
  rowHeight: "auto",      // auto | 22 | 25 | 30
  columns: 1,             // #140: 1 | 2 columns in the desktop popup (Android: always 1)
  sort: "manual",
  autoLockMinutes: 15,
  idleLock: false,        // C3.4: also lock when the system is idle (optional "idle" permission)
  idleLockMinutes: 5,     // 1–60
  // QR scanner tab (1.1). Non-secret preferences; scanCameraId is a device ID from enumerateDevices.
  scanMethod: "auto",     // auto | camera | screen | image | ask
  scanCameraId: "",       // "" = environment-facing default
  scanCameraDenied: false, // camera refused once: not requested again until the user retries
  scanVibrate: true,      // short vibration on detection where supported (Android)
  scanCloseCapture: true, // close a tab opened only for a screen scan after "Add account" saved its account
  language: "auto",       // auto (browser language) | de | en | es | fr | it | nl | pl | pt_BR (R1.9)
  backupReminder: true,   // #106: notice in the export area when an encrypted backup is due
  // Desktop popup height from the resize grip (#140). "auto" = automatic sizing; the list height
  // is a ceiling, so a short list stays compact. The width stays automatic. Local, never synced.
  listMaxHeight: "auto",  // auto | 120–600 px (applied up to what the 600 px popup leaves)
});
export const FONT_SIZES = { min: 12, max: 20 };
export const ROW_HEIGHTS = ["auto", 22, 25, 30];
// Toolbar popups are at most 600 CSS px high (Firefox, Chrome, Edge). 120 px keeps at least one full
// row at the largest font; the popup itself limits the list to what footer and grip leave.
export const POPUP_HEIGHT = 600;
export const LIST_HEIGHT = { min: 120, max: POPUP_HEIGHT };
const COLOR = /^#[0-9a-f]{6}$/i;

export function validateSettings(input = {}) {
  const s = { ...DEFAULT_SETTINGS };
  if (["dark", "light", "auto"].includes(input.theme)) s.theme = input.theme;
  if (input.theme === "custom") s.customColors = true; // pre-B7 value
  if (typeof input.customColors === "boolean") s.customColors = input.customColors;
  if (COLOR.test(input.fg)) s.fg = input.fg.toLowerCase();
  if (COLOR.test(input.bg)) s.bg = input.bg.toLowerCase();
  const f = Number(input.fontSize);
  if (Number.isInteger(f) && f >= FONT_SIZES.min && f <= FONT_SIZES.max) s.fontSize = f;
  const r = input.rowHeight === "auto" ? "auto" : Number(input.rowHeight);
  if (ROW_HEIGHTS.includes(r)) s.rowHeight = r;
  if ([1, 2].includes(Number(input.columns))) s.columns = Number(input.columns);
  if (["manual", "alpha", "revalpha"].includes(input.sort)) s.sort = input.sort;
  const m = Number(input.autoLockMinutes);
  if (Number.isInteger(m) && m >= 1 && m <= 240) s.autoLockMinutes = m;
  if (typeof input.idleLock === "boolean") s.idleLock = input.idleLock;
  const i = Number(input.idleLockMinutes);
  if (Number.isInteger(i) && i >= 1 && i <= 60) s.idleLockMinutes = i;
  if (["auto", "camera", "screen", "image", "ask"].includes(input.scanMethod)) s.scanMethod = input.scanMethod;
  if (typeof input.scanCameraId === "string" && input.scanCameraId.length <= 256 && /^[\w+/=.-]*$/.test(input.scanCameraId)) s.scanCameraId = input.scanCameraId;
  for (const k of ["scanCameraDenied", "scanVibrate", "scanCloseCapture", "backupReminder"]) if (typeof input[k] === "boolean") s[k] = input[k];
  if (LANGUAGE_PREFS.includes(input.language)) s.language = input.language;
  // A saved height is clamped to the bounds (a raised minimum still loads a usable size).
  if (typeof input.listMaxHeight === "number" && Number.isFinite(input.listMaxHeight))
    s.listMaxHeight = Math.round(Math.min(LIST_HEIGHT.max, Math.max(LIST_HEIGHT.min, input.listMaxHeight)));
  return s;
}

export const APPEARANCE_KEYS = ["theme", "customColors", "fg", "bg", "fontSize", "rowHeight", "columns"];

export async function loadSettings(area) {
  const { settings } = await area.get("settings");
  return validateSettings(settings ?? {});
}

// #140: the height to keep after dragging the grip from `from` to `to`; `max` is what fits right now.
// Letting go where the drag began, or at the current limit, must not replace a larger saved height
// (or "auto") with the height that a small browser window happens to allow.
export function heightAfterDrag(saved, { from, to, max }) {
  if (to === from) return saved;
  if (to >= max && (saved === "auto" || saved >= to)) return saved;
  return to;
}
