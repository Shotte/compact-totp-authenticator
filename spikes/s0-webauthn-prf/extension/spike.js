// S0 biometric feasibility spike (owner authorization 2026-12-03). Test page of a disposable test
// extension: own ID, own storage.local key "s0", synthetic payload only, no access to CTA.
// Steps: environment, host permission, scope tests, enrol (create + PRF), unlock (get + PRF ->
// HKDF -> open the sealed synthetic payload), unlock with another salt, report, reset.
// The report and the visible log never contain the salt, the PRF output or the credential id.
// S1 (1.2.0): target and optional-host variants (build.mjs); revoking the run-time host permission;
// on Chrome/Edge also the extension's own origin as RP ID ("own" mode, stored separately).
import "./compat.js";
import { RP_ID, TARGET, OPTIONAL_HOST } from "./config.js";
import { PAYLOAD, b64u, kekFromPrf, fingerprint, seal, open, flags, sanitize } from "./s0-core.js";

const $ = (id) => document.getElementById(id);
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
const load = async () => (await browser.storage.local.get("s0")).s0 ?? { log: [] };
const save = (s) => browser.storage.local.set({ s0: s });
const status = (t) => { $("status").textContent = t; };

async function record(entry) {
  const s = await load();
  const e = sanitize({ at: new Date().toISOString(), ...entry });
  s.log.push(e);
  await save(s);
  render(s);
  return e;
}
function render(s) {
  $("log").replaceChildren(...s.log.map((e) => { const li = document.createElement("li"); li.textContent = JSON.stringify(e); return li; }));
}
const errorOf = (e) => ({ ok: false, errorName: e?.name ?? "Error", error: String(e?.message ?? e).slice(0, 200) });
const originOf = (cred) => { try { return JSON.parse(new TextDecoder().decode(cred.response.clientDataJSON)).origin; } catch { return null; } };
const timed = async (fn) => { const t0 = performance.now(); const r = await fn(); return { r, durationMs: Math.round(performance.now() - t0) }; };

async function env() {
  const e = { PublicKeyCredential: typeof PublicKeyCredential === "function", userAgent: navigator.userAgent };
  try { e.uvpaa = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (x) { e.uvpaa = `error: ${x.name}`; }
  try { e.capabilities = typeof PublicKeyCredential.getClientCapabilities === "function" ? await PublicKeyCredential.getClientCapabilities() : "not available"; } catch (x) { e.capabilities = `error: ${x.name}`; }
  try { e.browser = (await browser.runtime.getBrowserInfo?.())?.version ?? null; } catch { e.browser = null; }
  e.hostPermission = await browser.permissions.contains({ origins: [`https://${RP_ID}/*`] });
  e.optionalHost = OPTIONAL_HOST;
  return record({ step: "environment", ok: true, env: e, target: TARGET });
}
async function perm() {
  const granted = await browser.permissions.request({ origins: [`https://${RP_ID}/*`] }).catch((e) => `error: ${e.name}`);
  return record({ step: "host permission request", ok: granted === true, permission: granted, target: TARGET });
}
// S1: the user revokes the run-time host permission; afterwards unlock must fail cleanly (SecurityError
// on Firefox, where the RP ID must be covered by a host permission) and CTA would fall back to the password.
async function revoke() {
  const removed = await browser.permissions.remove({ origins: [`https://${RP_ID}/*`] }).catch((e) => `error: ${e.name}`);
  const still = await browser.permissions.contains({ origins: [`https://${RP_ID}/*`] });
  return record({ step: "host permission revoke", ok: removed === true && still === false, permission: { removed, stillGranted: still }, target: TARGET });
}
// Scope tests: these must fail before any biometric prompt (expected SecurityError).
async function scope() {
  const base = { challenge: rnd(32), user: { id: rnd(16), name: "s0-scope", displayName: "S0 scope" }, pubKeyCredParams: [{ type: "public-key", alg: -7 }], timeout: 15_000 };
  // Chrome/Edge accept the extension's own origin as RP ID (tested by enrolling in "own" mode instead).
  const cases = [["no rp.id (extension origin)", { name: "S0" }], ["rp.id not in host_permissions", { id: "example.com", name: "S0" }]];
  for (const [name, rp] of TARGET === "chromium" ? cases.slice(1) : cases) {
    try { await navigator.credentials.create({ publicKey: { ...base, rp } }); await record({ step: `scope: ${name}`, ok: false, expectation: "SecurityError", detail: "UNEXPECTED: accepted" }); }
    catch (e) { await record({ step: `scope: ${name}`, expectation: "SecurityError", ...errorOf(e), ok: e?.name === "SecurityError" }); }
  }
}
async function enroll(own = false) {
  const s = await load();
  const salt = rnd(32), k = own ? "Own" : "", rpMode = own ? "extension-origin" : "domain";
  try {
    const { r: cred, durationMs } = await timed(() => navigator.credentials.create({ publicKey: {
      rp: own ? { name: "CTA S1 spike" } : { id: RP_ID, name: "CTA S0 spike" }, user: { id: rnd(16), name: "s0-synthetic", displayName: "CTA S0 (synthetic)" }, challenge: rnd(32),
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" },
      timeout: 120_000, extensions: { prf: { eval: { first: salt } } } } }));
    const prf = cred.getClientExtensionResults().prf ?? {};
    const out = prf.results?.first ? new Uint8Array(prf.results.first) : null;
    Object.assign(s, { [`credentialId${k}`]: b64u.encode(cred.rawId), [`salt${k}`]: b64u.encode(salt), [`sealed${k}`]: null, [`enrolledFp${k}`]: null });
    if (out) { s[`sealed${k}`] = await seal(await kekFromPrf(out)); s[`enrolledFp${k}`] = await fingerprint(out); out.fill(0); }
    await save(s);
    return record({ step: "enrol", ok: true, durationMs, prfEnabled: prf.enabled ?? null, prfOnCreate: !!out, fp: s[`enrolledFp${k}`], origin: originOf(cred),
      rpId: own ? "(extension origin)" : RP_ID, rpMode, target: TARGET, ...flags(cred.response.getAuthenticatorData?.() ?? new ArrayBuffer(37)) });
  } catch (e) { return record({ step: "enrol", rpMode, target: TARGET, ...errorOf(e) }); }
}
async function getPrf(salt, credentialId, own = false) {
  const { r: a, durationMs } = await timed(() => navigator.credentials.get({ publicKey: {
    ...(own ? {} : { rpId: RP_ID }), challenge: rnd(32), allowCredentials: [{ type: "public-key", id: b64u.decode(credentialId) }],
    userVerification: "required", timeout: 120_000, extensions: { prf: { eval: { first: salt } } } } }));
  const r = a.getClientExtensionResults().prf?.results?.first;
  return { a, durationMs, out: r ? new Uint8Array(r) : null };
}
async function unlock(other = false, own = false) {
  const s0 = await load(), k = own ? "Own" : "", rpMode = own ? "extension-origin" : "domain";
  // the rest of this function works on the chosen credential's fields under their S0 names
  const s = { ...s0, credentialId: s0[`credentialId${k}`], salt: s0[`salt${k}`], sealed: s0[`sealed${k}`], enrolledFp: s0[`enrolledFp${k}`] };
  const persist = (patch) => save({ ...s0, [`sealed${k}`]: patch.sealed, [`enrolledFp${k}`]: patch.enrolledFp });
  if (!s.credentialId) { status(own ? "Erst Schritt 4b (Registrieren, eigene Herkunft)." : "Erst Schritt 4 (Registrieren)."); return null; }
  try {
    const { a, durationMs, out } = await getPrf(other ? rnd(32) : b64u.decode(s.salt), s.credentialId, own);
    const base = { step: other ? "unlock, other salt" : "unlock", rpMode, target: TARGET, durationMs, prfOnGet: !!out, origin: originOf(a), ...flags(a.response.authenticatorData) };
    if (!out) return record({ ...base, ok: false, detail: "no PRF result on get()" });
    const fp = await fingerprint(out), key = await kekFromPrf(out); out.fill(0);
    if (!s.sealed && !other) { await persist({ sealed: await seal(key), enrolledFp: fp }); return record({ ...base, ok: true, fp, detail: "first PRF result: payload sealed" }); }
    const decryptOk = s.sealed ? await open(key, s.sealed) : false;
    return record({ ...base, ok: other ? !decryptOk : decryptOk, fp, sameAsEnrolled: fp === s.enrolledFp, decryptOk,
      expectation: other ? "different fingerprint, payload does not open" : "same fingerprint, payload opens" });
  } catch (e) { return record({ step: other ? "unlock, other salt" : "unlock", rpMode, target: TARGET, ...errorOf(e) }); }
}
async function report() {
  const s = await load();
  const text = JSON.stringify({ spike: "CTA S0/S1 WebAuthn PRF", rpId: RP_ID, target: TARGET, optionalHost: OPTIONAL_HOST, payloadKnown: PAYLOAD.length > 0, entries: s.log }, null, 1);
  $("out").value = text;
  try { await navigator.clipboard.writeText(text); status("Bericht kopiert (ohne Geheimnisse)."); } catch { status("Bericht unten markieren und kopieren."); }
}
async function reset() {
  if (!confirm("Alle S0-Testdaten in dieser Testerweiterung löschen? Der Passkey bleibt im Passwortmanager und muss dort gelöscht werden.")) return;
  await browser.storage.local.remove("s0");
  render({ log: [] });
  status("S0-Testdaten gelöscht. Passkey „CTA S0 (synthetic)“ im Passwortmanager separat löschen.");
}

const run = (fn) => async () => { status("…"); try { const e = await fn(); if (e) status(e.ok ? "OK" : `Nicht OK: ${e.errorName ?? e.detail ?? ""}`); } catch (e) { status(`Fehler: ${e.name}`); } };
$("rpId").textContent = RP_ID;
$("env").onclick = run(env);
$("perm").onclick = run(perm);
$("revoke").onclick = run(revoke);
$("enrollOwn").onclick = run(() => enroll(true));
$("unlockOwn").onclick = run(() => unlock(false, true));
for (const id of ["enrollOwn", "unlockOwn"]) $(id).hidden = TARGET !== "chromium";
$("target").textContent = `${TARGET}${OPTIONAL_HOST ? ", optionale Host-Berechtigung" : ""}`;
$("scope").onclick = run(async () => { await scope(); return { ok: true }; });
$("enroll").onclick = run(enroll);
$("unlock").onclick = run(() => unlock(false));
$("other").onclick = run(() => unlock(true));
$("report").onclick = run(async () => { await report(); return null; });
$("reset").onclick = run(async () => { await reset(); return null; });
load().then(render);
