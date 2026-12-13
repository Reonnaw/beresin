"use client";

import { lazy, Suspense, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useAssistantChat } from "@/features/ai-assistant/hooks/use-assistant-chat";

/**
 * The conversation window is a separate chunk: pages only pay for the small button, and the
 * window is fetched the first time the button is touched, hovered or focused.
 */
const loadPanel = () => import("@/features/ai-assistant/components/chat-panel");
const ChatPanel = lazy(() => loadPanel().then((module) => ({ default: module.ChatPanel })));

/**
 * Floating assistant available on every page. It lives in the layout, so the conversation survives
 * client-side navigation; it is fixed to the bottom-right corner and never covers the 3D canvas.
 */
export function AiAssistant() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const chat = useAssistantChat();
  const waiting = chat.status === "loading" && !open;

  function toggle() {
    if (open) return close();
    setMounted(true);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    toggleRef.current?.focus();
  }

  /** On phones the window covers the page, so following a link inside an answer closes it. */
  function onNavigate() {
    if (matchMedia("(max-width: 40rem)").matches) setOpen(false);
  }

  return (
    <>
      {mounted && (
        <Suspense fallback={null}>
          <ChatPanel id={panelId} open={open} chat={chat} onClose={close} onNavigate={onNavigate} />
        </Suspense>
      )}
      <Button
        ref={toggleRef}
        variant="accent"
        size="lg"
        className="assistant-fab fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 shadow-lg print:hidden"
        aria-expanded={open}
        aria-controls={mounted ? panelId : undefined}
        aria-haspopup="dialog"
        onClick={toggle}
        onPointerEnter={loadPanel}
        onFocus={loadPanel}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12Z" strokeLinejoin="round" />
        </svg>
        {open ? "Tutup" : "Tanya AI"}
        {waiting && (
          <span aria-hidden className="absolute -top-1 -right-1 flex size-3">
            <span className="assistant-ping absolute inline-flex size-full rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex size-3 rounded-full bg-primary" />
          </span>
        )}
      </Button>
    </>
  );
}
