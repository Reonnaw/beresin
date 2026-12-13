import { MAX_BODY_BYTES } from "@/features/ai-assistant/lib/constants";
import { clientKeyFromHeaders, readTextLimited } from "@/features/ai-assistant/lib/body";
import { assistantError, AssistantError } from "@/features/ai-assistant/lib/errors";
import { createRateLimiter, type RateLimiter } from "@/features/ai-assistant/lib/rate-limit";
import { parseChatRequest } from "@/features/ai-assistant/lib/validation";
import { getAiConfig } from "@/features/ai-assistant/services/ai-config";
import { answerChat } from "@/features/ai-assistant/services/chat-service";
import type { ChatErrorBody } from "@/features/ai-assistant/types";

// Hosting platforms (Vercel) read this as the function time limit; it must exceed embedding + database + Grok time.
export const maxDuration = 60;

// Process-local limiters (one Node process on one VM). See INTEGRATION_GUIDE.md for the limits.
let limiters: { client: RateLimiter; global: RateLimiter } | undefined;

function getLimiters() {
  const { rateLimit } = getAiConfig();
  limiters ??= {
    client: createRateLimiter({ max: rateLimit.clientMax, windowMs: rateLimit.clientWindowMs }),
    global: createRateLimiter({ max: rateLimit.globalMax, windowMs: rateLimit.globalWindowMs }),
  };
  return limiters;
}

function errorResponse(error: AssistantError, extraHeaders?: Record<string, string>) {
  const body: ChatErrorBody = { error: { code: error.code, message: error.message } };
  return Response.json(body, {
    status: error.status,
    headers: { "Cache-Control": "no-store", ...extraHeaders },
  });
}

export async function POST(request: Request) {
  try {
    let limits: ReturnType<typeof getLimiters>;
    try {
      limits = getLimiters();
    } catch (cause) {
      // A malformed AI_* / XAI_* variable: surface as "not configured" instead of a blind 500.
      throw assistantError("assistant_not_configured", 503, cause);
    }
    const { client, global } = limits;

    if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      throw assistantError("unsupported_media_type", 415);
    }

    const clientKey = clientKeyFromHeaders(request.headers);
    const clientLimit = client.check(clientKey);
    const globalLimit = global.check("all");
    if (!clientLimit.allowed || !globalLimit.allowed) {
      const retryAfter = Math.max(clientLimit.retryAfterSeconds, globalLimit.retryAfterSeconds);
      return errorResponse(assistantError("rate_limited", 429), { "Retry-After": String(retryAfter) });
    }

    const text = await readTextLimited(request, MAX_BODY_BYTES);
    if (text === null) throw assistantError("payload_too_large", 413);

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch (cause) {
      throw assistantError("invalid_request", 400, cause);
    }

    const turns = parseChatRequest(json);
    const body = await answerChat(turns, clientKey);
    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AssistantError) {
      // Technical cause stays in the server log; the browser only gets the safe message.
      if (error.cause) console.error(`[ai-assistant] ${error.code}`, error.cause);
      return errorResponse(error);
    }
    console.error("[ai-assistant] unexpected error", error);
    return errorResponse(assistantError("internal", 500));
  }
}
