import "server-only";

import { KNOWLEDGE_SOURCE_TYPES } from "@/features/ai-assistant/lib/constants";
import { toPgVector } from "@/features/ai-assistant/lib/vector";
import { getAiConfig } from "@/features/ai-assistant/services/ai-config";
import type { KnowledgeMatch, KnowledgeSourceType } from "@/features/ai-assistant/types";
import { createClient } from "@/lib/supabase/server";

const isSourceType = (value: string): value is KnowledgeSourceType =>
  (KNOWLEDGE_SOURCE_TYPES as readonly string[]).includes(value);

/**
 * Similarity search through the match_knowledge_chunks SQL function, using the visitor's own
 * Supabase session (anon or authenticated). The service-role key is never used for chat.
 * Rows below RAG_MIN_SIMILARITY are filtered in SQL, so an empty list means "nothing relevant".
 */
export async function searchKnowledge(embedding: number[]): Promise<KnowledgeMatch[]> {
  const { rag } = getAiConfig();
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("match_knowledge_chunks", {
    query_embedding: toPgVector(embedding),
    // Over-fetch a little: selectChunks trims by focus, per-source cap and character budget.
    match_count: Math.min(rag.matchCount * 2, 12),
    min_similarity: rag.minSimilarity,
  });
  if (error) throw new Error(`match_knowledge_chunks failed: ${error.code ?? ""} ${error.message}`);

  return data.flatMap((row) =>
    isSourceType(row.source_type)
      ? [
          {
            id: row.id,
            sourceId: row.source_id,
            title: row.title,
            sourceType: row.source_type,
            category: row.category,
            language: row.language,
            chunkIndex: row.chunk_index,
            content: row.content,
            similarity: row.similarity,
          },
        ]
      : [],
  );
}
