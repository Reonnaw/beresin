import assert from "node:assert/strict";
import { test } from "node:test";

import { chunkMarkdown } from "./chunking.ts";

const body = `## Satu\n\nParagraf pertama.\n\nParagraf kedua.\n\n## Dua\n\n### Dua A\n\nIsi dua A.\n\n## Kosong\n`;

test("chunks follow headings and carry the heading path", () => {
  const chunks = chunkMarkdown(body, { title: "Judul" });
  assert.deepEqual(chunks.map((c) => c.chunkIndex), [0, 1]);
  assert.match(chunks[0].content, /^Judul › Satu\n\nParagraf pertama\.\n\nParagraf kedua\.$/);
  assert.match(chunks[1].content, /^Judul › Dua › Dua A\n\nIsi dua A\.$/);
});

test("is deterministic", () => {
  assert.deepEqual(chunkMarkdown(body, { title: "J" }), chunkMarkdown(body, { title: "J" }));
});

test("long text is split under the size limit with no empty chunks", () => {
  const long = Array.from({ length: 60 }, (_, i) => `Kalimat nomor ${i} berisi penjelasan singkat.`).join(" ");
  const chunks = chunkMarkdown(`## Panjang\n\n${long}`, { title: "T", maxChars: 300 });
  assert.ok(chunks.length > 3);
  for (const chunk of chunks) {
    assert.ok(chunk.content.trim().length > 0);
    assert.ok(chunk.content.length <= 300 + 40, `chunk too long: ${chunk.content.length}`);
  }
});

test("a code fence line starting with # is not a heading", () => {
  const chunks = chunkMarkdown("## A\n\n```\n# komentar\n```\n", { title: "T" });
  assert.equal(chunks.length, 1);
  assert.match(chunks[0].content, /# komentar/);
});
