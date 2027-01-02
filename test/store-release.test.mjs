import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { run, texts } from "../scripts/store-release.mjs";

const env = { CWS_TOKEN: "t", CWS_PUBLISHER_ID: "p", EDGE_CLIENT_ID: "c", EDGE_API_KEY: "k", EDGE_PRODUCT_ID: "g" };
const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers });

// answers: { upload, submit, status, operation }; a function that throws stands for a timeout
function setup(store, answers = {}) {
  const dir = mkdtempSync(join(tmpdir(), "cta-store-")), zip = join(dir, "chromium.zip"), notes = join(dir, "notes.txt"), posts = [], out = [];
  writeFileSync(zip, "synthetic package"); writeFileSync(notes, "note");
  const sha = createHash("sha256").update("synthetic package").digest("hex");
  const fetch = async (url, init = {}) => {
    if (init.method === "POST") { const step = /upload|draft\/package/.test(url) ? "upload" : "submit"; posts.push(step); return answers[step](); }
    if (url.includes("getproductdetails")) return json({ version: answers.live ?? "1.2.2" });
    if (url.includes("update2/crx")) return new Response(`<updatecheck status="ok" version="${answers.live ?? "1.2.2"}"/>`);
    if (url.includes(":fetchStatus")) return json(answers.status?.() ?? { publishedItemRevisionStatus: { state: "PUBLISHED", distributionChannels: [{ crxVersion: "1.2.2" }] } });
    if (url.includes("/operations/")) return json(answers.operation?.() ?? { status: "Succeeded", message: "ok" });
    throw new Error(`unexpected ${url}`);
  };
  const s = { env, posts, out, answers, notes, zip };
  s.go = (command, ...more) => run([store, command, ...more, "--version", "1.3.0", "--zip", zip, "--sha256", sha], { env: s.env, fetch, log: (l) => out.push(l), sleep: async () => {} });
  return s;
}
const timeout = () => { throw new Error("timeout"); };
const chromeStatus = (state, crxVersion) => () => ({ submittedItemRevisionStatus: { state, distributionChannels: [{ crxVersion }] } });

test("Chrome: upload and submit run once; repeats send nothing", async () => {
  const s = setup("chrome", { upload: () => json({ uploadState: "SUCCEEDED", crxVersion: "1.3.0" }), submit: () => json({ state: "PENDING_REVIEW" }) });
  assert.equal(await s.go("submit", "--listing-saved"), 1); // not uploaded yet
  assert.equal(await s.go("upload"), 1); // dashboard not checked
  assert.equal(await s.go("upload", "--no-other-draft"), 0);
  assert.equal(await s.go("upload", "--no-other-draft"), 0);
  assert.equal(await s.go("submit"), 1); // listing not confirmed
  assert.equal(await s.go("submit", "--listing-saved"), 0);
  assert.equal(await s.go("submit", "--listing-saved"), 0);
  assert.deepEqual(s.posts, ["upload", "submit"]);
});

for (const store of ["chrome", "edge"]) test(`${store}: an upload timeout or 5xx is never repeated on its own`, async () => {
  for (const upload of [timeout, () => json({}, 503)]) {
    const s = setup(store, { upload });
    assert.equal(await s.go("upload", "--no-other-draft"), 2);
    assert.equal(await s.go("upload", "--no-other-draft"), 2);
    assert.equal(s.posts.length, 1);
    assert.equal(await s.go("resolve", "upload", "yes"), 0);
    assert.equal(await s.go("upload", "--no-other-draft"), 0); // already uploaded
    assert.equal(s.posts.length, 1);
  }
});

test("resolve records what the dashboard shows", async () => {
  const s = setup("edge", { upload: timeout });
  await s.go("upload", "--no-other-draft");
  assert.equal(await s.go("resolve", "upload", "no"), 0);
  s.answers.upload = () => new Response(null, { status: 202, headers: { Location: "op-1" } });
  assert.equal(await s.go("upload", "--no-other-draft"), 0);
  assert.equal(await s.go("resolve", "upload", "yes"), 1); // nothing open any more
  assert.deepEqual(s.posts, ["upload", "upload"]);
});

test("Chrome: a submit timeout resolves itself from the store status", async () => {
  const s = setup("chrome", { upload: () => json({ uploadState: "SUCCEEDED" }), submit: timeout });
  await s.go("upload", "--no-other-draft");
  assert.equal(await s.go("submit", "--listing-saved"), 2);
  s.answers.status = chromeStatus("PENDING_REVIEW", "1.3.0");
  assert.equal(await s.go("submit", "--listing-saved"), 0);
  assert.deepEqual(s.posts, ["upload", "submit"]);
});

test("Chrome: another active submission stops, a processing upload is polled", async () => {
  const s = setup("chrome", { status: chromeStatus("PENDING_REVIEW", "1.2.9") });
  assert.equal(await s.go("upload", "--no-other-draft"), 1);
  assert.equal(s.posts.length, 0);
  let n = 0;
  const p = setup("chrome", { upload: () => json({ uploadState: "IN_PROGRESS" }), status: () => ({ lastAsyncUploadState: ++n < 4 ? "IN_PROGRESS" : "SUCCEEDED" }) });
  assert.equal(await p.go("upload", "--no-other-draft"), 0);
});

test("Edge: the operation is resumed, a failed one can be sent again", async () => {
  const accepted = () => new Response(null, { status: 202, headers: { Location: "op-1" } });
  const s = setup("edge", { upload: accepted, submit: accepted, operation: () => ({ status: "InProgress" }) });
  assert.equal(await s.go("upload", "--no-other-draft"), 2);
  s.answers.operation = undefined;
  assert.equal(await s.go("upload"), 0);
  s.answers.operation = () => ({ status: "Failed", errorCode: "InProgressSubmission" });
  assert.equal(await s.go("submit", "--listing-saved", "--notes", s.notes), 1);
  s.answers.operation = undefined;
  assert.equal(await s.go("submit", "--listing-saved", "--notes", s.notes), 0);
  assert.deepEqual(s.posts, ["upload", "submit", "submit"]);
});

test("Edge: a submit timeout is never repeated on its own; the dashboard decides", async () => {
  const accepted = () => new Response(null, { status: 202, headers: { Location: "op-1" } });
  const s = setup("edge", { upload: accepted, submit: timeout });
  await s.go("upload", "--no-other-draft");
  for (let i = 0; i < 2; i++) assert.equal(await s.go("submit", "--listing-saved", "--notes", s.notes), 2);
  assert.deepEqual(s.posts, ["upload", "submit"]);
  assert.equal(await s.go("resolve", "submit", "yes"), 0);
  assert.equal(await s.go("submit", "--listing-saved", "--notes", s.notes), 0);
  assert.deepEqual(s.posts, ["upload", "submit"]);
});

for (const store of ["chrome", "edge"]) test(`${store}: a version that is public or older is not sent; status works without credentials`, async () => {
  const s = setup(store);
  for (const [live, code] of [["1.3.0", 0], ["1.3.1", 1]]) {
    s.answers.live = live;
    for (const c of [["upload", "--no-other-draft"], ["submit", "--listing-saved", "--notes", s.notes]]) assert.equal(await s.go(...c), code);
  }
  s.env = {};
  assert.equal(await s.go("status"), 0);
  assert.equal(await s.go("upload", "--no-other-draft"), 1);
  assert.deepEqual(s.posts, []);
});

for (const store of ["chrome", "edge"]) test(`${store}: verify compares the public version and descriptions, without credentials`, async () => {
  const dir = mkdtempSync(join(tmpdir(), "cta-store-")), file = join(dir, "texts.md");
  writeFileSync(file, "## en\n\n```text\nCodes & more\n\n- One\n```\n\n## de\n\n```text\nCodes für dich\n```\n");
  const verify = (version, de) => run([store, "verify", "--version", "1.3.0", "--texts", file], { env: {}, log: () => {}, fetch: async (url, init = {}) => {
    assert.equal(init.method ?? "GET", "GET");
    const t = url.includes("hl=de") ? de : "Codes & more\n\n- One";
    if (url.includes("getproductdetails")) return json({ version, description: t, screenshots: [] });
    return new Response(url.includes("update2/crx") ? `<updatecheck status="ok" version="${version}"/>` : `<p>${t.replace("&", "&amp;")}</p>`);
  } });
  assert.equal(await verify("1.3.0", "Codes für dich"), 0);
  assert.equal(await verify("1.3.0", "Alter Text"), 1);
  assert.equal(await verify("1.2.2", "Codes für dich"), 1);
});

test("credentials reach neither the output nor the state file", async () => {
  const secret = { CWS_TOKEN: "synthetic-token", CWS_PUBLISHER_ID: "p", EDGE_CLIENT_ID: "c", EDGE_API_KEY: "synthetic-key", EDGE_PRODUCT_ID: "g" };
  for (const store of ["chrome", "edge"]) {
    const s = setup(store, { upload: timeout }); s.env = secret;
    await s.go("upload", "--no-other-draft");
    const state = readFileSync(join(dirname(s.zip), "store-release", `${store}-1.3.0.json`), "utf8");
    assert.match(state, /"started"/);
    assert.doesNotMatch(state + s.out.join("\n"), /synthetic-(token|key)/);
  }
});

test("a wrong package and a refused request send or record nothing", async () => {
  const s = setup("chrome", { upload: () => json({ error: "bad" }, 400) });
  assert.equal(await s.go("upload", "--no-other-draft"), 1);
  assert.equal(await s.go("resolve", "upload", "yes"), 1);
  writeFileSync(s.zip, "changed");
  assert.equal(await s.go("upload", "--no-other-draft"), 1);
  assert.equal(s.posts.length, 1);
  assert.ok(!s.out.join("\n").includes("Bearer"));
});

test("store descriptions 1.3: eight languages, within the limits, no browser claim that is wrong here", () => {
  const all = texts(readFileSync("docs/store/STORE-DESCRIPTIONS-1.3.md", "utf8"));
  assert.deepEqual(Object.keys(all).sort(), ["de", "en", "es", "fr", "it", "nl", "pl", "pt-BR"]);
  for (const [lang, t] of Object.entries(all)) {
    assert.ok(t.length > 250 && t.length < 10_000, lang);
    assert.ok(!/Chrome|1\.2\.2|WebDAV|Nextcloud/.test(t), lang);
    assert.equal(t.split("\n\n").length, all.en.split("\n\n").length, lang);
    assert.equal(t.match(/^- /gm).length, all.en.match(/^- /gm).length, lang);
  }
});

test("store descriptions for the next version: 1.3 with the approved blocks, nothing else changed; reviewer notes fit", () => {
  const read = (f) => readFileSync(`docs/store/${f}`, "utf8").replace(/\r\n/g, "\n");
  const old = texts(read("STORE-DESCRIPTIONS-1.3.md")), next = texts(read("STORE-DESCRIPTIONS-NEXT.md")), draft = read("CHROMIUM-SYNC-DRAFT.md");
  assert.deepEqual(Object.keys(next).sort(), Object.keys(old).sort());
  for (const [lang, t] of Object.entries(next)) {
    const [feature, privacy] = [...draft.slice(draft.indexOf(`### ${lang}\n`)).matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1]);
    assert.ok(t.length < 10_000 && !/firefo|chrome|\bedge\b/i.test(t), lang);
    const rest = t.replace(`\n${feature}`, "").replace(privacy, "#").split("\n\n"), was = old[lang].split("\n\n"), i = rest.indexOf("#");
    assert.ok(i > 0, lang);
    was.splice(i, 2, "#");
    assert.deepEqual(rest, was, lang);
  }
  const full = (f) => read(f).trim().replaceAll("<RELEASE-COMMIT>", "0".repeat(40)).length;
  assert.ok(full("REVIEWER-NOTE-NEXT.txt") <= 2000 && full("REVIEWER-NOTE-NEXT-chrome.txt") <= 500);
});

test("Edge descriptions 1.3: the store text without the sentence that names Firefox, nothing else changed", () => {
  const store = texts(readFileSync("docs/store/STORE-DESCRIPTIONS-1.3.md", "utf8")), edge = texts(readFileSync("docs/store/EDGE-DESCRIPTIONS-1.3.md", "utf8"));
  assert.deepEqual(Object.keys(edge).sort(), Object.keys(store).sort());
  for (const [lang, t] of Object.entries(edge)) {
    assert.ok(!/firefo/i.test(t), lang);
    assert.equal(t, store[lang].replace(/ [^.\n]*Firefo[^.\n]*\./, ""), lang);
  }
});
