import { Badge, type BadgeTone } from "@/components/ui/badge";
import { ESCROW_STATUS_LABELS } from "@/lib/constants/escrow";
import type { EscrowStatus } from "@/types/domain";

const TONES = {
  held: "accent",
  released_partial: "neutral",
  released_full: "success",
  refunded: "danger",
} as const satisfies Record<EscrowStatus, BadgeTone>;

export function EscrowStatusBadge({ status }: { status: EscrowStatus }) {
  return <Badge tone={TONES[status]}>{ESCROW_STATUS_LABELS[status]}</Badge>;
}
