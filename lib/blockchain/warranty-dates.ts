import type { WarrantyStatus } from "@/types/domain";

/** Service warranty: 30 days from the customer's confirmation. */
export const SERVICE_WARRANTY_DAYS = 30;
/** Part warranty when the part says nothing else (spare_parts.warranty_days default). */
export const DEFAULT_PART_WARRANTY_DAYS = 90;

const DAY_MS = 86_400_000;

export function addDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * DAY_MS);
}

export type WarrantyExpiry = { service: Date | null; part: Date };

/**
 * When each warranty ends. A ticket has both; an order only has the part warranty, because no service was done.
 * `partDays` is the part's own warranty_days (the longest one when an order holds several parts).
 */
export function warrantyExpiry(
  confirmedAt: Date,
  options: { kind: "booking" | "order"; partDays?: number },
): WarrantyExpiry {
  return {
    service: options.kind === "booking" ? addDays(confirmedAt, SERVICE_WARRANTY_DAYS) : null,
    part: addDays(confirmedAt, options.partDays ?? DEFAULT_PART_WARRANTY_DAYS),
  };
}

type WarrantyDates = {
  status: WarrantyStatus;
  service_warranty_expires_at: string | null;
  part_warranty_expires_at: string;
};

/** The later of the two expiry dates: the warranty as a whole lasts until then. */
export function warrantyEndsAt(warranty: Pick<WarrantyDates, "service_warranty_expires_at" | "part_warranty_expires_at">): Date {
  const part = new Date(warranty.part_warranty_expires_at).getTime();
  const service = warranty.service_warranty_expires_at ? new Date(warranty.service_warranty_expires_at).getTime() : 0;
  return new Date(Math.max(part, service));
}

/** Stored status, except that an active warranty past both expiry dates reads as expired (same rule as get_public_warranty). */
export function effectiveWarrantyStatus(warranty: WarrantyDates, now: Date): WarrantyStatus {
  if (warranty.status === "active" && warrantyEndsAt(warranty).getTime() < now.getTime()) return "expired";
  return warranty.status;
}

/** Whole days left until `expiry`, never negative. A warranty that ends later today still has 1 day left. */
export function daysLeft(expiry: Date, now: Date): number {
  return Math.max(0, Math.ceil((expiry.getTime() - now.getTime()) / DAY_MS));
}
