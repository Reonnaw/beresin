import Link from "next/link";

import { focusRing } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { MODULE_LABELS, MODULE_TYPES } from "@/lib/constants/modules";
import type { ModuleType } from "@/types/domain";

function catalogHref(module?: ModuleType) {
  return module ? `/spare-parts?module=${module}` : "/spare-parts";
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: string }) {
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

/** Link-based filters: they work without JavaScript and keep the URL shareable. */
export function CatalogFilters({ active }: { active?: ModuleType }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Modul">
      <FilterChip href={catalogHref()} active={!active}>
        Semua
      </FilterChip>
      {MODULE_TYPES.map((type) => (
        <FilterChip key={type} href={catalogHref(type)} active={active === type}>
          {MODULE_LABELS[type]}
        </FilterChip>
      ))}
    </div>
  );
}
