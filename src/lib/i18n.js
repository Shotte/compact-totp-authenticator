// Language selection (1.1, R1.8/R1.9). "auto" uses the browser's own i18n (the browser UI
// language, fallback en). A manual choice loads that locale's bundled messages.json from the
// extension package (no network) and resolves messages with the same rules as browser.i18n:
// named $PLACEHOLDER$s first, then $1..$9 and $$. Missing keys fall back to English.
// Plaintext UI preference only: it lives in the settings, never in the vault.

export const LOCALES = ["de", "en", "es", "fr", "it", "nl", "pl", "pt_BR"];
// Shown in their own language, so a user can find theirs whatever the current UI language is.
export const LANGUAGE_NAMES = {
  de: "Deutsch", en: "English", es: "Español", fr: "Français", it: "Italiano",
  nl: "Nederlands", pl: "Polski", pt_BR: "Português (Brasil)",
};
export const LANGUAGE_PREFS = ["auto", ...LOCALES];

// A BCP 47 tag ("pt-BR", "de-AT", "fr") to a bundled locale, or null.
export function matchLocale(tag) {
  const t = String(tag ?? "").replace(/_/g, "-").toLowerCase();
  const exact = LOCALES.find((l) => l.replace("_", "-").toLowerCase() === t);
  if (exact) return exact;
  const base = t.split("-")[0];
  return LOCALES.find((l) => l.split("_")[0] === base) ?? null;
}

// One messages.json entry with substitutions, as browser.i18n.getMessage does it. "" if absent.
export function format(entry, subs) {
  if (!entry || typeof entry.message !== "string") return "";
  const list = subs === undefined ? [] : Array.isArray(subs) ? subs.map(String) : [String(subs)];
  const named = Object.fromEntries(Object.entries(entry.placeholders ?? {}).map(([k, v]) => [k.toLowerCase(), String(v?.content ?? "")]));
  const withNamed = entry.message.replace(/\$([A-Za-z0-9_@]+)\$/g, (m, name) => (name.toLowerCase() in named ? named[name.toLowerCase()] : m));
  return withNamed.replace(/\$(\$+|[1-9])/g, (m, x) => (x[0] === "$" ? x : list[Number(x) - 1] ?? ""));
}

// The translator for one page. deps: getMessage and getUILanguage of browser.i18n, and
// fetchJson(locale) reading _locales/<locale>/messages.json from the package.
export function createI18n({ getMessage, getUILanguage, fetchJson }) {
  let dict = null, fallback = null, lang = null, active = "auto";
  const msg = (key, subs) => (dict ? format(dict[key], subs) || format(fallback?.[key], subs) : getMessage(key, subs) || "");
  return {
    async load(pref) {
      active = LANGUAGE_PREFS.includes(pref) ? pref : "auto";
      dict = fallback = lang = null;
      if (active === "auto") return active;
      try {
        [dict, fallback] = await Promise.all([fetchJson(active), active === "en" ? null : fetchJson("en")]);
        lang = active.replace("_", "-");
      } catch {
        dict = fallback = lang = null; // unreadable package file: keep the browser language
        active = "auto";
      }
      return active;
    },
    active: () => active,
    lang: () => lang ?? getUILanguage(),
    msg,
    t: (key, subs) => msg(key, subs) || key,
  };
}
