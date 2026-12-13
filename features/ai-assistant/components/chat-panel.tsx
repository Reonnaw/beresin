"use client";

import { type KeyboardEvent, type SubmitEvent, useEffect, useRef, useState } from "react";

import { Button, focusRing } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { inputStyles } from "@/components/ui/field";
import { LoadingText } from "@/components/ui/loading-text";
import { ChatMessage } from "@/features/ai-assistant/components/chat-message";
import type { useAssistantChat } from "@/features/ai-assistant/hooks/use-assistant-chat";
import { MAX_USER_MESSAGE_CHARS } from "@/features/ai-assistant/lib/constants";
import { cn } from "@/lib/cn";

const STARTERS = [
  "Laptop saya cepat panas, kemungkinan penyebabnya apa?",
  "Bagaimana cara memakai Workbench?",
  "Berapa harga SSD dan apa ratingnya?",
] as const;

type ChatPanelProps = {
  id: string;
  open: boolean;
  chat: ReturnType<typeof useAssistantChat>;
  onClose: () => void;
  /** Called when a link inside an answer is followed, so the panel can get out of the way on phones. */
  onNavigate: () => void;
};

/**
 * The conversation window. It stays mounted once loaded and only toggles `data-open`, which is what
 * lets the CSS animate both opening and closing; while closed it is `inert`, so keyboard and
 * screen readers skip it.
 */
export function ChatPanel({ id, open, chat, onClose, onNavigate }: ChatPanelProps) {
  const { messages, status, error, send, retry, clear } = chat;
  const [draft, setDraft] = useState("");
  const [shown, setShown] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const loading = status === "loading";

  // One frame after mounting, so the first opening animates from the closed state too.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(open));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (shown) inputRef.current?.focus({ preventScroll: true });
  }, [shown]);

  useEffect(() => {
    const log = logRef.current;
    if (!log) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    log.scrollTo({ top: log.scrollHeight, behavior: calm ? "auto" : "smooth" });
  }, [messages, loading, error]);

  function submit() {
    if (!draft.trim() || loading) return;
    send(draft);
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter inserts a newline; ignore Enter while an IME is composing.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <Card
      id={id}
      role="dialog"
      aria-label="Asisten Beresin"
      aria-hidden={!open}
      inert={!open}
      data-open={shown}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="assistant-panel fixed right-4 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+3.5rem)] z-50 flex h-[min(36rem,calc(100dvh-9rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden shadow-xl print:hidden"
    >
      <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-bold tracking-tight">Asisten Beresin</h2>
          <p className="text-xs text-muted">Soal laptop dan cara memakai Beresin</p>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clear} disabled={loading}>
              Percakapan baru
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Tutup asisten AI">
            <span aria-hidden className="text-lg leading-none">
              ×
            </span>
          </Button>
        </div>
      </header>

      <div
        ref={logRef}
        role="log"
        aria-label="Percakapan dengan asisten"
        aria-live="polite"
        aria-busy={loading}
        tabIndex={0}
        className={cn("flex flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4", focusRing, "focus-visible:-outline-offset-2")}
      >
        {messages.length === 0 ? (
          <div className="assistant-message flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <h3 className="text-xl font-bold text-balance">Tanya apa saja soal laptopmu.</h3>
              <p className="text-sm text-muted">
                Aku bisa menjelaskan komponen dan gejala kerusakan, harga dan stok spare part, serta cara memakai
                Beresin. Jawabanku perkiraan, bukan hasil pemeriksaan.
              </p>
            </div>
            <ul className="flex flex-col gap-2">
              {STARTERS.map((question) => (
                <li key={question}>
                  <button
                    type="button"
                    onClick={() => send(question)}
                    disabled={loading}
                    className={cn(
                      "w-full rounded-sm border border-border bg-surface px-3 py-2 text-left text-sm transition-colors hover:bg-surface-muted disabled:opacity-50",
                      focusRing,
                    )}
                  >
                    {question}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} onNavigate={onNavigate} />
            ))}
          </ul>
        )}

        {loading && (
          <div className="assistant-message flex items-center gap-2">
            <span aria-hidden className="flex gap-1">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="assistant-dot size-1.5 rounded-full bg-muted"
                  style={{ "--i": dot } as React.CSSProperties}
                />
              ))}
            </span>
            <LoadingText>Menyusun jawaban…</LoadingText>
          </div>
        )}
        {error && (
          <div role="alert" className="assistant-message flex flex-col items-start gap-2 text-sm text-danger">
            <p>{error}</p>
            <Button variant="secondary" size="sm" onClick={retry} disabled={loading}>
              Coba lagi
            </Button>
          </div>
        )}
      </div>

      <form
        onSubmit={(event: SubmitEvent<HTMLFormElement>) => {
          event.preventDefault();
          submit();
        }}
        className="flex flex-col gap-2 border-t border-border bg-surface p-3"
      >
        <label htmlFor={`${id}-input`} className="sr-only">
          Pertanyaan untuk asisten
        </label>
        <textarea
          id={`${id}-input`}
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          maxLength={MAX_USER_MESSAGE_CHARS}
          placeholder="Tulis pertanyaanmu…"
          className={cn(inputStyles, "resize-none text-base sm:text-sm")}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted tabular-nums">
            {draft.length > MAX_USER_MESSAGE_CHARS * 0.8
              ? `${draft.length}/${MAX_USER_MESSAGE_CHARS} karakter`
              : "Bukan diagnosis pasti. Ke teknisi bila berisiko."}
          </p>
          <Button type="submit" size="sm" disabled={loading || draft.trim().length === 0}>
            Kirim
          </Button>
        </div>
      </form>
    </Card>
  );
}
