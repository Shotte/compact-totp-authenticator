import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, appendFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { compareRelease } from "../scripts/compare-release.mjs";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
const setVersion = (dir, v, extra = {}) => {
  const p = join(dir, "manifest.json");
  writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, "utf8")), version: v, ...extra }, null, 2) + "\n");
};

test("compare-release: only the manifest version may differ between candidate and final package", () => {
  const work = mkdtempSync(join(tmpdir(), "cta-compare-"));
  const cand = join(work, "cand"), fin = join(work, "final");
  try {
    cpSync(SRC, cand, { recursive: true }); setVersion(cand, "1.0.90");
    const fresh = () => { rmSync(fin, { recursive: true, force: true }); cpSync(SRC, fin, { recursive: true }); setVersion(fin, "1.1.0"); };
    fresh();
    assert.deepEqual(compareRelease(cand, fin, "1.1.0").problems, []);
    writeFileSync(join(cand, ".amo-upload-uuid"), "{}"); // left by web-ext sign in the signed candidate's source
    assert.deepEqual(compareRelease(cand, fin, "1.1.0").problems, []);
    assert.match(compareRelease(cand, fin, "1.1.1").problems.join(), /expected 1\.1\.1/);
    const cases = [
      [() => appendFileSync(join(fin, "lib/ui.js"), "\n"), /changed: lib\/ui\.js/],
      [() => writeFileSync(join(fin, "extra.js"), ""), /added in final: extra\.js/],
      [() => unlinkSync(join(fin, "LICENSE")), /missing in final: LICENSE/],
      [() => setVersion(fin, "1.1.0", { permissions: ["storage"] }), /other than version/],
    ];
    for (const [mutate, re] of cases) { fresh(); mutate(); assert.match(compareRelease(cand, fin, "1.1.0").problems.join("\n"), re); }
  } finally { rmSync(work, { recursive: true, force: true }); }
});
