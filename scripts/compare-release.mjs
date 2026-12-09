// Candidate-to-release check (WP-8, docs/PLAN-WP8-RC-1.1.0.md §8). Compares two extension
// directories file by file: the accepted release candidate and the final release package.
// They must be identical except for the manifest "version" field. Any other difference fails,
// in the manifest or in any other file (added, removed or changed).
//   node scripts/compare-release.mjs <candidate-dir> <final-dir> [--version <final version>]
// Works on release:source output (dist/signing/<v>/source) and on dist/targets/chromium copies.
// It does not compare ZIP or XPI bytes (they differ with the version); scripts/verify-signed.mjs
// ties each signed XPI to its own source directory.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";

// web-ext sign writes this upload record into the source directory it signs; web-ext never packs
// dot files, so it is not part of any XPI (verify-signed: "no extra files").
const SIGNING_RECORD = ".amo-upload-uuid";

export function compareRelease(candidateDir, finalDir, finalVersion) {
  const list = (dir) => { const out = new Map(); (function walk(d) { for (const f of readdirSync(d).sort()) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else out.set(relative(dir, p).replace(/\\/g, "/"), readFileSync(p)); } })(dir); out.delete(SIGNING_RECORD); return out; };
  const a = list(resolve(candidateDir)), b = list(resolve(finalDir));
  const problems = [];
  for (const f of new Set([...a.keys(), ...b.keys()])) {
    if (!a.has(f)) { problems.push(`added in final: ${f}`); continue; }
    if (!b.has(f)) { problems.push(`missing in final: ${f}`); continue; }
    if (f === "manifest.json") continue;
    const h = (x) => createHash("sha256").update(x).digest("hex");
    if (h(a.get(f)) !== h(b.get(f))) problems.push(`changed: ${f}`);
  }
  const ma = a.has("manifest.json") && JSON.parse(a.get("manifest.json")), mb = b.has("manifest.json") && JSON.parse(b.get("manifest.json"));
  if (ma && mb) {
    if (!isDeepStrictEqual({ ...ma, version: null }, { ...mb, version: null })) problems.push("manifest.json: a field other than version differs");
    if (finalVersion && mb.version !== finalVersion) problems.push(`manifest.json: final version ${mb.version}, expected ${finalVersion}`);
  }
  return { files: a.size, candidateVersion: ma?.version, finalVersion: mb?.version, problems };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const vi = args.indexOf("--version");
  const [cand, fin] = args.filter((x, i) => !x.startsWith("--") && args[i - 1] !== "--version");
  if (!cand || !fin) { console.error("usage: node scripts/compare-release.mjs <candidate-dir> <final-dir> [--version x.y.z]"); process.exit(2); }
  const r = compareRelease(cand, fin, vi >= 0 ? args[vi + 1] : undefined);
  for (const p of r.problems) console.log(`FAIL  ${p}`);
  console.log(r.problems.length ? `NOT EQUIVALENT (${r.problems.length} difference(s))`
    : `EQUIVALENT: ${r.files} files identical except manifest version ${r.candidateVersion} -> ${r.finalVersion}`);
  process.exit(r.problems.length ? 1 : 0);
}
