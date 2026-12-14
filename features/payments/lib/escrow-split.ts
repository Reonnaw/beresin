export type PaymentKind = "order" | "booking";

/** Share of a service payment that stays with the platform. */
export const PLATFORM_FEE_PERCENT = 10;

export type EscrowSplit = { platformFee: number; technicianAmount: number; partAmount: number };

/**
 * How a payment is divided in the escrow ledger. All amounts are whole rupiah and always add up to `total`.
 *  - order: spare parts. The whole amount is the part price; there is no technician and no fee.
 *  - booking: a service ticket. The platform keeps PLATFORM_FEE_PERCENT (rounded down), the technician gets
 *    the rest. A ticket quote is labour and parts together, so part_amount stays 0 for now.
 */
export function computeEscrowSplit(kind: PaymentKind, total: number, hasTechnician: boolean): EscrowSplit {
  if (!Number.isSafeInteger(total) || total <= 0) throw new Error("Jumlah pembayaran harus bilangan bulat positif.");

  if (kind === "order") return { platformFee: 0, technicianAmount: 0, partAmount: total };

  if (!hasTechnician) throw new Error("Pembayaran servis butuh teknisi.");
  const platformFee = Math.floor((total * PLATFORM_FEE_PERCENT) / 100);
  return { platformFee, technicianAmount: total - platformFee, partAmount: 0 };
}
