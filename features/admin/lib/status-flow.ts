import type { BookingStatus, OrderStatus } from "@/types/domain";

/** Statuses an admin may move each order to. "paid" is set by hand until online payment exists. */
export const ORDER_FLOW: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["paid", "cancelled"],
  paid: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export const BOOKING_FLOW: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

/** Statuses that may move to `target`, so an update can refuse rows someone else already moved. Empty when unknown. */
export function statusesBefore<S extends string>(flow: Record<S, readonly S[]>, target: unknown): S[] {
  return (Object.keys(flow) as S[]).filter((from) => flow[from].some((to) => to === target));
}
