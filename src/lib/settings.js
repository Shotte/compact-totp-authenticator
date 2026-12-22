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
  // Desktop code window height from its resize grip (#140). "auto" = fits the list, up to the
  // height of the browser window it was opened from. The width stays automatic. Local, never synced.
  windowHeight: "auto",   // auto | 200–4320 px (applied within the usable screen area)
});
export const FONT_SIZES = { min: 12, max: 20 };
export const ROW_HEIGHTS = ["auto", 22, 25, 30];
// Code window (#140): the list keeps at least 120 px (one full row at the largest font plus room);
// a saved window height is clamped to these bounds and, at use, to the usable screen area.
export const LIST_MIN_HEIGHT = 120;
export const WINDOW_HEIGHT = { min: 200, max: 4320 };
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
  if (typeof input.windowHeight === "number" && Number.isFinite(input.windowHeight))
    s.windowHeight = Math.round(Math.min(WINDOW_HEIGHT.max, Math.max(WINDOW_HEIGHT.min, input.windowHeight)));
  return s;
}

export const APPEARANCE_KEYS = ["theme", "customColors", "fg", "bg", "fontSize", "rowHeight"];

export async function loadSettings(area) {
  const { settings } = await area.get("settings");
  return validateSettings(settings ?? {});
}
