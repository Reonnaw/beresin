import "server-only";

import { type AiConfig, parseAiConfig } from "@/features/ai-assistant/lib/config";

let cached: AiConfig | undefined;

/** Reads process.env once. Throws when a variable is set but malformed. */
export function getAiConfig(): AiConfig {
  cached ??= parseAiConfig(process.env);
  return cached;
}
