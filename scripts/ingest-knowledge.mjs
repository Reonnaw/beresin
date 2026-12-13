// Loads knowledge/**/*.md into public.knowledge_chunks. Safe to re-run: unchanged chunks are skipped.
//
//   pnpm ai:ingest -- --check      parse + chunk only (no network, no keys needed)
//   pnpm ai:ingest -- --dry-run    also compare with the database and print the plan (no writes)
//   pnpm ai:ingest                 embed + upsert what changed
//   pnpm ai:ingest -- --prune      additionally delete database sources whose file was removed
//   pnpm ai:ingest -- --force      re-embed everything
//
// Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and a running embedding service.
// The service-role key is only ever read here, never by the Next.js app.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createClient } from "@supabase/supabase-js";

import { EMBEDDING_DIM, EMBEDDING_MODEL } from "../features/ai-assistant/lib/constants.ts";
import { requestEmbeddings } from "../features/ai-assistant/lib/embedding-http.ts";
import { buildLocalChunks, planIngestion } from "../features/ai-assistant/lib/ingest-plan.ts";
import { parseKnowledgeFile } from "../features/ai-assistant/lib/knowledge-parse.ts";
import { toPgVector } from "../features/ai-assistant/lib/vector.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const flags = { check: args.has("--check"), dryRun: args.has("--dry-run"), prune: args.has("--prune"), force: args.has("--force") };
const EMBED_BATCH = 16;
const WRITE_BATCH = 50;

function fail(message) {
  console.error(`\n✗ ${message}`);
  process.exit(1);
}

async function loadDocs() {
  const dir = path.join(root, "knowledge");
  const files = (await readdir(dir, { recursive: true }))
    .filter((file) => file.endsWith(".md") && path.basename(file).toLowerCase() !== "readme.md")
    .sort();
  const docs = [];
  for (const file of files) {
    const full = path.join(dir, file);
    docs.push(parseKnowledgeFile(await readFile(full, "utf8"), full.split(path.sep).join("/")));
  }
  return docs;
}

async function fetchExisting(supabase) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("knowledge_chunks")
      .select("source_id, chunk_index, content_hash")
      .order("source_id")
      .order("chunk_index")
      .range(from, from + 999);
    if (error) fail(`Could not read knowledge_chunks: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

let docs;
try {
  docs = await loadDocs();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
if (docs.length === 0) fail("No knowledge documents found in knowledge/.");

let local;
try {
  local = buildLocalChunks(docs, EMBEDDING_MODEL);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
const bySource = Object.groupBy(docs, (doc) => doc.sourceType);
console.log(
  `Found ${docs.length} documents (${Object.entries(bySource).map(([type, list]) => `${type}: ${list.length}`).join(", ")}) → ${local.length} chunks.`,
);
if (flags.check) {
  const longest = Math.max(...local.map((chunk) => chunk.content.length));
  console.log(`✓ Parsed and chunked OK (longest chunk: ${longest} characters). No network access was used.`);
  process.exit(0);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const embeddingUrl = (process.env.EMBEDDING_SERVICE_URL ?? "http://127.0.0.1:8765").replace(/\/+$/, "");
if (!url || !serviceKey) fail("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example).");

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const existing = await fetchExisting(supabase);
const plan = planIngestion(local, flags.force ? [] : existing, { prune: flags.prune });
if (flags.force) plan.unchanged = 0;

console.log(
  `Plan: ${plan.upserts.length} to embed+upsert, ${plan.unchanged} unchanged, ${plan.staleTails.length} sources with stale tail chunks, ${plan.prunedSources.length} sources to prune.`,
);
if (flags.dryRun) {
  for (const chunk of plan.upserts) console.log(`  ~ ${chunk.sourceId}#${chunk.chunkIndex}`);
  for (const tail of plan.staleTails) console.log(`  - ${tail.sourceId} chunk_index >= ${tail.fromIndex}`);
  for (const source of plan.prunedSources) console.log(`  - ${source} (whole source)`);
  console.log("Dry run: nothing was written.");
  process.exit(0);
}

for (let i = 0; i < plan.upserts.length; i += EMBED_BATCH) {
  const batch = plan.upserts.slice(i, i + EMBED_BATCH);
  let vectors;
  try {
    vectors = await requestEmbeddings({
      baseUrl: embeddingUrl,
      texts: batch.map((chunk) => chunk.content),
      kind: "passage",
      timeoutMs: 120_000,
      expectedDim: EMBEDDING_DIM,
      token: process.env.EMBEDDING_SERVICE_TOKEN,
    });
  } catch (error) {
    fail(`Embedding service problem at ${embeddingUrl}: ${error instanceof Error ? error.message : error}\nIs it running? See INTEGRATION_GUIDE.md.`);
  }
  const rows = batch.map((chunk, index) => ({
    source_id: chunk.sourceId,
    chunk_index: chunk.chunkIndex,
    title: chunk.title,
    source_type: chunk.sourceType,
    category: chunk.category,
    language: chunk.language,
    content: chunk.content,
    content_hash: chunk.contentHash,
    embedding: toPgVector(vectors[index]),
    embedding_model: EMBEDDING_MODEL,
  }));
  for (let j = 0; j < rows.length; j += WRITE_BATCH) {
    const { error } = await supabase
      .from("knowledge_chunks")
      .upsert(rows.slice(j, j + WRITE_BATCH), { onConflict: "source_id,chunk_index" });
    if (error) fail(`Upsert failed: ${error.message}`);
  }
  console.log(`  embedded + saved ${Math.min(i + EMBED_BATCH, plan.upserts.length)}/${plan.upserts.length}`);
}

for (const tail of plan.staleTails) {
  const { error } = await supabase.from("knowledge_chunks").delete().eq("source_id", tail.sourceId).gte("chunk_index", tail.fromIndex);
  if (error) fail(`Could not delete stale chunks of ${tail.sourceId}: ${error.message}`);
}
if (plan.prunedSources.length > 0) {
  const { error } = await supabase.from("knowledge_chunks").delete().in("source_id", plan.prunedSources);
  if (error) fail(`Prune failed: ${error.message}`);
}
console.log("✓ Ingestion finished.");
