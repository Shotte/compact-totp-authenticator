// In-memory WebDAV server for the shared vault tests: a fetch() stand-in plus the same logic as a
// request handler (used over HTTPS by the browser check). `rules` switches faults on.
import { createHash } from "node:crypto";

export function fakeWebdav({ user = "tester", password = "synthetic-app-password" } = {}) {
  const files = new Map(), log = [], rules = { ignoreConditions: false, noTag: false, coarse: false, offline: false, weak: false, fail: 0, beforePut: null };
  // coarse: like Nextcloud for writes within one second, the tag depends on the size only
  const tag = (t) => rules.coarse ? `"size-${t.length}"` : `"${createHash("sha256").update(t).digest("hex").slice(0, 16)}"`;
  function handle(method, url, headers, body) {
    log.push(`${method} ${new URL(url).pathname}`);
    if (rules.fail) return { status: rules.fail };
    if (headers.authorization !== `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`) return { status: 401 };
    if (method === "PUT" && rules.beforePut && !url.includes(".test-")) { const f = rules.beforePut; rules.beforePut = null; f(files, url); if (rules.fail) return { status: rules.fail }; }
    const old = files.get(url), etag = old === undefined ? null : tag(old);
    if (method === "GET") return old === undefined ? { status: 404 } : { status: 200, body: old, headers: rules.noTag ? {} : { etag: rules.weak ? `W/${etag.replace(/"$/, '-gzip"')}` : etag } };
    if (method === "DELETE") { files.delete(url); return { status: 204 }; }
    if (method !== "PUT") return { status: 405 };
    if (!rules.ignoreConditions) {
      if (headers["if-none-match"] === "*" && old !== undefined) return { status: 412 };
      if (headers["if-match"] && headers["if-match"] !== etag) return { status: 412 };
    }
    files.set(url, body);
    return { status: old === undefined ? 201 : 204 };
  }
  const fetch = async (url, { method, headers, body, redirect, credentials }) => {
    if (rules.offline) throw new TypeError("offline");
    if (redirect !== "error" || credentials !== "omit") throw new Error("unsafe request options");
    const r = handle(method, url, Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])), body);
    return new Response(r.body ?? null, { status: r.status, headers: r.headers });
  };
  return { files, log, rules, handle, fetch };
}
