import { AssistantError, USER_MESSAGES } from "./errors.ts";
import {
  HISTORY_TURNS_TO_MODEL,
  MAX_ASSISTANT_MESSAGE_CHARS,
  MAX_REQUEST_MESSAGES,
  MAX_USER_MESSAGE_CHARS,
} from "./constants.ts";
import { cleanUserText } from "./text.ts";
import type { ChatTurn } from "../types/index.ts";

function invalid(detail: string): AssistantError {
  return new AssistantError("invalid_request", 400, USER_MESSAGES.invalid_request, { cause: detail });
}

/**
 * Validates the JSON body of POST /api/ai/chat and returns the turns that may be forwarded to the model:
 * only the latest HISTORY_TURNS_TO_MODEL messages, cleaned, and ending with a user message.
 */
export function parseChatRequest(raw: unknown): ChatTurn[] {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw invalid("body is not an object");
  const { messages } = raw as { messages?: unknown };
  if (!Array.isArray(messages) || messages.length === 0) throw invalid("messages missing");
  if (messages.length > MAX_REQUEST_MESSAGES) throw invalid("too many messages");

  const turns: ChatTurn[] = [];
  for (const item of messages) {
    if (typeof item !== "object" || item === null) throw invalid("message is not an object");
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (role !== "user" && role !== "assistant") throw invalid("unknown role");
    if (typeof content !== "string") throw invalid("content is not a string");

    const cleaned = cleanUserText(content);
    const limit = role === "user" ? MAX_USER_MESSAGE_CHARS : MAX_ASSISTANT_MESSAGE_CHARS;
    if (cleaned.length === 0) throw invalid("empty message");
    if (cleaned.length > limit) {
      throw new AssistantError(
        "invalid_request",
        400,
        role === "user"
          ? `Pesan terlalu panjang. Maksimal ${MAX_USER_MESSAGE_CHARS} karakter.`
          : USER_MESSAGES.invalid_request,
        { cause: "message too long" },
      );
    }
    turns.push({ role, content: cleaned });
  }

  if (turns[turns.length - 1]?.role !== "user") throw invalid("last message must come from the user");
  return turns.slice(-HISTORY_TURNS_TO_MODEL);
}
