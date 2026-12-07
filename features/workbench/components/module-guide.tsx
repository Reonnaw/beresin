"use client";

import Link from "next/link";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { actionLinkStyles } from "@/components/ui/text-link";
import { MODULE_GUIDE, type UpgradeLevel } from "@/features/workbench/lib/module-guide";
import { MODULE_LABELS } from "@/lib/constants/modules";
import { useWorkbenchStore } from "@/stores/workbench-store";

const LEVEL_TONES = {
  Mudah: "success",
  Sedang: "neutral",
  Sulit: "danger",
} as const satisfies Record<UpgradeLevel, BadgeTone>;

/** What the selected part is, in words for someone opening a laptop for the first time. */
export function ModuleGuide() {
  const selected = useWorkbenchStore((s) => s.selectedModule);
  if (!selected) return null;

  const guide = MODULE_GUIDE[selected];
  return (
    <section aria-live="polite" className="flex flex-col gap-3 rounded-sm border border-border bg-surface-muted p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-bold tracking-tight">{MODULE_LABELS[selected]}</h2>
          <p className="text-xs text-muted">{guide.aka}</p>
        </div>
        <Badge tone={LEVEL_TONES[guide.level]}>Upgrade {guide.level.toLowerCase()}</Badge>
      </div>
      <dl className="flex flex-col gap-2.5 text-sm">
        <div>
          <dt className="font-semibold">Fungsinya</dt>
          <dd className="text-muted">{guide.role}</dd>
        </div>
        <div>
          <dt className="font-semibold">Letaknya</dt>
          <dd className="text-muted">{guide.location}</dd>
        </div>
        <div>
          <dt className="font-semibold">Ganti atau upgrade</dt>
          <dd className="text-muted">{guide.upgrade}</dd>
        </div>
      </dl>
      <Link href={`/spare-parts?module=${selected}`} className={actionLinkStyles}>
        Lihat spare part {MODULE_LABELS[selected]}
      </Link>
    </section>
  );
}
