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

const next = { listing: read("AMO-LISTING-NEXT.md"), draft: read("AMO-SYNC-DRAFT.md"), meta: JSON.parse(read("amo-metadata-next.json")) };
test("next version: metadata matches the listing, the approved blocks are in it unchanged, lengths fit", () => {
  assert.equal(next.meta.version.approval_notes, block(next.listing, "## Reviewer notes"));
  assert.ok(next.meta.version.approval_notes.includes(block(next.draft, "## Reviewer notes")));
  assert.equal(Object.keys(next.meta.version.release_notes).length, 8);
  for (const [l, notes] of Object.entries(next.meta.version.release_notes)) {
    assert.equal(notes, block(next.listing, `(${l})\n`, "**Release notes**"), l);
    assert.equal(notes, block(next.draft, `(${l})\n`, "**Release notes**"), l);
    assert.ok(block(next.listing, `(${l})\n`, "**Description**").split("\n\n").includes(block(next.draft, `(${l})\n`, "**Description, paragraph")), l);
  }
  for (const text of [next.meta.version.approval_notes, ...Object.values(next.meta.version.release_notes)]) assert.ok(text.length <= 3000, `${text.length}`);
});

test("AMO accepts the lengths", () => {
  for (const text of [meta.version.approval_notes, ...Object.values(meta.version.release_notes)]) assert.ok(text.length <= 3000, `${text.length}: ${text.slice(0, 40)}`);
  const summaries = [...listing.matchAll(/^- \*\*(?:de|en):\*\* (.+)$/gm), ...translations.matchAll(/^\*\*Summary:\*\* (.+)$/gm)].map((m) => m[1]);
  assert.equal(summaries.length, 8);
  for (const s of summaries) assert.ok(s.length <= 250, s);
});
