import { createHash } from "node:crypto";

import { chunkMarkdown } from "./chunking.ts";
import type { KnowledgeDoc } from "./knowledge-parse.ts";

export type LocalChunk = {
  sourceId: string;
  chunkIndex: number;
  title: string;
  sourceType: string;
  category: string;
  language: string;
  content: string;
  contentHash: string;
};

export type ExistingRow = { source_id: string; chunk_index: number; content_hash: string };

/** Hash of everything that feeds the embedding or the stored metadata; any change triggers a re-embed. */
export function computeContentHash(input: {
  model: string;
  title: string;
  sourceType: string;
  category: string;
  language: string;
  chunkIndex: number;
  content: string;
}): string {
  return createHash("sha256").update(JSON.stringify(input)).digest("hex");
}

export function buildLocalChunks(docs: readonly KnowledgeDoc[], model: string, maxChars?: number): LocalChunk[] {
  const seen = new Set<string>();
  return docs.flatMap((doc) => {
    if (seen.has(doc.sourceId)) throw new Error(`Duplicate source_id "${doc.sourceId}" in knowledge files.`);
    seen.add(doc.sourceId);
    return chunkMarkdown(doc.body, { title: doc.title, maxChars }).map(({ chunkIndex, content }) => ({
      sourceId: doc.sourceId,
      chunkIndex,
      title: doc.title,
      sourceType: doc.sourceType,
      category: doc.category,
      language: doc.language,
      content,
      contentHash: computeContentHash({ model, title: doc.title, sourceType: doc.sourceType, category: doc.category, language: doc.language, chunkIndex, content }),
    }));
  });
}

export type IngestPlan = {
  unchanged: number;
  upserts: LocalChunk[];
  /** Chunks that no longer exist because a document got shorter: delete chunk_index >= fromIndex. */
  staleTails: { sourceId: string; fromIndex: number }[];
  /** Sources present in the database but no longer on disk (only filled with prune = true). */
  prunedSources: string[];
};

/**
 * Compares what is on disk with what is in the database. Running it twice on unchanged files
 * yields an empty plan, which is what makes `ingest` safe to re-run without duplicating rows.
 */
export function planIngestion(local: readonly LocalChunk[], existing: readonly ExistingRow[], { prune }: { prune: boolean }): IngestPlan {
  const existingByKey = new Map(existing.map((row) => [`${row.source_id}:${row.chunk_index}`, row.content_hash]));
  const upserts = local.filter((chunk) => existingByKey.get(`${chunk.sourceId}:${chunk.chunkIndex}`) !== chunk.contentHash);

  const localCounts = new Map<string, number>();
  for (const chunk of local) localCounts.set(chunk.sourceId, (localCounts.get(chunk.sourceId) ?? 0) + 1);

  const staleTails: IngestPlan["staleTails"] = [];
  const dbOnly = new Set<string>();
  for (const row of existing) {
    const count = localCounts.get(row.source_id);
    if (count === undefined) dbOnly.add(row.source_id);
    else if (row.chunk_index >= count && !staleTails.some((tail) => tail.sourceId === row.source_id)) {
      staleTails.push({ sourceId: row.source_id, fromIndex: count });
    }
  }

  return {
    unchanged: local.length - upserts.length,
    upserts,
    staleTails,
    prunedSources: prune ? [...dbOnly].sort() : [],
  };
}
