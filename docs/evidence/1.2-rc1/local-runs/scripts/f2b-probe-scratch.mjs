// SCRATCH: F2 part B probe, authenticator.cc (authenticator@mymindstorm 8.0.2 from AMO) in a headless throwaway profile.
import { resolve } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { launchFirefox, sleep } from "./bidi.mjs";
import { totp } from "../../src/lib/totp.js";
import { decodeBase32 } from "../../src/lib/base32.js";
const [XPI, OUT, PAGE = "view/import.html"] = process.argv.slice(2);
const FIXTURE = resolve("test/fixtures/otpauth-links-f2-synthetic.txt");
const lines = readFileSync(FIXTURE, "utf8").split(/\r?\n/).filter((l) => l.startsWith("otpauth://"));
const ff = await launchFirefox({ firefox: "C:/Program Files/Mozilla Firefox/firefox.exe", port: 9349, args: ["-headless"], prefs: { "extensions.autoDisableScopes": 0 } });
const call = (m, p) => ff.call(m, p);
await call("session.new", { capabilities: {} });
const ev = async (ctx, src) => { const r = await call("script.evaluate", { target: { context: ctx }, awaitPromise: true, expression: `(${src})().then((v) => JSON.stringify(v ?? null))` }); if (r.type === "exception") throw new Error(r.exceptionDetails.text); return JSON.parse(r.result.value); };
try {
  const top = (await call("browsingContext.getTree", { "moz:scope": "chrome" })).contexts[0].context;
  const uuid = await ev(top, `async () => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(${JSON.stringify(resolve(XPI))});
    const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs"); const i = await AddonManager.getInstallForFile(f); const a = await i.install();
    return JSON.parse(Services.prefs.getStringPref("extensions.webextensions.uuids", "{}"))["authenticator@mymindstorm"]; }`);
  const t = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: t, url: `moz-extension://${uuid}/${PAGE}`, wait: "complete" });
  await sleep(2500);
  const dump = (ctx) => ev(ctx, `async () => ({ text: document.body.innerText.slice(0, 1500), controls: [...document.querySelectorAll("button, input, textarea, select, a, label")].slice(0, 60).map((e) => e.tagName + "#" + e.id + "." + e.className + " [" + (e.innerText || e.value || e.type || "").trim().slice(0, 40) + "]") })`);
  await ev(t, `async () => { document.getElementById("import_code_radio").click(); return true; }`);
  await sleep(800);
  const enc = await ev(t, `async () => document.getElementById("encryptedCode").checked`);
  if (enc) await ev(t, `async () => { document.getElementById("encryptedCode").click(); return true; }`);
  await ev(t, `async () => { const a = document.querySelector("textarea"); a.value = ${JSON.stringify(lines.join("\n"))}; a.dispatchEvent(new Event("input", { bubbles: true })); return true; }`);
  await ev(t, `async () => { [...document.querySelectorAll("button")].find((b) => /Text-Sicherung importieren|Import Text Backup/i.test(b.innerText)).click(); return true; }`);
  await sleep(2500);
  const afterImport = await dump(t).catch(() => ({ text: "(import tab closed itself after the import)" }));
  const pop = (await call("browsingContext.create", { type: "tab" })).context;
  await call("browsingContext.navigate", { context: pop, url: `moz-extension://${uuid}/view/popup.html`, wait: "complete" });
  await sleep(3000);
  const view = await ev(pop, `async () => ({ now: Date.now(), text: document.body.innerText.slice(0, 2000), entries: [...document.querySelectorAll(".entry")].map((e) => ({ issuer: e.querySelector(".issuer")?.innerText, account: e.querySelector(".issuerAccount, .account")?.innerText, code: e.querySelector(".code")?.innerText?.replace(/\\s/g, "") })) })`);
  // Expected codes from the fixture at the time of the read (CTA's own RFC 6238 implementation).
  const expected = [];
  for (const l of lines) {
    const u = new URL(l); const q = u.searchParams;
    const algorithm = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" }[q.get("algorithm") ?? "SHA1"];
    const digits = Number(q.get("digits") ?? 6), period = Number(q.get("period") ?? 30);
    expected.push({ label: decodeURIComponent(u.pathname.replace(/^\/\/totp\//, "")), digits, period, algorithm,
      code: (await totp(decodeBase32(q.get("secret")), { time: view.now, algorithm, digits, period })).code });
  }
  const codes = view.entries.map((e) => e.code);
  const matched = expected.filter((x) => codes.includes(x.code)).length;
  const result = { app: "Authenticator (authenticator.cc) 8.0.2, authenticator@mymindstorm, AMO sha256:dbab9194...2a62", firefox: await ev(top, `async () => Services.appinfo.version`),
    afterImport: afterImport.text, entries: view.entries.map((e) => ({ ...e, code: e.code ? "present" : null })), expected: expected.map(({ code, ...r }) => r), matched, total: expected.length,
    perEntry: expected.map((x) => ({ label: x.label, match: codes.includes(x.code) })) };
  console.log(JSON.stringify(result, null, 1));
  writeFileSync(OUT, JSON.stringify(result, null, 2));
} finally { await ff.close().catch(() => {}); }
