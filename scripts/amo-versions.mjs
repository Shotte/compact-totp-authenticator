// Read-only AMO check before signing (WP-8, docs/PLAN-WP8-RC-1.1.0.md §4): lists every listed and
// unlisted version of the production add-on and reports whether the planned version is free.
// AMO signs each version number once, so this must pass before `web-ext sign`.
// It only reads (GET); it uploads, signs and changes nothing.
//   WEB_EXT_API_KEY / WEB_EXT_API_SECRET in the environment (scripts/sign-candidate.ps1 sets them)
//   node scripts/amo-versions.mjs 1.0.90
// Exit codes: 0 = free, 1 = already used, 2 = inconclusive (network, authentication, unexpected
// response, missing credentials). Anything but 0 must stop signing.
// Limit: AMO shows deleted versions only to admins. A deleted 1.0.90 would not be listed, but
// AMO would still refuse it at signing time without burning anything.
import { createHmac, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const FIRST = `https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(EXT_ID)}/versions/?filter=all_with_unlisted&page_size=50`;

const b64u = (x) => Buffer.from(x).toString("base64url");
export function jwt(key, secret, now = Math.floor(Date.now() / 1000)) { // AMO API auth: HS256 JWT, 60 s lifetime
  const body = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify({ iss: key, jti: randomUUID(), iat: now, exp: now + 60 }))}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

// -> { status: "free" | "used" | "inconclusive", versions: [{version, channel}], reason? }
export async function checkVersion({ version, key, secret, fetch = globalThis.fetch }) {
  if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) return { status: "inconclusive", versions: [], reason: "invalid version" };
  if (!key || !secret) return { status: "inconclusive", versions: [], reason: "WEB_EXT_API_KEY and WEB_EXT_API_SECRET are not set" };
  const versions = [];
  for (let url = FIRST, pages = 0; url; pages++) {
    if (pages >= 100 || !url.startsWith("https://addons.mozilla.org/")) return { status: "inconclusive", versions, reason: `unexpected pagination: ${url}` };
    let r;
    try { r = await fetch(url, { headers: { Authorization: `JWT ${jwt(key, secret)}` } }); }
    catch (e) { return { status: "inconclusive", versions, reason: `AMO not reachable: ${e?.message ?? e}` }; }
    if (r.status === 401 || r.status === 403) return { status: "inconclusive", versions, reason: `AMO refused the credentials (HTTP ${r.status})` };
    if (!r.ok) return { status: "inconclusive", versions, reason: `AMO answered HTTP ${r.status}` };
    let page;
    try { page = await r.json(); } catch { return { status: "inconclusive", versions, reason: "AMO answer is not JSON" }; }
    if (!Array.isArray(page?.results)) return { status: "inconclusive", versions, reason: "AMO answer has no version list" };
    for (const v of page.results) versions.push({ version: String(v.version), channel: String(v.channel) });
    url = page.next ?? null;
  }
  // A public add-on always has its listed version; an empty list means the filter did not apply.
  if (!versions.length) return { status: "inconclusive", versions, reason: "AMO returned no versions" };
  return { status: versions.some((v) => v.version === version) ? "used" : "free", versions };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const version = process.argv[2];
  const r = await checkVersion({ version, key: process.env.WEB_EXT_API_KEY, secret: process.env.WEB_EXT_API_SECRET });
  if (r.versions.length) console.log(`AMO versions of ${EXT_ID}: ${r.versions.map((v) => `${v.version} (${v.channel})`).join(", ")}`);
  console.log({ free: `OK    ${version} is not registered on AMO`, used: `FAIL  ${version} already exists on AMO: choose the next number`,
    inconclusive: `STOP  AMO check inconclusive: ${r.reason}` }[r.status]);
  process.exit({ free: 0, used: 1, inconclusive: 2 }[r.status]);
}
