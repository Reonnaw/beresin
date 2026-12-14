import { Badge, type BadgeTone } from "@/components/ui/badge";
import { BLOCKCHAIN_STATUS_LABELS } from "@/lib/constants/warranty";
import type { BlockchainStatus } from "@/types/domain";

const TONES = {
  pending: "neutral",
  queued: "neutral",
  confirmed: "success",
  failed: "danger",
} as const satisfies Record<BlockchainStatus, BadgeTone>;

/** A 'mock' network means nothing was written to a real chain (development), and the label says so. */
export function BlockchainBadge({ status, network }: { status: BlockchainStatus; network: string }) {
  const simulated = status === "confirmed" && network === "mock";
  return <Badge tone={simulated ? "neutral" : TONES[status]}>{simulated ? "Tercatat (simulasi)" : BLOCKCHAIN_STATUS_LABELS[status]}</Badge>;
}
