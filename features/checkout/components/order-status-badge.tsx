import { Badge, type BadgeTone } from "@/components/ui/badge";
import { ORDER_STATUS_LABELS } from "@/lib/constants/orders";
import type { OrderStatus } from "@/types/domain";

const TONES = {
  pending: "accent",
  dibayar_escrow: "success",
  paid: "success",
  shipped: "neutral",
  menunggu_konfirmasi: "accent",
  delivered: "success",
  cancelled: "danger",
} as const satisfies Record<OrderStatus, BadgeTone>;

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}
