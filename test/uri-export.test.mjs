// F2 (#105, owner approval 2026-12-14): otpauth link list export. Round trip through CTA's own
// importer, the loss cases, the plaintext-export authorization and the page wiring. Synthetic data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { uriListExport } from "../src/lib/export.js";
import { parseUriList } from "../src/lib/import-formats.js";
import { parseOtpauth, MAX_URI_LENGTH } from "../src/lib/otpauth.js";
import { createService } from "../src/lib/service.js";
import { syntheticSecret } from "./helpers/fixtures.mjs";
import { fakeArea, fakeAlarms, clock } from "./helpers/fakes.mjs";

const NAMES = ["GitHub (me@example.org)", "Plain", "A:B", "A:B (c)", "Same (Same)", "x/y ? & = % +", "Ünïcödé (ä@ö.de)",
  "GitHub ( spaced )", "Trailing (x) ", "(only)", "Ω".repeat(100)];
const PARAMS = [["SHA-1", 6, 30], ["SHA-256", 8, 60], ["SHA-512", 7, 15]];
const accounts = NAMES.map((name, i) => {
  const [algorithm, digits, period] = PARAMS[i % 3];
  return { id: `id${i}`, name: name.trim(), url: "https://example.org/login", secret: syntheticSecret(300 + i), algorithm, digits, period, favorite: i === 0 };
});

test("round trip: CTA's own import gives back every name, secret and parameter; one link per line", () => {
  const text = uriListExport(accounts);
  assert.equal(text.endsWith("\n"), true);
  const lines = text.trim().split("\n");
  assert.equal(lines.length, accounts.length);
  for (const l of lines) assert.ok(l.length <= MAX_URI_LENGTH && l.startsWith("otpauth://totp/") && !l.includes("+"), l);
  const back = parseUriList(text, 1000);
  assert.deepEqual(back.map((e) => [e.name, e.key, e.params.algorithm, e.params.digits, e.params.period]),
    accounts.map((a) => [a.name, a.secret, a.algorithm, a.digits, a.period]));
});

test("loss cases: no site URL, no favorite, no order data; the issuer is set for 'Issuer (account)' names", () => {
  const text = uriListExport(accounts);
  assert.equal(/example\.org\/login|favorite|order/.test(text), false);
  const first = parseOtpauth(text.split("\n")[0]);
  assert.deepEqual([first.issuer, first.account], ["GitHub", "me@example.org"]);
});

const PW = "correct horse battery staple";
const ok = (r) => { assert.equal(r.ok, true, JSON.stringify(r)); return r.result; };
const err = (r) => { assert.equal(r.ok, false, JSON.stringify(r)); return r.reason ? `${r.error}:${r.reason}` : r.error; };

test("service: kind 'uris' needs the confirmation and the master password; no backup mark", async () => {
  const env = { session: fakeArea(), local: fakeArea(), alarms: fakeAlarms(), clk: clock() };
  const svc = createService({ session: env.session, local: env.local, alarms: env.alarms, now: env.clk.now });
  const call = (cmd, a = {}) => svc.handle({ cmd, ...a });
  ok(await call("setup", { password: PW, confirm: PW }));
  ok(await call("addAccount", { revision: 1, account: { name: "Example (user)", secret: syntheticSecret(399), url: "example.org" } }));
  assert.equal(err(await call("exportVault", { kind: "uris", password: PW })), "invalid:confirmation");
  assert.equal(err(await call("exportVault", { kind: "uris", password: "wrong password here", confirmed: true })), "invalid:current-password");
  const r = ok(await call("exportVault", { kind: "uris", password: PW, confirmed: true }));
  assert.match(r.fileName, /^cta-otpauth-links-\d{4}-\d{2}-\d{2}\.txt$/);
  assert.equal(r.count, 1);
  assert.equal(r.backup, undefined, "not a backup: the reminder is not offered");
  assert.equal(parseOtpauth(r.text.trim()).name, "Example (user)");
});

test("options page: fourth export kind with the interoperability note, 8 locales", () => {
  const html = readFileSync(new URL("../src/options/options.html", import.meta.url), "utf8");
  assert.match(html, /name="kind" value="uris"/);
  assert.match(html, /id="exportUrisNote"/);
  assert.equal((html.match(/name="kind" value=/g) ?? []).length, 4, "exactly one additional format (D-F4)");
  const js = readFileSync(new URL("../src/options/options.js", import.meta.url), "utf8");
  assert.match(js, /\$\("exportUrisNote"\)\.hidden = kind !== "uris"/);
  for (const l of ["de", "en", "es", "fr", "it", "nl", "pl", "pt_BR"]) {
    const m = JSON.parse(readFileSync(new URL(`../src/_locales/${l}/messages.json`, import.meta.url), "utf8"));
    assert.ok(m.exportUris?.message && m.exportUrisNote?.message, l);
  }
});

test("the synthetic fixture for the manual app checks is current and readable by CTA", () => {
  const text = readFileSync(new URL("./fixtures/otpauth-links-f2-synthetic.txt", import.meta.url), "utf8");
  assert.deepEqual(parseUriList(text, 1000).map((e) => e.name), ["Example (f2-test@example.org)", "Beispiel Bank (f2-konto)", "F2 Test: Sonderzeichen"]);
});
