// Prepares the exact source directory that is submitted for AMO unlisted signing (Phase D2).
// It does NOT sign, upload or publish anything and needs no credentials or network.
//
//   npm run release:source -- --version 0.9.0 --test-update
//       update_url https://127.0.0.1:47811/updates.json: builds for the signed update test
//       (test/browser/update-test.mjs --old/--new). They never update from the internet.
//   npm run release:source -- --version 1.0.0 --no-update-url --channel listed
//       the AMO Listed distribution build: no update_url, Mozilla manages updates
//       (distribution decision, RELEASE.md §4). check-release.mjs refuses any 1.x update_url.
//   npm run release:source -- --version 1.0.90 --no-update-url --channel unlisted
//       a release candidate (WP-8): the same package, signed unlisted and distributed to nobody.
//   --channel only chooses the printed signing command; listed means public submission.
//
// Output: dist/signing/<version>/source (manifest with version and update_url), a SHA-256
// list of every file, and the signing command to run by hand (docs/SIGNING.md). Then:
// scripts/lint.mjs (web-ext lint --self-hosted) and scripts/check-release.mjs on the result.
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { VERSION_RE, isCandidateVersion, compareVersions } from "./version.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const fail = (msg) => { console.error(`release:source: ${msg}`); process.exit(1); };

const version = arg("--version");
if (!VERSION_RE.test(version ?? "")) fail("--version major.minor.patch is required (a fourth component only for unlisted candidates)");
if (argv.includes("--test-update") === argv.includes("--no-update-url") || argv.includes("--update-url")) fail("choose exactly one of --test-update, --no-update-url");
const TEST_UPDATE_URL = "https://127.0.0.1:47811/updates.json";
const updateUrl = argv.includes("--test-update") ? TEST_UPDATE_URL : undefined;
const channel = arg("--channel") ?? (updateUrl ? "unlisted" : undefined);
if (!["listed", "unlisted"].includes(channel)) fail("--no-update-url needs --channel unlisted (release candidate) or --channel listed (public submission)");
if (updateUrl && channel !== "unlisted") fail("test-update builds are signed unlisted only");
if (isCandidateVersion(version) && (channel !== "unlisted" || updateUrl)) fail("a fourth version component is for unlisted release candidates only (--no-update-url --channel unlisted)");

const srcManifest = JSON.parse(readFileSync(join(root, "src/manifest.json"), "utf8"));
if (compareVersions(version, srcManifest.version) < 0) fail(`version ${version} is lower than src/manifest.json (${srcManifest.version})`);
if (Number(version.split(".")[0]) >= 1 && updateUrl === TEST_UPDATE_URL) fail("test-update builds must stay below 1.0.0");

const base = join(root, "dist/signing", version);
const out = join(base, "source");
// AMO signs a version only once: never delete signed XPIs by re-preparing that version.
if (existsSync(join(base, "signed"))) fail(`${relative(root, join(base, "signed"))} exists: signed artifacts are kept; move them away first`);
if (existsSync(base)) rmSync(base, { recursive: true, force: true });
mkdirSync(base, { recursive: true });
cpSync(join(root, "src"), out, { recursive: true });
const m = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8"));
m.version = version;
if (updateUrl) m.browser_specific_settings.gecko.update_url = updateUrl;
else delete m.browser_specific_settings.gecko.update_url;
writeFileSync(join(out, "manifest.json"), JSON.stringify(m, null, 2) + "\n");

const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: "utf8" });
const lint = run(process.execPath, [join(root, "scripts/lint.mjs"), out, "--self-hosted"]);
process.stdout.write(lint.stdout);
if (lint.status !== 0) fail(`web-ext lint --self-hosted failed:\n${lint.stdout}${lint.stderr}`);
const audit = run(process.execPath, [join(root, "scripts/check-release.mjs"), out, ...(isCandidateVersion(version) ? ["--unlisted-candidate"] : [])]);
process.stdout.write(audit.stdout.split("\n").filter((l) => /FAIL|checks OK/.test(l)).join("\n") + "\n");
if (audit.status !== 0) fail(`scripts/check-release.mjs failed:\n${audit.stdout}`);

const files = [];
(function walk(d) { for (const f of readdirSync(d).sort()) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else files.push(p); } })(out);
const sums = files.map((p) => `${createHash("sha256").update(readFileSync(p)).digest("hex")}  ${relative(out, p).replace(/\\/g, "/")}`);
writeFileSync(join(base, "SHA256SUMS"), sums.join("\n") + "\n");
const git = run("git", ["rev-parse", "HEAD"]).stdout.trim();
const dirty = run("git", ["status", "--porcelain", "--", "src"]).stdout.trim() !== "";
const info = { version, updateUrl: updateUrl ?? null, channel,
  purpose: updateUrl ? "signed update test only (unlisted)" : channel === "listed" ? "AMO Listed distribution" : "release candidate (AMO unlisted, distributed to nobody)",
  sourceCommit: git, sourceTree: run("git", ["rev-parse", "HEAD:src"]).stdout.trim(), srcHasUncommittedChanges: dirty, files: files.length, preparedAt: new Date().toISOString() };
writeFileSync(join(base, "release-source.json"), JSON.stringify(info, null, 2) + "\n");

console.log(`\nPrepared ${relative(root, out)} (${files.length} files, commit ${git.slice(0, 7)}${dirty ? ", src has UNCOMMITTED changes" : ""}).`);
console.log(`update_url: ${updateUrl ?? "(none)"}`);
console.log("\nNothing was signed. To sign (operator, after authorization). web-ext reads WEB_EXT_API_KEY and");
console.log("WEB_EXT_API_SECRET from the environment, so the credentials never appear on the command line:");
if (channel === "listed") console.log("  LISTED = PUBLIC SUBMISSION. Only with the operator's explicit release approval (docs/SIGNING.md).");
console.log(`  npx web-ext sign --channel ${channel} --source-dir ${relative(root, out).replace(/\\/g, "/")} --artifacts-dir ${relative(root, join(base, "signed")).replace(/\\/g, "/")}`);
if (dirty) process.exitCode = 1; // never sign uncommitted sources
