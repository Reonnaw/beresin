import type { BookingStatus, OrderStatus } from "@/types/domain";

/**
 * Statuses an admin may move each order to. Nobody marks an order paid by hand any more: the Midtrans
 * webhook does, together with the escrow ledger row. An order in escrow is cancelled through a refund
 * (/admin/escrow), which also settles the money, so it has no "cancelled" here. "paid" is only legacy.
 *
 * "Diterima" is not a button either: a shipped order goes to menunggu_konfirmasi when delivery proof is uploaded, and to
 * delivered only when the customer confirms it (confirm_work_proof). The database refuses any other way.
 */
export const ORDER_FLOW: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["cancelled"],
  dibayar_escrow: ["shipped"],
  paid: ["shipped", "cancelled"],
  shipped: [],
  menunggu_konfirmasi: [],
  delivered: [],
  cancelled: [],
};

export const BOOKING_FLOW: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ["confirmed", "cancelled"],
  // A ticket with a quote cannot start work until it is paid (the database refuses); one without can.
  confirmed: ["in_progress", "cancelled"],
  dibayar_escrow: ["in_progress"],
  // Completion needs proof and the customer's confirmation, never a button (see the order flow above).
  in_progress: ["cancelled"],
  menunggu_konfirmasi: ["cancelled"],
  completed: [],
  cancelled: [],
};

/** Statuses that may move to `target`, so an update can refuse rows someone else already moved. Empty when unknown. */
export function statusesBefore<S extends string>(flow: Record<S, readonly S[]>, target: unknown): S[] {
  return (Object.keys(flow) as S[]).filter((from) => flow[from].some((to) => to === target));
}
