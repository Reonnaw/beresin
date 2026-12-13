"use client";

import { useCallback, useRef, useState } from "react";

import { MAX_USER_MESSAGE_CHARS } from "@/features/ai-assistant/lib/constants";
import type { ChatErrorBody, ChatSuccessBody, SourceRef } from "@/features/ai-assistant/types";

export type UiMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  sources?: SourceRef[];
  notice?: string;
};

type Status = "idle" | "loading";

/** Latest messages sent with each request; the server trims further and never trusts this number. */
const HISTORY_SENT = 8;
const REQUEST_TIMEOUT_MS = 60_000;
const GENERIC_ERROR = "Asisten AI tidak dapat dihubungi. Periksa koneksimu lalu coba lagi.";

function isSuccess(body: unknown): body is ChatSuccessBody {
  const candidate = body as Partial<ChatSuccessBody> | null;
  return (
    typeof candidate?.message?.content === "string" &&
    Array.isArray(candidate.sources) &&
    typeof candidate.meta === "object"
  );
}

function noticeFor(meta: ChatSuccessBody["meta"]): string | undefined {
  if (meta.retrieval === "unavailable") {
    return "Basis pengetahuan sedang tidak dapat diakses, jadi jawaban ini terbatas.";
  }
  if (meta.structured === "unavailable") {
    return "Data harga dan stok sedang tidak dapat dimuat.";
  }
  return undefined;
}

/** Conversation state for the floating assistant. Lives only in memory: a page reload clears it. */
export function useAssistantChat() {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const nextId = useRef(1);
  const abortRef = useRef<AbortController | null>(null);

  const request = useCallback(async (history: UiMessage[]) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    setStatus("loading");
    setError(null);
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.slice(-HISTORY_SENT).map(({ role, content }) => ({ role, content })),
        }),
        signal: controller.signal,
      });

      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setError((body as ChatErrorBody | null)?.error?.message ?? GENERIC_ERROR);
        return;
      }
      if (!isSuccess(body)) {
        setError("Respons asisten tidak dapat dibaca. Coba kirim ulang.");
        return;
      }
      setMessages((current) => [
        ...current,
        {
          id: nextId.current++,
          role: "assistant",
          content: body.message.content,
          sources: body.sources,
          notice: noticeFor(body.meta),
        },
      ]);
    } catch (cause) {
      if (controller.signal.aborted && abortRef.current !== controller) return; // superseded by a newer request
      setError(
        cause instanceof DOMException && cause.name === "AbortError"
          ? "Asisten terlalu lama merespons. Coba lagi."
          : GENERIC_ERROR,
      );
    } finally {
      clearTimeout(timer);
      if (abortRef.current === controller) {
        abortRef.current = null;
        setStatus("idle");
      }
    }
  }, []);

  const send = useCallback(
    (text: string) => {
      const content = text.trim().slice(0, MAX_USER_MESSAGE_CHARS);
      if (!content || status === "loading") return;
      const next: UiMessage[] = [...messages, { id: nextId.current++, role: "user", content }];
      setMessages(next);
      void request(next);
    },
    [messages, request, status],
  );

  /** Re-sends the conversation after a failure; the last message is still the unanswered user message. */
  const retry = useCallback(() => {
    if (status === "loading" || messages[messages.length - 1]?.role !== "user") return;
    void request(messages);
  }, [messages, request, status]);

  const clear = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setError(null);
    setStatus("idle");
  }, []);

  return { messages, status, error, send, retry, clear };
}
