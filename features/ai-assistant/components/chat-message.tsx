import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { actionLinkStyles, inlineLinkStyles } from "@/components/ui/text-link";
import type { UiMessage } from "@/features/ai-assistant/hooks/use-assistant-chat";
import { SOURCE_TYPE_LABELS } from "@/features/ai-assistant/lib/constants";
import { splitRoutes } from "@/features/ai-assistant/lib/linkify";
import { cn } from "@/lib/cn";

type ChatMessageProps = { message: UiMessage; onNavigate: () => void };

/** One chat bubble. Answers turn page paths such as /spare-parts into real links. */
export function ChatMessage({ message, onNavigate }: ChatMessageProps) {
  const fromUser = message.role === "user";
  const cited = message.sources?.some((source) => source.cited) ?? false;

  return (
    <li className={cn("assistant-message flex flex-col gap-1.5", fromUser ? "items-end" : "items-start")}>
      <p className="text-2xs font-semibold text-muted">{fromUser ? "Kamu" : "Asisten Beresin"}</p>
      <div
        className={cn(
          "max-w-[92%] rounded-md border px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words",
          fromUser
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-surface-muted text-foreground",
        )}
      >
        {fromUser
          ? message.content
          : splitRoutes(message.content).map((part, index) =>
              part.type === "link" ? (
                <Link key={index} href={part.href} onClick={onNavigate} className={inlineLinkStyles}>
                  {part.value}
                </Link>
              ) : (
                part.value
              ),
            )}
      </div>

      {message.notice && <p className="max-w-[92%] text-xs text-danger">{message.notice}</p>}

      {!fromUser && message.sources && message.sources.length > 0 && (
        <div className="flex max-w-[92%] flex-col gap-1.5 text-xs text-muted">
          <p className="font-semibold">{cited ? "Sumber" : "Konteks terkait"}</p>
          <ul className="flex flex-col gap-1.5">
            {message.sources.map((source) => (
              <li key={source.ref} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-foreground tabular-nums">[{source.ref}]</span>
                <span>{source.title}</span>
                <Badge>
                  {source.kind === "database"
                    ? "Data Beresin"
                    : source.sourceType
                      ? SOURCE_TYPE_LABELS[source.sourceType]
                      : "Pengetahuan"}
                </Badge>
                {source.href && (
                  <Link href={source.href} onClick={onNavigate} className={actionLinkStyles}>
                    Buka halaman
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
