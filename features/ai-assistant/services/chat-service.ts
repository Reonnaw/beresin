import "server-only";

import { createHash } from "node:crypto";

import { runChat } from "@/features/ai-assistant/lib/chat-pipeline";
import { assistantError } from "@/features/ai-assistant/lib/errors";
import { generateWithGrok } from "@/features/ai-assistant/lib/grok";
import { getAiConfig } from "@/features/ai-assistant/services/ai-config";
import { embedQuery } from "@/features/ai-assistant/services/embedding-client";
import { searchKnowledge } from "@/features/ai-assistant/services/retrieval-service";
import { loadStructuredBlocks } from "@/features/ai-assistant/services/structured-data-service";
import type { ChatSuccessBody, ChatTurn } from "@/features/ai-assistant/types";

/** Wires the real embedding service, Supabase and Grok into the pipeline. */
export async function answerChat(turns: ChatTurn[], clientKey: string): Promise<ChatSuccessBody> {
  const config = getAiConfig();
  const { apiKey, model } = config.xai;
  if (!apiKey || !model) {
    throw assistantError("assistant_not_configured", 503, "XAI_API_KEY or XAI_MODEL is not set.");
  }

  // xAI asks for a stable hashed identifier instead of a raw user id or IP.
  const safetyIdentifier = createHash("sha256").update(clientKey).digest("hex").slice(0, 32);

  return runChat(
    turns,
    {
      embedQuery,
      searchKnowledge,
      loadStructured: loadStructuredBlocks,
      generate: ({ instructions, turns: history }) =>
        generateWithGrok({ ...config.xai, apiKey, model }, { instructions, turns: history, safetyIdentifier }),
      now: () => new Date(),
      log: (message, detail) => console.error(`[ai-assistant] ${message}`, detail),
    },
    { matchLimit: config.rag.matchCount, maxContextChars: config.rag.maxContextChars },
  );
}
