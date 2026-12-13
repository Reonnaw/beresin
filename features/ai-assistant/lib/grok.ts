import { assistantError } from "./errors.ts";
import type { ChatTurn } from "../types/index.ts";

export type GrokSettings = {
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs: number;
  maxOutputTokens: number;
  temperature: number;
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

type ChatCompletionBody = {
  choices?: Array<{
    message?: {
      role?: unknown;
      content?: unknown;
    };
  }>;
  error?: unknown;
};

export function extractGrokText(body: unknown): string {
  if (typeof body !== "object" || body === null) {
    throw assistantError("llm_bad_response", 502, "body is not an object");
  }

  const data = body as ChatCompletionBody;
  if (data.error) {
    throw assistantError("llm_bad_response", 502, `api error object: ${JSON.stringify(data.error).slice(0, 300)}`);
  }

  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw assistantError("llm_bad_response", 502, "message content is missing or empty");
  }

  return content.trim();
}

export async function generateWithGrok(
  settings: GrokSettings,
  input: { instructions: string; turns: readonly ChatTurn[] },
  fetchImpl: FetchLike = fetch,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), settings.timeoutMs);

  const payload = {
    model: settings.model,
    messages: [
      { role: "system", content: input.instructions },
      ...input.turns.map((turn) => ({ role: turn.role, content: turn.content })),
    ],
    max_completion_tokens: settings.maxOutputTokens,
    temperature: settings.temperature,
  };

  try {
    const response = await fetchImpl(`${settings.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      throw assistantError("llm_unavailable", 502, `Groq HTTP ${response.status}: ${detail}`);
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw assistantError("llm_timeout", 504, error);
      }
      throw assistantError("llm_bad_response", 502, error);
    }

    return extractGrokText(body);
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      ["llm_unavailable", "llm_bad_response", "llm_timeout"].includes(String(error.code))
    ) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw assistantError("llm_timeout", 504, error);
    }

    throw assistantError("llm_unavailable", 502, error);
  } finally {
    clearTimeout(timer);
  }
}
