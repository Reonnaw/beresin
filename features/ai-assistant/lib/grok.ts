import { assistantError } from "./errors.ts";
import type { ChatTurn } from "../types/index.ts";

export type GrokSettings = {
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs: number;
  reasoningEffort: string | null;
  maxOutputTokens: number;
  temperature: number;
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

type OutputPart = { type?: unknown; text?: unknown };
type OutputItem = { type?: unknown; role?: unknown; content?: unknown };

/**
 * Reads the assistant text from an xAI Responses API body:
 * output[] -> items of type "message" -> content[] parts of type "output_text".
 * Reasoning items and anything else are ignored.
 */
export function extractGrokText(body: unknown): string {
  if (typeof body !== "object" || body === null) throw assistantError("llm_bad_response", 502, "body is not an object");
  const { output, error } = body as { output?: unknown; error?: unknown };
  if (error) throw assistantError("llm_bad_response", 502, `api error object: ${JSON.stringify(error).slice(0, 300)}`);
  if (!Array.isArray(output)) throw assistantError("llm_bad_response", 502, "output is missing");

  const text = (output as OutputItem[])
    .filter((item) => item?.type === "message" && Array.isArray(item.content))
    .flatMap((item) => item.content as OutputPart[])
    .filter((part) => part?.type === "output_text" && typeof part.text === "string")
    .map((part) => part.text as string)
    .join("")
    .trim();

  if (!text) throw assistantError("llm_bad_response", 502, "no output_text in response");
  return text;
}

export async function generateWithGrok(
  settings: GrokSettings,
  input: { instructions: string; turns: readonly ChatTurn[]; safetyIdentifier: string },
  fetchImpl: FetchLike = fetch,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), settings.timeoutMs);

  const host = new URL(settings.baseUrl).hostname;
  const payload = {
    model: settings.model,
    instructions: input.instructions,
    input: input.turns.map((turn) => ({ role: turn.role, content: turn.content })),
    max_output_tokens: settings.maxOutputTokens,
    temperature: settings.temperature,
    // xAI only: Groq's Responses API rejects these and keeps no conversation state anyway.
    // store: false stops xAI from keeping conversations (stored for 30 days by default).
    ...(host === "api.x.ai" ? { store: false, safety_identifier: input.safetyIdentifier } : {}),
    ...(settings.reasoningEffort ? { reasoning: { effort: settings.reasoningEffort } } : {}),
  };

  let response: Response;
  try {
    response = await fetchImpl(`${settings.baseUrl}/responses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.apiKey}` },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    clearTimeout(timer);
    if (error instanceof Error && error.name === "AbortError") throw assistantError("llm_timeout", 504, error);
    throw assistantError("llm_unavailable", 502, error);
  }

  try {
    if (!response.ok) {
      // 401/403 = bad key, 400/404 = bad model name, 429 = quota, 5xx = xAI outage: the user sees one generic message.
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      throw assistantError("llm_unavailable", 502, `${host} HTTP ${response.status}: ${detail}`);
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") throw assistantError("llm_timeout", 504, error);
      throw assistantError("llm_bad_response", 502, error);
    }
    return extractGrokText(body);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw assistantError("llm_timeout", 504, error);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
