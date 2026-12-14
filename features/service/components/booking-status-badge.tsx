import { Badge, type BadgeTone } from "@/components/ui/badge";
import { BOOKING_STATUS_LABELS } from "@/lib/constants/service";
import type { BookingStatus } from "@/types/domain";

const TONES = {
  pending: "neutral",
  confirmed: "neutral",
  dibayar_escrow: "success",
  in_progress: "accent",
  menunggu_konfirmasi: "accent",
  completed: "success",
  cancelled: "danger",
} as const satisfies Record<BookingStatus, BadgeTone>;

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge tone={TONES[status]}>{BOOKING_STATUS_LABELS[status]}</Badge>;
}
