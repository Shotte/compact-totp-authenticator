// Read-only AMO check before signing (WP-8, docs/PLAN-WP8-RC-1.1.0.md §4): lists every listed and
// unlisted version of the production add-on and fails if the planned version already exists.
// AMO signs each version number once, so this must pass before `web-ext sign`.
// It only reads (GET); it uploads, signs and changes nothing.
//   $env:WEB_EXT_API_KEY / $env:WEB_EXT_API_SECRET set as for signing (never on the command line)
//   node scripts/amo-versions.mjs 1.0.90
// Limit: AMO shows deleted versions only to admins. A deleted 1.0.90 would not be listed, but
// AMO would still refuse it at signing time without burning anything.
import { createHmac, randomUUID } from "node:crypto";

const EXT_ID = "{f587432b-b553-483e-b08d-4feac6378113}";
const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) { console.error("usage: node scripts/amo-versions.mjs <x.y.z>"); process.exit(2); }
const key = process.env.WEB_EXT_API_KEY, secret = process.env.WEB_EXT_API_SECRET;
if (!key || !secret) { console.error("WEB_EXT_API_KEY and WEB_EXT_API_SECRET must be set in this window"); process.exit(2); }

const b64u = (x) => Buffer.from(x).toString("base64url");
function jwt() { // AMO API auth: HS256 JWT, 60 s lifetime (addons-server docs, "Authentication (External)")
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify({ iss: key, jti: randomUUID(), iat: now, exp: now + 60 }))}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

const versions = [];
let url = `https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(EXT_ID)}/versions/?filter=all_with_unlisted&page_size=50`;
while (url) {
  const r = await fetch(url, { headers: { Authorization: `JWT ${jwt()}` } });
  if (!r.ok) { console.error(`AMO ${r.status}: ${(await r.text()).slice(0, 300)}`); process.exit(2); }
  const page = await r.json();
  for (const v of page.results) versions.push(`${v.version} (${v.channel})`);
  url = page.next;
}
console.log(`AMO versions of ${EXT_ID}: ${versions.join(", ") || "(none)"}`);
const taken = versions.some((v) => v.startsWith(`${version} `));
console.log(taken ? `FAIL  ${version} already exists on AMO: choose the next number` : `OK    ${version} is not registered on AMO`);
process.exit(taken ? 1 : 0);
