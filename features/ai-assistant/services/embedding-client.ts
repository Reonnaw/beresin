import "server-only";

import { requestEmbeddings } from "@/features/ai-assistant/lib/embedding-http";
import { getAiConfig } from "@/features/ai-assistant/services/ai-config";

/** Embeds one user question with the local E5 service ("query: " prefix is added by the service). */
export async function embedQuery(text: string): Promise<number[]> {
  const { embedding } = getAiConfig();
  const [vector] = await requestEmbeddings({
    baseUrl: embedding.url,
    texts: [text],
    kind: "query",
    timeoutMs: embedding.timeoutMs,
    expectedDim: embedding.dim,
    token: embedding.token,
  });
  if (!vector) throw new Error("Embedding service returned no vector.");
  return vector;
}
