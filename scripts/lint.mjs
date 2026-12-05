// web-ext lint with warnings treated as errors.
//
//   node scripts/lint.mjs [source-dir] [extra web-ext lint args, e.g. --self-hosted]
//
// Until 1.1 the desktop-only manifest needed one accepted Android warning. Since 1.1 (A-3, D-2)
// the manifest declares gecko_android 142.0, so every warning and error fails.
import { spawnSync } from "node:child_process";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [dir = "src", ...extra] = process.argv.slice(2);
const src = resolve(root, dir);

const r = spawnSync(process.execPath, [join(root, "node_modules/web-ext/bin/web-ext.js"), "lint",
  "--source-dir", src, "--output", "json", ...extra], { cwd: root, encoding: "utf8" });
let report;
try { report = JSON.parse(r.stdout); } catch { console.error(`lint: no JSON report\n${r.stdout}${r.stderr}`); process.exit(1); }

const failing = [...report.errors, ...report.warnings];
console.log(`errors ${report.errors.length}, warnings ${report.warnings.length}, notices ${report.notices.length}`);
for (const x of failing) console.log(`FAIL ${x.code} ${x.file ?? ""}: ${x.message}`);
process.exit(failing.length ? 1 : 0);
