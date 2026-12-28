// The AMO submission sends docs/amo-metadata-1.3.0.json; it must carry exactly the text blocks of
// docs/AMO-LISTING-1.3.0.md and docs/AMO-LISTING-1.3.0-TRANSLATIONS.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (name) => fs.readFileSync(new URL(`../docs/${name}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const listing = read("AMO-LISTING-1.3.0.md");
const translations = read("AMO-LISTING-1.3.0-TRANSLATIONS.md");
const meta = JSON.parse(read("amo-metadata-1.3.0.json"));
const block = (text, ...markers) => {
  for (const marker of markers) {
    const i = text.indexOf(marker);
    assert.ok(i >= 0, `marker missing: ${marker}`);
    text = text.slice(i);
  }
  return text.match(/```text\n([\s\S]*?)\n```/)[1];
};

test("AMO metadata matches the listing text", () => {
  assert.deepEqual(Object.keys(meta), ["version"]);
  assert.deepEqual(meta.version.compatibility, ["firefox", "android"]);
  assert.equal(meta.version.approval_notes, block(listing, "## Reviewer notes"));
  const translated = ["fr", "it", "nl", "pl", "pt-BR", "es-ES"].map((l) => [l, block(translations, `(${l})\n`, "### Release notes")]);
  assert.deepEqual(meta.version.release_notes, { de: block(listing, "## Release notes", "**de:**"), "en-US": block(listing, "## Release notes", "**en:**"), ...Object.fromEntries(translated) });
});

test("AMO accepts the lengths", () => {
  for (const text of [meta.version.approval_notes, ...Object.values(meta.version.release_notes)]) assert.ok(text.length <= 3000, `${text.length}: ${text.slice(0, 40)}`);
  const summaries = [...listing.matchAll(/^- \*\*(?:de|en):\*\* (.+)$/gm), ...translations.matchAll(/^\*\*Summary:\*\* (.+)$/gm)].map((m) => m[1]);
  assert.equal(summaries.length, 8);
  for (const s of summaries) assert.ok(s.length <= 250, s);
});
