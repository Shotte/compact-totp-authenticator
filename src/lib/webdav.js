// WebDAV transport for the shared vault (#24). One file (and a short-lived test file beside it) in the
// folder the user configured; HTTPS only, no cookies, no redirects. Knows nothing about vaults or keys.
import { InputError } from "./accounts.js";

export const FILE_NAME = "cta-shared-vault.json";
const TIMEOUT_MS = 20_000;

// The file's address from what the user typed. A WebDAV address is used as it is; anything else is
// taken as the address of a Nextcloud, whose files are at /remote.php/dav/files/<user>/.
export function fileUrl(address, user) {
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(address.trim()) ? address.trim() : `https://${address.trim()}`); } catch { throw new InputError("sync-address"); }
  if (u.protocol !== "https:" || u.username || u.password || !u.hostname) throw new InputError("sync-address");
  let path = u.pathname.replace(/\/index\.php(\/.*)?$/, "").replace(/\/+$/, "");
  if (!/\/(web)?dav(\/|$)/i.test(path)) path += `/remote.php/dav/files/${encodeURIComponent(user)}`;
  return `${u.origin}${path}/${FILE_NAME}`;
}
// The host permission for it (permissions have no port).
export const originOf = (url) => `https://${new URL(url).hostname}/*`;
// Does a host pattern the browser reports as granted include this server?
export function covers(pattern, url) {
  const host = new URL(url).hostname, [, to] = /^(?:\*|https):\/\/([^/]+)\/\*$/.exec(pattern === "<all_urls>" ? "*://*/*" : pattern) ?? [];
  return !!to && (to === "*" || to === host || (to.startsWith("*.") && `.${host}`.endsWith(to.slice(1))));
}
// What the user grants for this server. Firefox also asks for its data consent (encrypted vault, server
// login); Chromium has no such permission and refuses a request that names it (#193).
export const accessTo = (url) => ({ origins: [originOf(url)],
  ...(browser.runtime.getManifest().browser_specific_settings ? { data_collection: ["authenticationInfo"] } : {}) });

// Proxies that compress a response weaken the tag (W/"x", "x-gzip"); Nextcloud repeats it in OC-ETag.
function tagOf(r) {
  const tag = (r.headers.get("oc-etag") ?? r.headers.get("etag") ?? "").trim().replace(/^W\//, "").replace(/-(gzip|br)"$/, '"');
  if (!/^"[^"]+"$/.test(tag)) throw new InputError("sync-unsafe"); // no safe way to write here
  return tag;
}

// Nextcloud keeps a file's version tag when it is written twice within one second (seen with 35.0.4), so a
// conditional write could miss an update. A tag is only relied on if the server's clock is at least two
// seconds past the file's last change: every later write then gets another tag (RFC 9110, 8.8.2.2).
function isSettled(r) {
  const [changed, date] = ["last-modified", "date"].map((h) => Date.parse(r.headers.get(h) ?? ""));
  return !(date - changed < 2000); // without these headers there is nothing to wait for
}

export function createWebdav({ fetch: doFetch, allowed = async () => true, maxLength, pause = () => new Promise((ok) => setTimeout(ok, 1000 + Math.random() * 1000)) }) { // random: two devices must not retry in step
  async function request(conn, method, { url = conn.url, headers = {}, body } = {}) {
    const auth = btoa(String.fromCharCode(...new TextEncoder().encode(`${conn.user}:${conn.password}`)));
    if (!(await allowed(url))) throw new InputError("sync-permission"); // withdrawn in the browser: nothing is sent
    let r;
    try {
      r = await doFetch(url, { method, body, headers: { ...headers, Authorization: `Basic ${auth}` },
        credentials: "omit", redirect: "error", cache: "no-store", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch { throw new InputError("sync-network"); }
    if (r.status === 401 || r.status === 403) throw new InputError("sync-login");
    return r;
  }
  const failed = (r) => new InputError(r.status === 507 ? "sync-full" : "sync-server");

  // { text, tag, settled }, or null if there is no file. Write only over a settled version.
  async function read(conn, url) {
    let r = await request(conn, "GET", { url });
    for (let i = 0; r.status === 423 && i < 5; i++) { await pause(); r = await request(conn, "GET", { url }); }
    if (r.status === 404) return null;
    if (r.status !== 200) throw failed(r);
    if (Number(r.headers.get("content-length")) > maxLength) throw new InputError("sync-damaged");
    let text;
    try { text = await r.text(); } catch { throw new InputError("sync-network"); }
    if (text.length > maxLength) throw new InputError("sync-damaged");
    return { text, tag: tagOf(r), settled: isSettled(r) };
  }
  // tag null: create only. False if the server refused: not the expected file, or being written.
  async function write(conn, text, tag, url) {
    const r = await request(conn, "PUT", { url, body: text, headers: { "Content-Type": "application/octet-stream", ...(tag ? { "If-Match": tag } : { "If-None-Match": "*" }) } });
    if (r.status === 412) return false;
    if (r.status === 423) { await pause(); return false; } // locked: another device is writing right now
    if (![200, 201, 204].includes(r.status)) throw failed(r);
    return true;
  }
  return {
    read: (conn) => read(conn), write: (conn, text, tag) => write(conn, text, tag), pause,

    // Proves on this server that a conditional write is honored, before anything relies on it.
    async check(conn) {
      const part = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const url = `${conn.url}.test-${part}`;
      const must = (ok) => { if (!ok) throw new InputError("sync-unsafe"); };
      try {
        if (!(await write(conn, "1", null, url))) throw new InputError("sync-server");
        let first = await read(conn, url);
        for (let i = 0; first && !first.settled && i < 5; i++) { await pause(); first = await read(conn, url); }
        must(first?.settled);
        const { tag } = first;
        must(!(await write(conn, "2", null, url)));  // exists: must be refused
        must(await write(conn, "3", tag, url));      // current: must be accepted
        must(!(await write(conn, "4", tag, url)));   // outdated: must be refused
        must((await read(conn, url))?.text === "3");
      } finally {
        await request(conn, "DELETE", { url }).catch(() => {}); // a leftover holds one digit
      }
    },
  };
}
