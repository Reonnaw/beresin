import "server-only";

import { runChat } from "@/features/ai-assistant/lib/chat-pipeline";
import { assistantError } from "@/features/ai-assistant/lib/errors";
import { generateWithGrok } from "@/features/ai-assistant/lib/grok";
import { getAiConfig } from "@/features/ai-assistant/services/ai-config";
import { embedQuery } from "@/features/ai-assistant/services/embedding-client";
import { searchKnowledge } from "@/features/ai-assistant/services/retrieval-service";
import { loadStructuredBlocks } from "@/features/ai-assistant/services/structured-data-service";
import type { ChatSuccessBody, ChatTurn } from "@/features/ai-assistant/types";

/** Wires the Groq LLM, embedding service and Supabase into the pipeline. */
export async function answerChat(turns: ChatTurn[], clientKey: string): Promise<ChatSuccessBody> {
  const config = getAiConfig();
  const { apiKey, model } = config.llm;

  if (!apiKey || !model) {
    throw assistantError("assistant_not_configured", 503, "LLM_API_KEY or LLM_MODEL is not set.");
  }

  return runChat(
    turns,
    {
      embedQuery,
      searchKnowledge,
      loadStructured: loadStructuredBlocks,
      generate: ({ instructions, turns: history }) =>
        generateWithGrok({ ...config.llm, apiKey, model }, { instructions, turns: history }),
      now: () => new Date(),
      log: (message, detail) => console.error(`[ai-assistant] ${message}`, detail),
    },
    { matchLimit: config.rag.matchCount, maxContextChars: config.rag.maxContextChars },
  );
}
