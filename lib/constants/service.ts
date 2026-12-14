import type { BookingStatus, ServiceType } from "@/types/domain";

export const SERVICE_TYPES = ["drop_off", "home_service"] as const satisfies readonly ServiceType[];

export const SERVICE_TYPE_LABELS = {
  drop_off: "Antar ke workshop",
  home_service: "Teknisi datang ke rumah",
} as const satisfies Record<ServiceType, string>;

export const BOOKING_STATUS_LABELS = {
  pending: "Menunggu konfirmasi",
  confirmed: "Dikonfirmasi",
  dibayar_escrow: "Dibayar (escrow)",
  in_progress: "Sedang dikerjakan",
  menunggu_konfirmasi: "Menunggu konfirmasi pelanggan",
  completed: "Selesai",
  cancelled: "Dibatalkan",
} as const satisfies Record<BookingStatus, string>;

/** Happy path a booking moves through; cancelled can happen at any step. */
export const BOOKING_STATUS_FLOW = [
  "pending",
  "confirmed",
  "dibayar_escrow",
  "in_progress",
  "menunggu_konfirmasi",
  "completed",
] as const satisfies readonly BookingStatus[];
