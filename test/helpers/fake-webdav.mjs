// In-memory WebDAV server for the shared vault tests: a fetch() stand-in plus the same logic as a
// request handler (used over HTTPS by the browser check). `rules` switches faults on.

// Like Nextcloud, a file written twice within one second keeps its version tag. `clock.t` stands still
// unless the transport pauses, so unit tests always run in that hardest case.
export function fakeWebdav({ user = "tester", password = "synthetic-app-password", now = null } = {}) {
  const clock = { t: 1_800_000_000_000 }, time = () => Math.floor((now ? now() : clock.t) / 1000);
  const files = new Map(), changed = new Map(), log = [], rules = { ignoreConditions: false, noTag: false, locked: 0, offline: false, weak: false, fail: 0, beforePut: null, lost: null, denied: false, cutPut: false, pretend: false, failRead: false };
  const tag = (url) => `"${url.length}-${changed.get(url)}"`;
  const http = (seconds) => new Date(seconds * 1000).toUTCString();
  function handle(method, url, headers, body) {
    log.push(`${method} ${new URL(url).pathname}`);
    if (rules.fail) return { status: rules.fail };
    if (headers.authorization !== `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`) return { status: 401 };
    if (method === "PUT" && rules.beforePut && !url.includes(".test-")) { const f = rules.beforePut; rules.beforePut = null; f(files, url); if (rules.fail) return { status: rules.fail }; }
    if (rules.locked > 0) { rules.locked--; return { status: 423 }; }
    const old = files.get(url), etag = old === undefined ? null : tag(url);
    if (method === "GET") return old === undefined ? { status: 404 } : { status: 200, body: old, headers: rules.noTag ? {} : {
      etag: rules.weak ? `W/${etag.replace(/"$/, '-gzip"')}` : etag, "last-modified": http(changed.get(url)), date: http(time()) } };
    if (method === "DELETE") { files.delete(url); return { status: 204 }; }
    if (method !== "PUT") return { status: 405 };
    if (!rules.ignoreConditions) {
      if (headers["if-none-match"] === "*" && old !== undefined) return { status: 412 };
      if (headers["if-match"] && headers["if-match"] !== etag) return { status: 412 };
    }
    files.set(url, body);
    changed.set(url, time());
    return { status: old === undefined ? 201 : 204 };
  }
  const fetch = async (url, { method, headers, body, redirect, credentials }) => {
    if (rules.offline) throw new TypeError("offline");
    if (redirect !== "error" || credentials !== "omit") throw new Error("unsafe request options");
    const real = !url.includes(".test-");
    if (method === "PUT" && real) {
      if (rules.cutPut) { rules.cutPut = false; throw new TypeError("connection lost"); }
      if (rules.pretend) return new Response(null, { status: 204 });
      if (rules.failRead) rules.failRead = "now";
    }
    if (method === "GET" && rules.failRead === "now") throw new TypeError("connection lost");
    const r = handle(method, url, Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])), body);
    if (method === "PUT" && rules.lost && !url.includes(".test-")) { const f = rules.lost; rules.lost = null; if (typeof f === "function") f(); throw new TypeError("answer lost"); }
    return new Response(r.body ?? null, { status: r.status, headers: r.headers });
  };
  return { files, changed, clock, log, rules, handle, fetch, pause: async () => { clock.t += 1000; } };
}
