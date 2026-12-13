import { EMBEDDING_DIM } from "./constants.ts";

export type AiConfig = {
  xai: {
    apiKey: string | null;
    model: string | null;
    baseUrl: string;
    timeoutMs: number;
    reasoningEffort: string | null;
    maxOutputTokens: number;
    temperature: number;
  };
  embedding: { url: string; timeoutMs: number; dim: number; token: string | null };
  rag: { minSimilarity: number; matchCount: number; maxContextChars: number };
  rateLimit: { clientMax: number; clientWindowMs: number; globalMax: number; globalWindowMs: number };
};

type Env = Record<string, string | undefined>;

function text(env: Env, name: string): string | null {
  const value = env[name]?.trim();
  return value ? value : null;
}

function number(env: Env, name: string, fallback: number, min: number, max: number): number {
  const raw = text(env, name);
  if (raw === null) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`Environment variable ${name} must be a number between ${min} and ${max}.`);
  }
  return value;
}

/** Pure parser so it can be tested; the server wrapper passes process.env. Throws on malformed values. */
export function parseAiConfig(env: Env): AiConfig {
  const baseUrl = (text(env, "XAI_BASE_URL") ?? "https://api.x.ai/v1").replace(/\/+$/, "");
  const embeddingUrl = (text(env, "EMBEDDING_SERVICE_URL") ?? "http://127.0.0.1:8765").replace(/\/+$/, "");
  const embeddingToken = text(env, "EMBEDDING_SERVICE_TOKEN");
  if (embeddingToken) {
    const { protocol, hostname } = new URL(embeddingUrl);
    if (protocol !== "https:" && !["127.0.0.1", "localhost", "[::1]"].includes(hostname)) {
      throw new Error("EMBEDDING_SERVICE_URL must use https when EMBEDDING_SERVICE_TOKEN is set, so the token is not sent in clear text.");
    }
  }

  return {
    xai: {
      apiKey: text(env, "XAI_API_KEY"),
      model: text(env, "XAI_MODEL"),
      baseUrl,
      timeoutMs: number(env, "XAI_TIMEOUT_MS", 40_000, 1_000, 300_000),
      // Only sent when set: supported values differ per model, so there is no safe default.
      reasoningEffort: text(env, "XAI_REASONING_EFFORT"),
      maxOutputTokens: number(env, "XAI_MAX_OUTPUT_TOKENS", 900, 100, 8_000),
      temperature: number(env, "XAI_TEMPERATURE", 0.3, 0, 1),
    },
    embedding: {
      url: embeddingUrl,
      timeoutMs: number(env, "EMBEDDING_TIMEOUT_MS", 10_000, 500, 120_000),
      dim: EMBEDDING_DIM,
      token: embeddingToken,
    },
    rag: {
      // E5 cosine scores are compressed (unrelated text still scores ~0.7), so calibrate with `pnpm ai:probe`.
      minSimilarity: number(env, "RAG_MIN_SIMILARITY", 0.78, 0, 1),
      matchCount: number(env, "RAG_MATCH_COUNT", 5, 1, 12),
      maxContextChars: number(env, "RAG_MAX_CONTEXT_CHARS", 6_000, 1_000, 30_000),
    },
    rateLimit: {
      clientMax: number(env, "AI_RATE_LIMIT_MAX", 20, 1, 1_000),
      clientWindowMs: number(env, "AI_RATE_LIMIT_WINDOW_MS", 10 * 60_000, 1_000, 24 * 3_600_000),
      globalMax: number(env, "AI_GLOBAL_RATE_LIMIT_PER_MIN", 120, 1, 100_000),
      globalWindowMs: 60_000,
    },
  };
}
