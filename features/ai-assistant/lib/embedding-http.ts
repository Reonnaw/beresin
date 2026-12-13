export type EmbeddingKind = "query" | "passage";

export class EmbeddingError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "EmbeddingError";
  }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

type EmbedOptions = {
  baseUrl: string;
  texts: readonly string[];
  kind: EmbeddingKind;
  timeoutMs: number;
  expectedDim: number;
  /** Shared secret for a service that is reachable from outside the machine (sent as a Bearer token). */
  token?: string | null;
  fetchImpl?: FetchLike;
};

/**
 * Calls the local embedding service (embedding-service/main.py). The service adds the E5 prefix
 * ("query: " or "passage: ") and L2-normalises, so the Next.js app and the ingestion script
 * always use exactly the same model and preprocessing.
 */
export async function requestEmbeddings({
  baseUrl,
  texts,
  kind,
  timeoutMs,
  expectedDim,
  token,
  fetchImpl = fetch,
}: EmbedOptions): Promise<number[][]> {
  if (texts.length === 0) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${baseUrl}/embed`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Beresin-Embedding/1.0",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ texts, kind }),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new EmbeddingError(`Embedding service answered HTTP ${response.status}.`);

    const data: unknown = await response.json();
    const embeddings = (data as { embeddings?: unknown } | null)?.embeddings;
    if (!Array.isArray(embeddings) || embeddings.length !== texts.length) {
      throw new EmbeddingError("Embedding service returned an unexpected number of vectors.");
    }
    for (const vector of embeddings) {
      if (
        !Array.isArray(vector) ||
        vector.length !== expectedDim ||
        !vector.every((value) => typeof value === "number" && Number.isFinite(value))
      ) {
        throw new EmbeddingError(`Embedding service returned a vector that is not ${expectedDim} finite numbers.`);
      }
    }
    return embeddings as number[][];
  } catch (error) {
    if (error instanceof EmbeddingError) throw error;
    const aborted = error instanceof Error && error.name === "AbortError";
    throw new EmbeddingError(
      aborted ? `Embedding service timed out after ${timeoutMs} ms.` : "Embedding service is unreachable.",
      { cause: error },
    );
  } finally {
    clearTimeout(timer);
  }
}
