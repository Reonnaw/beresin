import { Badge, type BadgeTone } from "@/components/ui/badge";
import { WARRANTY_STATUS_LABELS } from "@/lib/constants/warranty";
import type { WarrantyStatus } from "@/types/domain";

const TONES = {
  active: "success",
  expired: "neutral",
  claimed: "accent",
  void: "danger",
} as const satisfies Record<WarrantyStatus, BadgeTone>;

export function WarrantyStatusBadge({ status }: { status: WarrantyStatus }) {
  return <Badge tone={TONES[status]}>{WARRANTY_STATUS_LABELS[status]}</Badge>;
}
