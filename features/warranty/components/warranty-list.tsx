import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { WarrantyStatusBadge } from "@/features/warranty/components/warranty-status-badge";
import { effectiveWarrantyStatus, warrantyEndsAt } from "@/lib/blockchain/warranty-dates";
import { cn } from "@/lib/cn";
import { focusRing } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import type { Warranty } from "@/types/domain";

function summary(warranty: Warranty): string {
  const info = warranty.device_info;
  return info && typeof info === "object" && !Array.isArray(info) && typeof info.summary === "string" ? info.summary : "Garansi Beresin";
}

/** Compact list of warranties, each opening its full card. Shared by the customer's and the technician's dashboards. */
export function WarrantyList({ warranties, empty }: { warranties: Warranty[]; empty: string }) {
  if (warranties.length === 0) return <EmptyState>{empty}</EmptyState>;
  const now = new Date();
  return (
    <ul className="flex flex-col divide-y divide-border">
      {warranties.map((warranty) => (
        <li key={warranty.id} className="relative flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
          <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
            <Link
              href={`/account/warranties/${warranty.id}`}
              className={cn("font-semibold tabular-nums after:absolute after:inset-0 hover:underline", focusRing)}
            >
              {warranty.warranty_code}
            </Link>
            <span className="text-sm text-muted">{summary(warranty)}</span>
            <span className="text-sm text-muted tabular-nums">Berlaku sampai {formatDateTime(warrantyEndsAt(warranty).toISOString())} WIB</span>
          </div>
          <WarrantyStatusBadge status={effectiveWarrantyStatus(warranty, now)} />
        </li>
      ))}
    </ul>
  );
}
