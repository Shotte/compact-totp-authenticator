// Checks one translated locale against en (WP-6, R1.7): valid JSON, identical keys and order,
// identical placeholder definitions and $NAME$ / $1 tokens, no empty message, and length warnings
// for short UI labels that may overflow (popup at 360 px, Android options at 414 px).
// Usage: node scripts/check-locale.mjs <locale> [--max-ratio 1.6]
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "_locales");
const [locale] = process.argv.slice(2);
const ri = process.argv.indexOf("--max-ratio"), maxRatio = ri > 0 ? Number(process.argv[ri + 1]) : 1.6;
const en = JSON.parse(readFileSync(join(root, "en", "messages.json"), "utf8"));
let m;
try { m = JSON.parse(readFileSync(join(root, locale, "messages.json"), "utf8")); }
catch (e) { console.log(`FAIL  ${locale}: not readable JSON: ${e.message}`); process.exit(1); }
const errors = [], warnings = [];
const tokens = (s) => [...(s.match(/\$[A-Za-z_]+\$|\$[1-9]/g) ?? [])].sort().join(",");
if (Object.keys(m).join() !== Object.keys(en).join()) {
  const missing = Object.keys(en).filter((k) => !(k in m)), extra = Object.keys(m).filter((k) => !(k in en));
  errors.push(`keys differ from en (missing: ${missing.join(" ") || "-"}; extra: ${extra.join(" ") || "-"}; or order)`);
}
for (const [k, v] of Object.entries(en)) {
  const t = m[k];
  if (!t) continue;
  if (typeof t.message !== "string" || !t.message.trim()) { errors.push(`${k}: empty`); continue; }
  if (JSON.stringify(t.placeholders ?? null) !== JSON.stringify(v.placeholders ?? null)) errors.push(`${k}: placeholder definitions differ`);
  if (tokens(t.message) !== tokens(v.message)) errors.push(`${k}: tokens ${tokens(t.message)} vs en ${tokens(v.message)}`);
  if (Object.keys(t).some((x) => !["message", "placeholders"].includes(x))) errors.push(`${k}: unexpected fields`);
  if (v.message.length <= 30 && t.message.length > Math.max(v.message.length * maxRatio, v.message.length + 8)) warnings.push(`${k}: "${t.message}" (${t.message.length}) vs en "${v.message}" (${v.message.length})`);
}
for (const w of warnings) console.log(`WARN  ${locale}: long label ${w}`);
for (const e of errors) console.log(`FAIL  ${locale}: ${e}`);
console.log(`${locale}: ${Object.keys(m).length} keys, ${errors.length} errors, ${warnings.length} length warnings`);
process.exit(errors.length ? 1 : 0);
