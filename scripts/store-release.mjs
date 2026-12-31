// Chrome Web Store (API v2) and Edge Add-ons (Update API v1.1): status, package upload, submission, public check.
//   node scripts/store-release.mjs <chrome|edge> <status|upload|submit|resolve|verify> --version 1.3.0 --zip <file> --sha256 <hash>
//     upload  --no-other-draft      the owner saw in the dashboard that no other draft or submission exists
//     submit  --listing-saved       the owner saved and checked texts and images; Edge also: --notes <file>
//     resolve <upload|submit> <yes|no>   after an unknown outcome: what the dashboard shows
//     verify  --texts <STORE-DESCRIPTIONS file>
// Credentials only in the environment: CWS_TOKEN, CWS_PUBLISHER_ID; EDGE_CLIENT_ID, EDGE_API_KEY, EDGE_PRODUCT_ID.
// No API shows a saved draft, and Edge shows no submission without its operation ID. So every write is recorded
// in a state file (<zip folder>/store-release/) BEFORE it is sent; after a timeout nothing is sent again until the
// outcome is known. Descriptions and images have no API in either store. Exit: 0 done, 1 stopped, 2 outcome unknown.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ITEM = { chrome: "nlhedlfeagijdbndopfnpgpggeogpoko", edge: "ccpfliopooccdcimghfdpldnnlkibnbj" };
const CWS = "https://chromewebstore.googleapis.com", EDGE = "https://api.addons.microsoftedge.microsoft.com/v1/products";
const words = (s) => (s.match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");
const newer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 4; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };
class Stop extends Error { constructor(message, code = 1) { super(message); this.code = code; } }

export async function run(argv, { env = process.env, fetch = globalThis.fetch, log = console.log, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  try { await main(argv, { env, fetch, log, sleep }); return 0; }
  catch (e) { if (!(e instanceof Stop)) throw e; log(`${e.code === 2 ? "UNKNOWN" : "STOP"}  ${e.message}`); return e.code; }
}

async function main([store, command, ...rest], { env, fetch, log, sleep }) {
  const opt = (n) => { const i = rest.indexOf(`--${n}`); if (i < 0 || !rest[i + 1]) throw new Stop(`--${n} is missing`); return rest[i + 1]; };
  if (!ITEM[store] || !["status", "upload", "submit", "resolve", "verify"].includes(command)) throw new Stop("usage: see the head of this file");
  const version = opt("version");

  const http = async (url, init = {}) => {
    try { return await fetch(url, { redirect: "error", signal: AbortSignal.timeout(180_000), ...init }); }
    catch (e) { throw new Stop(`no answer from ${new URL(url).host}: ${e.message}`, 2); }
  };
  const need = (...names) => { const m = names.filter((n) => !env[n]); if (m.length) throw new Stop(`not set: ${m.join(", ")}`); };
  const text = async (r) => (await r.text().catch(() => "")).slice(0, 600);
  const read = async (url, headers) => { const r = await http(url, { headers }); if (!r.ok) throw new Stop(`HTTP ${r.status} ${await text(r)}`); return r.json(); };

  // --- public state, no credentials
  const publicVersion = async () => {
    if (store === "edge") return (await read(`https://microsoftedge.microsoft.com/addons/getproductdetailsbycrxid/${ITEM.edge}?hl=en-US&gl=US`)).version;
    const r = await http(`https://clients2.google.com/service/update2/crx?response=updatecheck&prodversion=148.0&acceptformat=crx3&x=id%3D${ITEM.chrome}%26v%3D0.0.1%26uc`);
    return (await r.text()).match(/<updatecheck[^>]* version="([\d.]+)"/)?.[1] ?? "unknown";
  };
  // --- account state
  const cwsName = () => { need("CWS_TOKEN", "CWS_PUBLISHER_ID"); return `publishers/${env.CWS_PUBLISHER_ID}/items/${ITEM.chrome}`; };
  const cwsAuth = () => ({ Authorization: `Bearer ${env.CWS_TOKEN}` });
  const cwsStatus = async () => {
    const s = await read(`${CWS}/v2/${cwsName()}:fetchStatus`, cwsAuth());
    const rev = (r) => r && { state: r.state, version: r.distributionChannels?.[0]?.crxVersion };
    return { published: rev(s.publishedItemRevisionStatus), submitted: rev(s.submittedItemRevisionStatus), upload: s.lastAsyncUploadState, takenDown: !!s.takenDown, warned: !!s.warned };
  };
  const edgeUrl = () => { need("EDGE_CLIENT_ID", "EDGE_API_KEY", "EDGE_PRODUCT_ID"); return `${EDGE}/${env.EDGE_PRODUCT_ID}/submissions`; };
  const edgeAuth = () => ({ Authorization: `ApiKey ${env.EDGE_API_KEY}`, "X-ClientID": env.EDGE_CLIENT_ID });

  if (command === "verify") return verify({ store, version, file: opt("texts"), publicVersion, read, http, log });

  const zip = resolve(opt("zip")), sha256 = opt("sha256").toLowerCase(), bytes = readFileSync(zip);
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw new Stop("the ZIP does not have the approved SHA-256");
  const file = join(dirname(zip), "store-release", `${store}-${version}.json`);
  let state = { store, version, sha256 };
  try { state = JSON.parse(readFileSync(file, "utf8")); } catch (e) { if (e.code !== "ENOENT") throw new Stop(`state file not readable: ${file}`); }
  if (state.sha256 !== sha256) throw new Stop(`the state file belongs to another package: ${file}`);
  const save = (step, value) => { state[step] = value && { ...value, at: new Date().toISOString() }; mkdirSync(dirname(file), { recursive: true }); writeFileSync(file + ".tmp", JSON.stringify(state, null, 2)); renameSync(file + ".tmp", file); };
  const unknown = (step) => new Stop(`the outcome of the ${step} is not known. Nothing is sent again. Look in the dashboard, then: resolve ${step} <yes|no>`, 2);

  // Sends one write. A refusal (4xx) is final; a timeout or 5xx leaves "started" behind and stops.
  const send = async (step, url, init) => {
    save(step, { state: "started" });
    const r = await http(url, { method: "POST", ...init }).catch((e) => { log(e.message); throw unknown(step); });
    if (r.status >= 500 || r.status === 408) { log(`HTTP ${r.status} ${await text(r)}`); throw unknown(step); }
    if (!r.ok) { const t = await text(r); save(step, undefined); throw new Stop(`${step} refused: HTTP ${r.status} ${t}`); }
    return r;
  };
  const poll = async (check) => { for (let i = 0; i < 40; i++) { const r = await check(); if (r) return r; await sleep(5000); } throw new Stop("still being processed. Run the same command again later; nothing is sent twice.", 2); };
  const edgeOperation = async (step, path) => {
    const o = await poll(async () => { const o = await read(`${edgeUrl()}/${path}operations/${state[step].operation}`, edgeAuth()); return o.status === "InProgress" ? null : o; });
    if (o.status !== "Succeeded") { save(step, undefined); throw new Stop(`${step} failed: ${o.errorCode ?? ""} ${o.message ?? ""} ${JSON.stringify(o.errors ?? [])}`); }
    log(o.message ?? "");
  };
  const edgeStart = async (step, url, init) => {
    const id = (await send(step, url, init)).headers.get("location")?.split("/").filter(Boolean).at(-1);
    if (!id) throw unknown(step);
    save(step, { state: "started", operation: id });
  };
  const done = (step) => { save(step, { ...state[step], state: "done" }); log(`DONE  ${step} of ${version}`); };

  if (command === "resolve") {
    const [step, answer] = rest;
    if (!["upload", "submit"].includes(step) || !["yes", "no"].includes(answer)) throw new Stop("resolve <upload|submit> <yes|no>");
    if (state[step]?.state !== "started") throw new Stop(`the ${step} has no unknown outcome`);
    if (answer === "yes") return done(step);
    save(step, undefined); log(`${step} is recorded as not received; it can be sent again`); return;
  }

  const live = await publicVersion();
  log(`public version: ${live}`);
  const s = store === "chrome" && (command !== "status" || env.CWS_TOKEN) ? await cwsStatus() : null;
  if (s) log(`account: published ${s.published?.version ?? "-"}; submitted ${s.submitted ? `${s.submitted.version} ${s.submitted.state}` : "none"}; last upload ${s.upload ?? "-"}${s.takenDown ? "; TAKEN DOWN" : ""}${s.warned ? "; WARNED" : ""}`);
  log(`recorded here: upload ${state.upload?.state ?? "not sent"}, submit ${state.submit?.state ?? "not sent"}`);
  const active = ["PENDING_REVIEW", "STAGED"].includes(s?.submitted?.state) ? s.submitted : null;
  if (command === "status") {
    if (!s) log("account state not read: " + (store === "chrome" ? "CWS_TOKEN is not set" : "the Edge API has no such request; see Partner Center"));
    log("a saved draft is only visible in the dashboard"); return;
  }

  const submitted = live === version || s?.published?.version === version || active?.version === version;
  if (submitted) { log(`${version} is already ${active ? `submitted (${active.state})` : "public"}; nothing sent`); if (state.submit?.state === "started") done("submit"); return; }
  if (!newer(version, live)) throw new Stop(`${version} is not newer than the public version ${live}`);
  if (active) throw new Stop(`another submission is active: ${active.version} ${active.state}`);
  if (s?.takenDown || s?.warned) throw new Stop("the store reports a policy problem; see the dashboard");

  if (command === "upload") {
    if (state.upload?.state === "done") { log("already uploaded; nothing sent"); return; }
    if (state.upload) { // resume
      if (store === "edge" && state.upload.operation) { await edgeOperation("upload", "draft/package/"); return done("upload"); }
      if (!state.upload.processing) throw unknown("upload");
    } else {
      if (!rest.includes("--no-other-draft")) throw new Stop("first look in the dashboard for another draft or submission, then add --no-other-draft");
      if (store === "edge") {
        await edgeStart("upload", `${edgeUrl()}/draft/package`, { headers: { ...edgeAuth(), "Content-Type": "application/zip" }, body: bytes });
        await edgeOperation("upload", "draft/package/"); return done("upload");
      }
      const u = await (await send("upload", `${CWS}/upload/v2/${cwsName()}:upload`, { headers: cwsAuth(), body: bytes })).json().catch(() => { throw unknown("upload"); });
      if (u.uploadState === "SUCCEEDED") { if (u.crxVersion && u.crxVersion !== version) throw new Stop(`the store read version ${u.crxVersion}`); return done("upload"); }
      if (u.uploadState !== "IN_PROGRESS") { save("upload", undefined); throw new Stop(`upload failed: ${JSON.stringify(u).slice(0, 600)}`); }
      save("upload", { state: "started", processing: true });
    }
    const end = await poll(async () => { const { upload } = await cwsStatus(); return upload === "IN_PROGRESS" ? null : upload ?? "NOT_FOUND"; });
    if (end === "SUCCEEDED") return done("upload");
    if (end === "FAILED") { save("upload", undefined); throw new Stop("upload failed; see the dashboard"); }
    throw unknown("upload");
  }

  // submit
  if (state.submit?.state === "done") { log("already submitted; nothing sent"); return; }
  if (state.submit) {
    if (store === "edge" && state.submit.operation) { await edgeOperation("submit", ""); return done("submit"); }
    throw unknown("submit");
  }
  if (state.upload?.state !== "done") throw new Stop("the package is not uploaded yet");
  if (!rest.includes("--listing-saved")) throw new Stop("first save and check texts and images in the dashboard, then add --listing-saved");
  if (store === "edge") {
    const notes = readFileSync(opt("notes"), "utf8").trim(); // JSON as in the usage guide; the API reference says plain text
    await edgeStart("submit", edgeUrl(), { headers: { ...edgeAuth(), "Content-Type": "application/json" }, body: JSON.stringify({ notes }) });
    await edgeOperation("submit", ""); return done("submit");
  }
  const p = await (await send("submit", `${CWS}/v2/${cwsName()}:publish`, { headers: { ...cwsAuth(), "Content-Type": "application/json" }, body: JSON.stringify({ publishType: "DEFAULT_PUBLISH", skipReview: false, blockOnWarnings: true }) })).json().catch(() => { throw unknown("submit"); });
  log(`store answer: ${p.state}`);
  if (!["PENDING_REVIEW", "STAGED", "PUBLISHED"].includes(p.state)) throw unknown("submit");
  done("submit");
}

export function texts(markdown) { // "## <lang>" followed by one text block
  return Object.fromEntries([...markdown.replace(/\r\n/g, "\n").matchAll(/^## (\S+)\n\n```text\n([\s\S]*?)\n```/gm)].map((m) => [m[1], m[2]]));
}

async function verify({ store, version, file, publicVersion, read, http, log }) {
  let bad = 0;
  const say = (ok, t) => { if (!ok) bad++; log(`${ok ? "OK   " : "FAIL "} ${t}`); };
  const live = await publicVersion(); say(live === version, `public version ${live}`);
  for (const [lang, want] of Object.entries(texts(readFileSync(file, "utf8")))) {
    let shown, images = "";
    if (store === "edge") {
      const d = await read(`https://microsoftedge.microsoft.com/addons/getproductdetailsbycrxid/${ITEM.edge}?hl=${lang}&gl=US`);
      shown = d.description; images = `, ${d.locale}, ${d.screenshots?.length ?? 0} images`;
    } else {
      const r = await http(`https://chromewebstore.google.com/detail/${ITEM.chrome}?hl=${lang}`, { redirect: "follow" });
      shown = (await r.text()).replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]*>/g, " ").replace(/&(#39|#x27|quot|amp|lt|gt|nbsp);/g, " ");
    }
    say(words(shown ?? "").includes(words(want)), `${lang}: description${images}`);
  }
  if (bad) throw new Stop(`${bad} deviation(s)`);
  log("images: look at them on the store page");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) process.exitCode = await run(process.argv.slice(2));
