// Language selection (R1.8/R1.9): message formatting as browser.i18n does it, locale matching,
// manual choice with English fallback, switching back to automatic, persistence in the settings.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { format, matchLocale, createI18n, LOCALES, LANGUAGE_PREFS, LANGUAGE_NAMES } from "../src/lib/i18n.js";
import { validateSettings, DEFAULT_SETTINGS, loadSettings } from "../src/lib/settings.js";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const locale = (l) => JSON.parse(readFileSync(join(SRC, "_locales", l, "messages.json"), "utf8"));

test("format: named placeholders, $1..$9, $$ and missing substitutions, as browser.i18n", () => {
  const e = { message: "Imported $COUNT$ of $TOTAL$ ($$5)", placeholders: { count: { content: "$1" }, total: { content: "$2" } } };
  assert.equal(format(e, ["3", "7"]), "Imported 3 of 7 ($5)");
  assert.equal(format(e, "3"), "Imported 3 of  ($5)", "a single substitution may be a string");
  assert.equal(format({ message: "Plain" }), "Plain");
  assert.equal(format({ message: "Literal $NAME$", placeholders: { name: { content: "CTA" } } }), "Literal CTA");
  assert.equal(format(undefined), "");
  assert.equal(format({ message: "$UNKNOWN$ stays" }), "$UNKNOWN$ stays");
});

test("format: every real en message with placeholders resolves without leftover markers", () => {
  const en = locale("en");
  for (const [k, v] of Object.entries(en)) {
    if (!v.placeholders) continue;
    const out = format(v, ["A", "B", "C", "D"]);
    assert.doesNotMatch(out, /\$[A-Z_]+\$/, k);
  }
});

test("matchLocale: exact, regional and base-language matches; unknown languages give null", () => {
  assert.equal(matchLocale("pt-BR"), "pt_BR");
  assert.equal(matchLocale("pt_BR"), "pt_BR");
  assert.equal(matchLocale("pt"), "pt_BR");
  assert.equal(matchLocale("de-AT"), "de");
  assert.equal(matchLocale("fr-CA"), "fr");
  assert.equal(matchLocale("NL"), "nl");
  assert.equal(matchLocale("ja"), null);
  assert.equal(matchLocale(""), null);
});

test("settings: language defaults to auto, accepts the 8 locales, rejects anything else", () => {
  assert.equal(DEFAULT_SETTINGS.language, "auto");
  assert.deepEqual(LANGUAGE_PREFS, ["auto", ...LOCALES]);
  for (const l of LANGUAGE_PREFS) assert.equal(validateSettings({ language: l }).language, l);
  for (const bad of ["pt-BR", "EN", "xx", "", null, 3, "../en", "__proto__"]) assert.equal(validateSettings({ language: bad }).language, "auto", String(bad));
  assert.equal(validateSettings({ theme: "dark" }).language, "auto", "settings saved before 1.1 keep working");
});

test("settings: the language choice persists through storage and is read back validated", async () => {
  const store = {};
  const area = { get: async (k) => ({ [k]: store[k] }), set: async (o) => Object.assign(store, o) };
  await area.set({ settings: validateSettings({ ...DEFAULT_SETTINGS, language: "pl" }) });
  assert.equal((await loadSettings(area)).language, "pl");
  await area.set({ settings: { ...store.settings, language: "klingon" } });
  assert.equal((await loadSettings(area)).language, "auto");
});

function fakeI18n(files, uiLanguage = "de") {
  const fetched = [];
  const i = createI18n({
    getMessage: (key, subs) => format(files.de[key], subs), // the browser's own choice: German here
    getUILanguage: () => uiLanguage,
    fetchJson: async (l) => { fetched.push(l); if (!files[l]) throw new Error("missing"); return files[l]; },
  });
  return { i, fetched };
}
const FILES = {
  en: { hello: { message: "Hello $NAME$", placeholders: { name: { content: "$1" } } }, onlyEn: { message: "English only" } },
  de: { hello: { message: "Hallo $NAME$", placeholders: { name: { content: "$1" } } }, onlyEn: { message: "Nur Englisch" } },
  fr: { hello: { message: "Bonjour $NAME$", placeholders: { name: { content: "$1" } } } },
};

test("translator: automatic uses the browser's own i18n and language", async () => {
  const { i, fetched } = fakeI18n(FILES);
  assert.equal(await i.load("auto"), "auto");
  assert.equal(i.t("hello", ["Ralf"]), "Hallo Ralf");
  assert.equal(i.lang(), "de");
  assert.deepEqual(fetched, [], "no package file read in automatic mode");
});

test("translator: a manual choice switches every message, falls back to English per key, and can switch back", async () => {
  const { i } = fakeI18n(FILES);
  assert.equal(await i.load("fr"), "fr");
  assert.equal(i.t("hello", ["Ralf"]), "Bonjour Ralf");
  assert.equal(i.t("onlyEn"), "English only", "missing key: English, not the browser language");
  assert.equal(i.t("nowhere"), "nowhere", "unknown key: the key itself (as before)");
  assert.equal(i.msg("nowhere"), "");
  assert.equal(i.lang(), "fr");
  await i.load("en");
  assert.equal(i.t("hello", ["Ralf"]), "Hello Ralf");
  await i.load("auto");
  assert.equal(i.t("hello", ["Ralf"]), "Hallo Ralf");
  assert.equal(i.lang(), "de");
});

test("translator: an invalid preference or an unreadable package file keeps the browser language", async () => {
  const { i } = fakeI18n(FILES);
  assert.equal(await i.load("pt-BR"), "auto");
  assert.equal(await i.load("nl"), "auto", "nl file missing in this fake package");
  assert.equal(i.t("hello", ["x"]), "Hallo x");
});

test("bundled locales: every selectable language has its messages.json, and every directory is selectable", () => {
  const dirs = readdirSync(join(SRC, "_locales")).sort();
  assert.deepEqual(dirs, [...LOCALES].sort());
  for (const l of LOCALES) assert.ok(LANGUAGE_NAMES[l], l);
});
