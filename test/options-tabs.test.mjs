// Options tabs after the 1.2 Security tab (owner decision 2026-12-12) and the 1.3 Vault tab (#24, owner
// 2026-12-22): exactly these two new tabs, every earlier tab and control kept, and the order
// 2FA entries, Vault, General, Security, Appearance, QR scanner.
// The fixture is the options page before the change (main b3fcead, after #101, #103, #104 and #109) and is the inventory baseline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const now = read("../src/options/options.html");
const before = read("./fixtures/options-1.2-before-security-tab.html");
const js = read("../src/options/options.js");
const LOCALES = ["de", "en", "es", "fr", "it", "nl", "pl", "pt_BR"];

const tabs = (html) => [...html.matchAll(/role="tab" id="tab-(\w+)" aria-controls="panel-(\w+)" data-tab="(\w+)" data-i18n="(\w+)"/g)]
  .map(([, id, panel, data, key]) => ({ id, panel, data, key }));
const ids = (html) => [...html.matchAll(/\sid="([\w-]+)"/g)].map((m) => m[1]);
const names = (html) => [...html.matchAll(/<(?:input|select|textarea)\b[^>]*\sname="(\w+)"[^>]*>/g)].map((m) => m[1]).sort();
// The tab panel that holds an element with the given id or form-control name.
function panelOf(html, needle) {
  const at = html.indexOf(needle);
  assert.ok(at > 0, needle);
  const open = [...html.slice(0, at).matchAll(/<div role="tabpanel" id="panel-(\w+)"/g)].pop();
  return open?.[1];
}

test("tab order: 2FA entries, Vault, General, Security, Appearance, QR scanner; the panels follow it", () => {
  const t = tabs(now);
  assert.deepEqual(t.map((x) => x.id), ["entries", "vault", "general", "security", "appearance", "scanner"]);
  for (const x of t) assert.ok(x.id === x.panel && x.id === x.data, x.id);
  assert.match(js, /const TABS = \["entries", "vault", "general", "security", "appearance", "scanner"\];/);
  const panels = [...now.matchAll(/<div role="tabpanel" id="panel-(\w+)" aria-labelledby="tab-(\w+)"/g)];
  assert.deepEqual(panels.map((m) => m[1]), t.map((x) => x.id));
  for (const m of panels) assert.equal(m[1], m[2]);
});

test("every earlier tab is kept with its label; exactly the Security and Vault tabs are new", () => {
  const old = tabs(before), cur = tabs(now);
  for (const o of old) assert.ok(cur.some((c) => c.id === o.id && c.key === o.key), `tab ${o.id} kept (${o.key})`);
  assert.deepEqual(cur.filter((c) => !old.some((o) => o.id === c.id)).map((c) => c.id), ["vault", "security"]);
  assert.ok(cur.find((c) => c.id === "entries"), "the 2FA entries tab stays");
});

// Added after the Security tab by the backup reminder (#111, #106): one checkbox and the
// confirmation line, all in the existing "Export and backup" section (since 1.3 in the Vault tab).
const BACKUP_IDS = ["backupConfirm", "backupConfirmButton", "backupReminder"], BACKUP_NAMES = ["backupReminder"];
// BR1 + BR3 (#17): one "Import and restore" section; the restore heading is gone (its form moved
// in there, its file field became the shared #importFile), plus the selection and the replace link.
const BR3_REMOVED = ["restoreTitle"], BR3_IDS = ["importSelectAll", "replaceSwitch", "replaceSwitchBox"];
// F2 (#105): the fourth export kind (one more "kind" radio) and its note, in the same section.
const URIS_IDS = ["exportUrisNote"], URIS_NAMES = ["kind"];
// Prototype #140: the saved popup size note and its restore action, in the Appearance tab.
const SIZE_IDS = ["popupSize", "popupSizeNote", "restoreAutoSize", "columnsSet"];

// #152: the Show/Hide toggles label their fields through these ids (aria-labelledby keeps the button out of the field name).
const REVEAL_IDS = ["setupPasswordLabel", "setupConfirmLabel", "changeNextLabel", "changeConfirmLabel",
  "exportPasswordLabel", "exportConfirmLabel", "restoreExportPasswordLabel", "exportPasswordRules",
  "unlockPasswordLabel", "recoveryPasswordLabel", "restoreMasterLabel", "importMasterPasswordLabel", "exportMasterLabel", "previousMasterLabel", "bioMasterLabel", "changeCurrentLabel", "secretLabel"]; // #175: and the rule at the export password
// #24: the section "Shared vault".
const SYNC_NAMES = ["password", "mode", "mode", "address", "user", "appPassword", "sharedPassword", "sharedConfirm", "masterPassword", "next", "confirm", "masterPassword"];
test("no control or element is lost or duplicated", () => {
  assert.deepEqual(names(now), [...names(before), ...BACKUP_NAMES, ...URIS_NAMES, "columns", "columns", ...SYNC_NAMES].sort(), "same form controls, same counts (plus the backup reminder, the link-list export and the two column choices)");
  const cur = ids(now);
  for (const id of ids(before).filter((x) => !BR3_REMOVED.includes(x))) assert.ok(cur.includes(id), `#${id} kept`);
  for (const id of BR3_REMOVED) assert.ok(!cur.includes(id), `#${id} removed on purpose`);
  const dup = cur.filter((id, i) => cur.indexOf(id) !== i);
  assert.deepEqual(dup, [], "ids stay unique");
  assert.deepEqual(cur.filter((id) => !ids(before).includes(id) && !/^sync[A-Z]/.test(id)).sort(), ["behaviorSettings", "lockStatus", "changeShared", "panel-security", "tab-security", "panel-vault", "tab-vault", ...BACKUP_IDS, ...URIS_IDS, ...BR3_IDS, ...REVEAL_IDS, "loadRetry", ...SIZE_IDS].sort());
});

test("the backup reminder and its confirmation stay in the Export and backup section (Vault)", () => {
  const section = (needle) => { const at = now.indexOf(needle); return now.slice(now.lastIndexOf("<section", at), now.indexOf("</section>", at)); };
  const exportSection = section('id="exportForm"');
  for (const n of [...[...BACKUP_IDS, ...URIS_IDS].map((id) => `id="${id}"`), 'name="backupReminder"', 'value="uris"']) {
    assert.equal(panelOf(now, n), "vault", n);
    assert.ok(exportSection.includes(n), `${n} inside the export section`);
  }
});

test("controls sit in their intended tab", () => {
  const where = {
    entries: ['id="accountForm"', 'id="accounts"', 'id="qrImport"'],
    vault: ['id="importFile"', 'id="restoreExportForm"', 'id="replacePreview"', 'id="exportForm"', 'id="restoreSection"', 'id="previousBox"'],
    general: ['name="language"', 'name="sort"'],
    security: ['name="autoLockMinutes"', 'name="idleLock"', 'name="idleLockMinutes"', 'id="lockSettingsLocked"', 'id="bioSetting"', 'id="bioForm"', 'id="changeForm"'],
    appearance: ['name="theme"', 'name="fontSize"', 'name="rowHeight"', 'id="resetAppearance"', 'id="restoreAutoSize"'],
    scanner: ['name="scanMethod"', 'name="scanCameraId"', 'name="scanCloseCapture"', 'name="scanVibrate"'],
  };
  for (const [panel, needles] of Object.entries(where)) for (const n of needles) assert.equal(panelOf(now, n), panel, n);
});

test("the texts that name the tab of import and restore name the Vault tab, in all 8 locales", () => {
  for (const l of LOCALES) {
    const m = JSON.parse(read(`../src/_locales/${l}/messages.json`));
    assert.notEqual(m.tabVault.message, m.tabGeneral.message);
    for (const k of ["vaultDamaged", "changePreviousText"]) {
      assert.match(m[k].message, new RegExp(`\\([^)]*${m.tabVault.message}[^)]*\\)`), `${l}/${k}`);
      assert.ok(!m[k].message.includes(m.tabGeneral.message), `${l}/${k} still names General`);
    }
  }
});

test("the Security tab label and section title exist in all 8 locales", () => {
  for (const l of LOCALES) {
    const m = JSON.parse(read(`../src/_locales/${l}/messages.json`));
    for (const k of ["tabSecurity", "lockSectionTitle", "tabEntries", "tabGeneral", "tabAppearance", "tabScanner"]) assert.ok(m[k]?.message, `${l}/${k}`);
    assert.doesNotMatch(m.tabSecurity.message, /neu|new/i, "no 'new' marker in the label");
  }
  assert.equal(JSON.parse(read("../src/_locales/de/messages.json")).tabSecurity.message, "Sicherheit");
  assert.equal(JSON.parse(read("../src/_locales/en/messages.json")).tabSecurity.message, "Security");
});

test("lock settings keep their authorization: disabled with a note outside a password session", () => {
  const sec = now.slice(now.indexOf('id="panel-security"'), now.indexOf('id="panel-appearance"'));
  assert.ok(sec.indexOf('id="lockSettingsLocked"') < sec.indexOf('name="autoLockMinutes"'));
  assert.match(js, /f\.autoLockMinutes\.disabled = f\.idleLock\.disabled = !securityEditable;/);
  assert.match(js, /SECURITY_FIELDS = \["autoLockMinutes", "idleLock", "idleLockMinutes"\]/);
});

// #152, #175: an icon-only Show/Hide toggle on every masked field of Settings and popup, the secret key of the
// manual entry form included; its button names the key, not a password.
test("Show/Hide toggles: every password field in Settings and popup has one", () => {
  const popup = read("../src/popup/popup.html"), ui = read("../src/lib/ui.js");
  const toggled = (html) => [...html.matchAll(/<span class="reveal-field"><input (?:name|id)="(\w+)" type="password"[^>]*aria-labelledby="(\w+)"><button type="button" class="reveal" data-i18n-attr="aria-label:show(?:Password|Secret)">(.*?)<\/button><\/span>/g)];
  const masked = (html) => [...html.matchAll(/<input (?:name|id)="(\w+)" type="password"/g)].map((m) => m[1]);
  assert.deepEqual(masked(now), toggled(now).map((m) => m[1]));
  assert.deepEqual(toggled(now).filter((m) => m[0].includes("showSecret")).map((m) => m[1]), ["secret"]);
  assert.equal(toggled(now).length, 24);
  assert.equal(now.split('type="password"').length - 1, 24, "no password field written in another way");
  assert.deepEqual(masked(popup), ["password"]);
  assert.match(popup, /<span class="reveal-field"><input id="password" type="password"[^>]*><button type="button" class="reveal" data-i18n-attr="aria-label:showPassword">/);
  for (const page of ["../src/unlock/unlock.html"]) assert.doesNotMatch(read(page), /type="password"/);
  for (const m of toggled(now)) {
    assert.ok(now.includes(`<span id="${m[2]}"`), `${m[2]} labels the field`);
    assert.doesNotMatch(m[3], /[A-Za-z]{3,}(?![^<]*>)/, "no visible text in the button");
    assert.match(m[3], /class="eye".*class="eye-off"/);
  }
  for (const m of toggled(now)) assert.doesNotMatch(m[0], /aria-pressed/);
  assert.doesNotMatch(ui, /aria-pressed/);
  assert.match(js, /hidePasswords\(form\);\n\s*fields\.forEach\(\(f\) => \{ f\.disabled = false; if \(f\.type === "password" && !kept\) f\.value = ""; \}\);/, "masked before the fields are cleared or kept");
});

// #175: Firefox for Android blocks an invalid form without a message, so these forms are checked by the page.
test("setup, password change and export are checked by CTA, not by the browser", () => {
  for (const id of ["setupForm", "changeForm", "exportForm", "unlockForm", "recoveryForm", "restoreExportForm", "previousForm", "bioForm", "accountForm"]) assert.match(now, new RegExp(`<form id="${id}"[^>]* novalidate`), id);
  assert.match(now, /aria-describedby="exportPasswordRules"[\s\S]{0,1200}<p id="exportPasswordRules" class="note" data-i18n="passwordRules">/);
});
