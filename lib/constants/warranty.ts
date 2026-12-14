import type { BlockchainStatus, WarrantyStatus } from "@/types/domain";

export const WARRANTY_STATUS_LABELS = {
  active: "Aktif",
  expired: "Kedaluwarsa",
  claimed: "Diklaim",
  void: "Dibatalkan",
} as const satisfies Record<WarrantyStatus, string>;

export const BLOCKCHAIN_STATUS_LABELS = {
  pending: "Menunggu pencatatan",
  queued: "Dalam antrean pencatatan",
  confirmed: "Tercatat di blockchain",
  failed: "Pencatatan gagal",
} as const satisfies Record<BlockchainStatus, string>;
