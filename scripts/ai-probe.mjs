// Shows what retrieval returns for a question, with raw similarity scores, so you can pick RAG_MIN_SIMILARITY.
//   pnpm ai:probe -- "laptop saya cepat panas"
// Uses the anon key (same access as the chat route) and the local embedding service.
import { createClient } from "@supabase/supabase-js";

import { EMBEDDING_DIM } from "../features/ai-assistant/lib/constants.ts";
import { requestEmbeddings } from "../features/ai-assistant/lib/embedding-http.ts";
import { toPgVector } from "../features/ai-assistant/lib/vector.ts";

const question = process.argv.slice(2).filter((arg) => arg !== "--").join(" ").trim();
if (!question) {
  console.error('Usage: pnpm ai:probe -- "your question"');
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anon) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.");
  process.exit(1);
}

const [vector] = await requestEmbeddings({
  baseUrl: (process.env.EMBEDDING_SERVICE_URL ?? "http://127.0.0.1:8765").replace(/\/+$/, ""),
  texts: [question],
  kind: "query",
  timeoutMs: 30_000,
  expectedDim: EMBEDDING_DIM,
  token: process.env.EMBEDDING_SERVICE_TOKEN,
});
const supabase = createClient(url, anon, { auth: { persistSession: false } });
const { data, error } = await supabase.rpc("match_knowledge_chunks", {
  query_embedding: toPgVector(vector),
  match_count: 12,
  min_similarity: 0,
});
if (error) {
  console.error(`Search failed: ${error.message}`);
  process.exit(1);
}
console.log(`Question: ${question}\nCurrent RAG_MIN_SIMILARITY: ${process.env.RAG_MIN_SIMILARITY ?? "0.78 (default)"}\n`);
for (const row of data) {
  const snippet = row.content.split("\n").slice(2).join(" ").slice(0, 90);
  console.log(`${row.similarity.toFixed(3)}  [${row.source_type}] ${row.source_id}#${row.chunk_index}  ${snippet}`);
}
