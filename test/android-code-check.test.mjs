// The Android Q-confirm code comparison (test/android/code-check.mjs): exact for the reported time
// step, robust against a period boundary, and still strict about wrong codes and wrong steps.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkCode } from "./android/code-check.mjs";
import { totp } from "../src/lib/totp.js";
import { decodeBase32 } from "../src/lib/base32.js";

const secret = decodeBase32("JBSWY3DPEHPK3PXP"); // RFC-style synthetic test secret
const at = async (t, o = {}) => { const r = await totp(secret, { time: t, ...o }); return { code: r.code, validUntil: r.validUntil }; };

test("code-check: a correct code for the current step matches", async () => {
  const t = 1_800_000_010_000;
  assert.equal((await checkCode(await at(t), secret, {}, t, t + 200)).match, true);
});

test("code-check: a period boundary between the product and the test no longer gives a false mismatch", async () => {
  const sent = 1_799_999_999_900, answered = 1_800_000_000_100; // 1_800_000_000_000 is a multiple of 30 s: a step boundary
  assert.equal(Math.floor(sent / 30000) !== Math.floor(answered / 30000), true);
  const productEntry = await at(sent); // the product computed in the earlier step
  const naive = (await totp(secret, { time: answered + 50 })).code;
  assert.notEqual(productEntry.code, naive, "the old comparison would have failed here");
  const r = await checkCode(productEntry, secret, {}, sent, answered);
  assert.deepEqual([r.match, r.boundaryCrossed], [true, true]);
});

test("code-check: wrong codes, stale or future steps and wrong parameters still fail", async () => {
  const t = 1_800_000_015_000, e = await at(t);
  assert.equal((await checkCode({ ...e, code: e.code === "000000" ? "000001" : "000000" }, secret, {}, t, t)).match, false, "wrong code");
  assert.equal((await checkCode(await at(t - 30_000), secret, {}, t, t)).match, false, "stale step");
  assert.equal((await checkCode(await at(t + 30_000), secret, {}, t, t)).match, false, "future step");
  assert.equal((await checkCode(await at(t, { digits: 8 }), secret, { digits: 6 }, t, t)).match, false, "8-digit code checked as 6");
  assert.equal((await checkCode({ code: e.code }, secret, {}, t, t)).match, false, "no validUntil");
});
