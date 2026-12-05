import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { checkVersion, jwt } from "../scripts/amo-versions.mjs";

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const pages = (...ps) => { let i = 0; const seen = []; const f = async (url, opts) => { seen.push({ url, auth: opts.headers.Authorization }); return ps[i++]; }; f.seen = seen; return f; };
const P2 = "https://addons.mozilla.org/api/v5/addons/addon/x/versions/?page=2";
const ok = { key: "user:1", secret: "synthetic-secret" };

test("amo-versions: free, used (also on a later page), only GET with a JWT", async () => {
  let f = pages(json({ results: [{ version: "1.0.0", channel: "listed" }, { version: "0.9.6", channel: "unlisted" }], next: null }));
  const r = await checkVersion({ version: "1.0.90", ...ok, fetch: f });
  assert.equal(r.status, "free");
  assert.match(f.seen[0].url, /filter=all_with_unlisted/);
  assert.match(f.seen[0].auth, /^JWT [\w-]+\.[\w-]+\.[\w-]+$/);
  f = pages(json({ results: [{ version: "1.0.0", channel: "listed" }], next: P2 }), json({ results: [{ version: "1.0.90", channel: "unlisted" }], next: null }));
  assert.equal((await checkVersion({ version: "1.0.90", ...ok, fetch: f })).status, "used");
  assert.equal((await checkVersion({ version: "1.0.9", ...ok, fetch: pages(json({ results: [{ version: "1.0.90", channel: "unlisted" }] })) })).status, "free", "exact match only");
});

test("amo-versions: every failure is inconclusive, never free", async () => {
  const cases = [
    [{ fetch: async () => { throw new Error("ENOTFOUND"); } }, /not reachable/],
    [{ fetch: pages(json({ detail: "x" }, 401)) }, /refused the credentials \(HTTP 401\)/],
    [{ fetch: pages(json({ detail: "x" }, 403)) }, /HTTP 403/],
    [{ fetch: pages(json({}, 503)) }, /HTTP 503/],
    [{ fetch: pages({ ok: true, status: 200, json: async () => { throw new SyntaxError("x"); } }) }, /not JSON/],
    [{ fetch: pages(json({ detail: "no list" })) }, /no version list/],
    [{ fetch: pages(json({ results: [] })) }, /no versions/],
    [{ fetch: pages(json({ results: [{ version: "1.0.0" }], next: "https://evil.example/p2" })) }, /unexpected pagination/],
    [{ key: "" }, /not set/],
  ];
  for (const [over, re] of cases) {
    const r = await checkVersion({ version: "1.0.90", ...ok, fetch: async () => assert.fail("no request"), ...over });
    assert.equal(r.status, "inconclusive", String(re));
    assert.match(r.reason, re);
  }
});

test("amo-versions: JWT is HS256 over header.payload with a 60 s lifetime", () => {
  const [h, p, s] = jwt("user:1", "synthetic-secret", 1000).split(".");
  assert.deepEqual(JSON.parse(Buffer.from(h, "base64url")), { alg: "HS256", typ: "JWT" });
  const body = JSON.parse(Buffer.from(p, "base64url"));
  assert.equal(body.iss, "user:1"); assert.equal(body.exp - body.iat, 60);
  assert.equal(s, createHmac("sha256", "synthetic-secret").update(`${h}.${p}`).digest("base64url"));
});
