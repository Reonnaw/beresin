import Link from "next/link";

import { focusRing } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/** Link-based filter: works without JavaScript and keeps the URL shareable. */
export function FilterChip({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "rounded-sm border px-2.5 py-1 text-sm transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-surface hover:bg-surface-muted",
        focusRing,
      )}
    >
      {children}
    </Link>
  );
}
