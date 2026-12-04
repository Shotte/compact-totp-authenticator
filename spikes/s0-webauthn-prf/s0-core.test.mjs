// S0 spike helpers: key derivation from a (synthetic) PRF output, sealing, fingerprints, report
// sanitizing and RP ID validation. Node has Web Crypto, so the same code runs here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kekFromPrf, seal, open, fingerprint, sanitize, validRpId, flags, b64u, PAYLOAD } from "./extension/s0-core.js";

const prfA = new Uint8Array(32).fill(7), prfB = new Uint8Array(32).fill(8); // synthetic stand-ins

test("S0: the same PRF output reopens the sealed payload; another output does not", async () => {
  const sealed = await seal(await kekFromPrf(prfA));
  assert.equal(await open(await kekFromPrf(prfA), sealed), true);
  assert.equal(await open(await kekFromPrf(prfB), sealed), false);
  assert.equal(await open(await kekFromPrf(prfA), { ...sealed, ct: b64u.encode(new Uint8Array(40)) }), false, "tampered");
  assert.equal(JSON.stringify(sealed).includes(PAYLOAD), false);
});

test("S0: fingerprints compare outputs without revealing them", async () => {
  assert.equal(await fingerprint(prfA), await fingerprint(prfA.slice()));
  assert.notEqual(await fingerprint(prfA), await fingerprint(prfB));
  assert.match(await fingerprint(prfA), /^[0-9a-f]{16}$/);
});

test("S0: report entries keep only non-secret fields", () => {
  const e = sanitize({ step: "unlock", ok: true, fp: "0011223344556677", salt: "SECRET", prf: "SECRET", credentialId: "ID", detail: "x" });
  assert.deepEqual(Object.keys(e).sort(), ["detail", "fp", "ok", "step"]);
});

test("S0: RP ID must be a registrable host name", () => {
  for (const ok of ["s0.example.org", "a-b.example.co.uk"]) assert.equal(validRpId(ok), true, ok);
  for (const bad of ["", "localhost", "https://x.org", "x.org/path", "x.org:443", "10.0.2.2", "-x.org", "x..org", "UPPER.org"]) assert.equal(validRpId(bad), false, bad);
});

test("S0: authenticator data flags", () => {
  const a = new Uint8Array(37); a[32] = 0x05; // UP + UV
  assert.deepEqual(flags(a), { up: true, uv: true, backupEligible: false, backedUp: false });
});
