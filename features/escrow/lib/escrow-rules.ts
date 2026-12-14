import type { LedgerAmounts } from "@/features/escrow/lib/balance";

export type EscrowActionsAllowed = {
  full: boolean;
  partial: boolean;
  refund: boolean;
  /** Why something is missing, for the admin. Empty when everything that can be offered is offered. */
  hint: string;
};

type EscrowRow = Pick<LedgerAmounts, "status" | "technician_amount" | "technician_released" | "needs_refund"> & {
  order_id: string | null;
};

/**
 * Which buttons an admin sees for one ledger row. This mirrors release_escrow / refund_escrow so the page does
 * not offer a button that would fail; the database still has the last word.
 *
 * `parentStatus` is the status of the order (for an order payment) or the ticket (for a service payment).
 */
export function allowedEscrowActions(row: EscrowRow, parentStatus: string | null): EscrowActionsAllowed {
  const none = { full: false, partial: false, refund: false };
  if (row.status === "released_full" || row.status === "refunded") return { ...none, hint: "" };

  // Money without a live order behind it can only go back.
  if (row.needs_refund) return { ...none, refund: true, hint: "" };

  const isOrder = row.order_id !== null;
  const remaining = row.technician_amount - row.technician_released;

  if (isOrder) {
    const refund = parentStatus === "dibayar_escrow" || parentStatus === "paid" || parentStatus === "cancelled";
    if (parentStatus === "delivered") return { ...none, full: true, hint: "" };
    return { ...none, refund, hint: "Dana dirilis saat pelanggan mengonfirmasi penerimaan." };
  }

  // A ticket waiting for the customer's confirmation (menunggu_konfirmasi) can still be refunded if the work is disputed.
  const refund =
    parentStatus === "dibayar_escrow" ||
    parentStatus === "in_progress" ||
    parentStatus === "menunggu_konfirmasi" ||
    parentStatus === "cancelled";
  const working = parentStatus === "in_progress" || parentStatus === "menunggu_konfirmasi" || parentStatus === "completed";
  return {
    full: parentStatus === "completed",
    // A partial release must leave something behind, so it needs more than 1 rupiah of the share still held.
    partial: working && remaining > 1,
    refund,
    // The customer's confirmation releases the rest by itself; this is only for what must happen sooner.
    hint:
      parentStatus === "menunggu_konfirmasi"
        ? "Sisa dana dirilis otomatis saat pelanggan mengonfirmasi bukti kerja."
        : working
          ? ""
          : "Rilis dibuka setelah teknisi mulai mengerjakan.",
  };
}
