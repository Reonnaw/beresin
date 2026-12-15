import { Badge, type BadgeTone } from "@/components/ui/badge";
import { CLAIM_STATUS_LABELS } from "@/features/warranty/lib/public-warranty";
import type { WarrantyClaimStatus } from "@/types/domain";

const TONES = {
  submitted: "accent",
  reviewing: "accent",
  approved_rework: "neutral",
  rejected: "danger",
  resolved: "success",
} as const satisfies Record<WarrantyClaimStatus, BadgeTone>;

export function ClaimStatusBadge({ status }: { status: WarrantyClaimStatus }) {
  return <Badge tone={TONES[status]}>{CLAIM_STATUS_LABELS[status]}</Badge>;
}
