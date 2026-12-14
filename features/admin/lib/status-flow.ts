import type { BookingStatus, OrderStatus } from "@/types/domain";

/**
 * Statuses an admin may move each order to. Nobody marks an order paid by hand any more: the Midtrans
 * webhook does, together with the escrow ledger row. An order in escrow is cancelled through a refund
 * (/admin/escrow), which also settles the money, so it has no "cancelled" here. "paid" is only legacy.
 */
export const ORDER_FLOW: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["cancelled"],
  dibayar_escrow: ["shipped"],
  paid: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export const BOOKING_FLOW: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ["confirmed", "cancelled"],
  // A ticket with a quote cannot start work until it is paid (the database refuses); one without can.
  confirmed: ["in_progress", "cancelled"],
  dibayar_escrow: ["in_progress"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

/** Statuses that may move to `target`, so an update can refuse rows someone else already moved. Empty when unknown. */
export function statusesBefore<S extends string>(flow: Record<S, readonly S[]>, target: unknown): S[] {
  return (Object.keys(flow) as S[]).filter((from) => flow[from].some((to) => to === target));
}
