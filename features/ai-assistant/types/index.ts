import type { KNOWLEDGE_SOURCE_TYPES } from "../lib/constants.ts";

export type KnowledgeSourceType = (typeof KNOWLEDGE_SOURCE_TYPES)[number];

export type ChatRole = "user" | "assistant";
export type ChatTurn = { role: ChatRole; content: string };

/** One row returned by the match_knowledge_chunks SQL function. */
export type KnowledgeMatch = {
  id: string;
  sourceId: string;
  title: string;
  sourceType: KnowledgeSourceType;
  category: string;
  language: string;
  chunkIndex: number;
  content: string;
  similarity: number;
};

/** A reference shown under an answer. S* = knowledge chunk, D* = live database table. */
export type SourceRef = {
  ref: string;
  kind: "knowledge" | "database";
  title: string;
  sourceType?: KnowledgeSourceType;
  category?: string;
  similarity?: number;
  /** True when the answer text cites this ref explicitly, e.g. [S1]. */
  cited: boolean;
  /** Page of the app where the person can see the live data behind a database source. */
  href?: string;
};

export type RetrievalStatus = "ok" | "empty" | "unavailable";
export type StructuredStatus = "used" | "none" | "unavailable";

export type ChatSuccessBody = {
  message: { role: "assistant"; content: string };
  sources: SourceRef[];
  meta: { retrieval: RetrievalStatus; structured: StructuredStatus };
};

export type ChatErrorCode =
  | "invalid_request"
  | "payload_too_large"
  | "unsupported_media_type"
  | "rate_limited"
  | "assistant_not_configured"
  | "llm_unavailable"
  | "llm_timeout"
  | "llm_bad_response"
  | "internal";

export type ChatErrorBody = { error: { code: ChatErrorCode; message: string } };

/** Pre-formatted rows from a Supabase table, ready to be placed in the prompt. */
export type StructuredBlock = {
  /** Human title shown as the source, e.g. "Katalog spare part (tabel spare_parts)". */
  title: string;
  table: "spare_parts" | "diagnostic_issues";
  /** Page of the app that shows the same data. */
  href: string;
  text: string;
};
