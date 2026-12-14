import type { EscrowStatus } from "@/types/domain";

export const ESCROW_STATUSES = ["held", "released_partial", "released_full", "refunded"] as const satisfies readonly EscrowStatus[];

export const ESCROW_STATUS_LABELS = {
  held: "Ditahan",
  released_partial: "Dirilis sebagian",
  released_full: "Dirilis penuh",
  refunded: "Dikembalikan",
} as const satisfies Record<EscrowStatus, string>;

export const ESCROW_MOVEMENT_LABELS = {
  held: "Dana masuk escrow",
  release_partial: "Dirilis sebagian ke saldo",
  release_full: "Dirilis penuh ke saldo",
  refund: "Dikembalikan ke pelanggan",
} as const;
