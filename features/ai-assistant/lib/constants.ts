export const EMBEDDING_MODEL = "intfloat/multilingual-e5-small";
/** Must equal the vector(N) size in the knowledge_chunks migration. */
export const EMBEDDING_DIM = 384;

export const KNOWLEDGE_SOURCE_TYPES = ["general_hardware", "beresin_docs"] as const;
export const KNOWLEDGE_LANGUAGES = ["id", "en"] as const;

export const SOURCE_TYPE_LABELS = {
  general_hardware: "Pengetahuan umum laptop",
  beresin_docs: "Dokumentasi Beresin",
} as const satisfies Record<(typeof KNOWLEDGE_SOURCE_TYPES)[number], string>;

export const MAX_USER_MESSAGE_CHARS = 1000;
export const MAX_ASSISTANT_MESSAGE_CHARS = 4000;
/** Hard cap on how many history messages the endpoint accepts at all. */
export const MAX_REQUEST_MESSAGES = 20;
/** How many of the latest messages are forwarded to Grok. */
export const HISTORY_TURNS_TO_MODEL = 6;
export const MAX_BODY_BYTES = 32 * 1024;
