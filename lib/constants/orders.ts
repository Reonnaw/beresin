import type { OrderStatus } from "@/types/domain";

export const ORDER_STATUSES = ["pending", "dibayar_escrow", "paid", "shipped", "delivered", "cancelled"] as const satisfies readonly OrderStatus[];

export const ORDER_STATUS_LABELS = {
  pending: "Menunggu pembayaran",
  dibayar_escrow: "Dibayar (escrow)",
  paid: "Sudah dibayar",
  shipped: "Dikirim",
  delivered: "Diterima",
  cancelled: "Dibatalkan",
} as const satisfies Record<OrderStatus, string>;
