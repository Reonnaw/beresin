import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { MODULE_GUIDE } from "../../workbench/lib/module-guide.ts";
import { buildLocalChunks, planIngestion } from "./ingest-plan.ts";
import { parseKnowledgeFile } from "./knowledge-parse.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const doc = (extra = "") => `---\nsource_id: tes-doc\ntitle: Tes\nsource_type: beresin_docs\ncategory: x\nlanguage: id\n${extra}---\n## A\n\nIsi.\n`;

test("parses valid front matter", () => {
  const parsed = parseKnowledgeFile(doc(), "/k/beresin-docs/a.md");
  assert.equal(parsed.sourceId, "tes-doc");
  assert.equal(parsed.sourceType, "beresin_docs");
});

test("rejects bad documents with the file name in the message", () => {
  assert.throws(() => parseKnowledgeFile("tanpa front matter", "/k/a.md"), /a\.md.*front matter/);
  assert.throws(() => parseKnowledgeFile(doc("sumber: x\n"), "/k/a.md"), /unknown front matter key/);
  assert.throws(() => parseKnowledgeFile(doc().replace("beresin_docs", "lainnya"), "/k/a.md"), /source_type/);
  assert.throws(() => parseKnowledgeFile(doc().replace("tes-doc", "Tes Doc"), "/k/a.md"), /slug/);
  assert.throws(() => parseKnowledgeFile(doc(), "/k/general-hardware/a.md"), /does not match its folder/);
});

test("every shipped knowledge file is valid, unique and filed under the right type", async () => {
  const dir = path.join(root, "knowledge");
  const files = (await readdir(dir, { recursive: true })).filter((f) => f.endsWith(".md") && !/readme\.md$/i.test(f));
  assert.ok(files.length >= 10);
  const docs = [];
  for (const file of files) docs.push(parseKnowledgeFile(await readFile(path.join(dir, file), "utf8"), path.join(dir, file)));
  const chunks = buildLocalChunks(docs, "m"); // throws on duplicate source_id
  assert.ok(chunks.length > docs.length);
  assert.ok(new Set(docs.map((d) => d.sourceType)).size === 2);
});

test("re-ingesting unchanged files plans nothing (no duplicates)", () => {
  const docs = [parseKnowledgeFile(doc(), "/k/beresin-docs/a.md")];
  const local = buildLocalChunks(docs, "m");
  const existing = local.map((c) => ({ source_id: c.sourceId, chunk_index: c.chunkIndex, content_hash: c.contentHash }));
  const plan = planIngestion(local, existing, { prune: true });
  assert.equal(plan.upserts.length, 0);
  assert.equal(plan.unchanged, local.length);
  assert.deepEqual(plan.staleTails, []);
  assert.deepEqual(plan.prunedSources, []);
});

test("changed content, a new model, shorter docs and removed files are planned correctly", () => {
  const docs = [parseKnowledgeFile(doc(), "/k/beresin-docs/a.md")];
  const local = buildLocalChunks(docs, "m");
  const existing = [
    { source_id: "tes-doc", chunk_index: 0, content_hash: "old" },
    { source_id: "tes-doc", chunk_index: 1, content_hash: "old" },
    { source_id: "hilang", chunk_index: 0, content_hash: "old" },
  ];
  const plan = planIngestion(local, existing, { prune: true });
  assert.equal(plan.upserts.length, 1);
  assert.deepEqual(plan.staleTails, [{ sourceId: "tes-doc", fromIndex: 1 }]);
  assert.deepEqual(plan.prunedSources, ["hilang"]);
  assert.deepEqual(planIngestion(local, existing, { prune: false }).prunedSources, []);
  assert.notEqual(buildLocalChunks(docs, "m")[0].contentHash, buildLocalChunks(docs, "other-model")[0].contentHash);
});

test("the module guide doc repeats the app's own Workbench texts, so it cannot drift", async () => {
  const doc = await readFile(path.join(root, "knowledge/beresin-docs/beresin-panduan-modul.md"), "utf8");
  for (const [module, guide] of Object.entries(MODULE_GUIDE)) {
    for (const key of ["role", "location", "upgrade"]) {
      assert.ok(doc.includes(guide[key]), `${module}.${key} is missing from beresin-panduan-modul.md; regenerate it from module-guide.ts`);
    }
  }
  assert.match(doc, /Catatan keselamatan: baterai yang menggembung/);
});

test("no knowledge doc quotes live prices, which must come from the database", async () => {
  const dir = path.join(root, "knowledge");
  const files = (await readdir(dir, { recursive: true })).filter((f) => f.endsWith(".md"));
  for (const file of files) {
    const text = await readFile(path.join(dir, file), "utf8");
    assert.ok(!/Rp\s?\d/.test(text), `${file} contains a price`);
  }
});
