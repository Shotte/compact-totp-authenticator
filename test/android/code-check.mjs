// Q-confirm (run 47188369408): the test computed its expected code with its own Date.now() after
// getCodes, so a 30 s period boundary between the two gave codeMatches:false for a correct code.
// The expected code is now computed for the time step the product reported (validUntil marks its
// end), and that step must be the one current when the request was sent or answered. A wrong
// code, or a code for a stale or future step, still fails.
import { totp } from "../../src/lib/totp.js";

export async function checkCode(entry, secret, { algorithm = "SHA-1", digits = 6, period = 30 } = {}, sentAt, answeredAt) {
  const ms = period * 1000;
  const step = Number.isFinite(entry?.validUntil) ? entry.validUntil / ms - 1 : NaN;
  const current = Number.isInteger(step) && (step === Math.floor(sentAt / ms) || step === Math.floor(answeredAt / ms));
  const want = current ? (await totp(secret, { algorithm, digits, period, time: step * ms })).code : null;
  return { match: current && entry.code === want, currentStep: current, boundaryCrossed: Math.floor(sentAt / ms) !== Math.floor(answeredAt / ms) };
}
