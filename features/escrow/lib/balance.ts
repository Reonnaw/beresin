export type TechnicianBalance = { held: number; available: number; paidOut: number };

function wholeNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new Error(`Saldo tidak valid: ${field}`);
  }
  return value;
}

/** technician_balance() answers with JSON; check it instead of trusting the shape. */
export function parseBalance(value: unknown): TechnicianBalance {
  if (typeof value !== "object" || value === null) throw new Error("Saldo tidak valid.");
  const record = value as Record<string, unknown>;
  return {
    held: wholeNumber(record.held, "held"),
    available: wholeNumber(record.available, "available"),
    paidOut: wholeNumber(record.paid_out, "paid_out"),
  };
}

export type LedgerAmounts = {
  status: "held" | "released_partial" | "released_full" | "refunded";
  total_amount: number;
  platform_fee: number;
  technician_amount: number;
  part_amount: number;
  technician_released: number;
  refunded_amount: number | null;
  needs_refund: boolean;
};

export type LedgerSummary = {
  /** Still in escrow and owed to someone: technician share not yet released, plus the shop's part and fee. */
  held: number;
  /** Money that arrived for a cancelled or duplicate payment and has to go back to the customer. */
  needsRefundCount: number;
  needsRefundTotal: number;
  /** Released to technicians so far (their balance, whether or not it has been paid out). */
  releasedToTechnicians: number;
  /** Fee and part money the shop has earned: recognised when a ledger row is fully released. */
  shopEarned: number;
  refunded: number;
};

/** Totals for the top of the admin escrow page. */
export function summarizeLedger(rows: readonly LedgerAmounts[]): LedgerSummary {
  const summary: LedgerSummary = {
    held: 0,
    needsRefundCount: 0,
    needsRefundTotal: 0,
    releasedToTechnicians: 0,
    shopEarned: 0,
    refunded: 0,
  };
  for (const row of rows) {
    summary.releasedToTechnicians += row.technician_released;
    if (row.status === "refunded") {
      summary.refunded += row.refunded_amount ?? 0;
    } else if (row.needs_refund) {
      summary.needsRefundCount += 1;
      summary.needsRefundTotal += row.total_amount;
    } else if (row.status === "released_full") {
      summary.shopEarned += row.platform_fee + row.part_amount;
    } else {
      summary.held += row.total_amount - row.technician_released;
    }
  }
  return summary;
}
