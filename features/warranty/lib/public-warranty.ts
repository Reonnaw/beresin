import { explorerTxUrl } from "@/lib/blockchain/explorer";
import type { BlockchainStatus, WarrantyClaimStatus, WarrantyStatus } from "@/types/domain";

/**
 * What a stranger holding the QR code may see. get_public_warranty already limits the payload in the database; this
 * file is the second lock: it reads that payload defensively and masks the customer's name again, so a mistake in
 * either place cannot put a full name on a public page.
 */

/** "Budi Santoso" -> "B. S.". At most two words; already-masked text ("B. S.") comes back unchanged. */
export function maskName(name: string | null | undefined): string | null {
  const initials = (name ?? "")
    .trim()
    .split(/\s+/)
    .map((word) => Array.from(word)[0] ?? "")
    .filter((char) => /[\p{L}\p{N}]/u.test(char))
    .slice(0, 2)
    .map((char) => `${char.toLocaleUpperCase("id-ID")}.`);
  return initials.length > 0 ? initials.join(" ") : null;
}

const WARRANTY_STATUSES: readonly WarrantyStatus[] = ["active", "expired", "claimed", "void"];
const CLAIM_STATUSES: readonly WarrantyClaimStatus[] = ["submitted", "reviewing", "approved_rework", "rejected", "resolved"];
const BLOCKCHAIN_STATUSES: readonly BlockchainStatus[] = ["pending", "queued", "confirmed", "failed"];

export type PublicClaim = { status: WarrantyClaimStatus; createdAt: string; updatedAt: string };
export type PublicPart = { name: string; quantity: number; warrantyDays: number | null };

export type PublicWarranty = {
  id: string;
  code: string;
  kind: "booking" | "order";
  /** The status as of now: an active warranty past both expiry dates already reads "expired". */
  status: WarrantyStatus;
  deviceSummary: string | null;
  laptopModel: string | null;
  modules: string[];
  parts: PublicPart[];
  issuedAt: string;
  workSubmittedAt: string | null;
  serviceExpiresAt: string | null;
  partExpiresAt: string;
  /** Always initials. */
  customerInitials: string | null;
  technicianName: string | null;
  actionNotes: string | null;
  proofHash: string;
  blockchainStatus: BlockchainStatus;
  blockchainNetwork: string;
  txHash: string | null;
  blockNumber: number | null;
  blockTimestamp: string | null;
  claims: PublicClaim[];
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/** Reads the get_public_warranty payload. Anything that is not the expected shape gives null (the page shows a 404). */
export function parsePublicWarranty(payload: unknown): PublicWarranty | null {
  const data = record(payload);
  if (!data) return null;

  const id = text(data.id);
  const code = text(data.warranty_code);
  const status = oneOf(data.effective_status, WARRANTY_STATUSES);
  const kind = oneOf(data.kind, ["booking", "order"] as const);
  const issuedAt = text(data.issued_at);
  const partExpiresAt = text(data.part_warranty_expires_at);
  const proofHash = text(data.proof_hash);
  const blockchainStatus = oneOf(data.blockchain_status, BLOCKCHAIN_STATUSES);
  if (!id || !code || !status || !kind || !issuedAt || !partExpiresAt || !proofHash || !blockchainStatus) return null;
  if (!/^[0-9a-f]{64}$/.test(proofHash)) return null;

  const txHash = text(data.tx_hash);
  const blockNumber = typeof data.block_number === "number" && Number.isFinite(data.block_number) ? data.block_number : null;

  const claims = (Array.isArray(data.claims) ? data.claims : []).flatMap((item): PublicClaim[] => {
    const claim = record(item);
    const claimStatus = oneOf(claim?.status, CLAIM_STATUSES);
    const createdAt = text(claim?.created_at);
    const updatedAt = text(claim?.updated_at);
    return claimStatus && createdAt && updatedAt ? [{ status: claimStatus, createdAt, updatedAt }] : [];
  });

  const parts = (Array.isArray(data.parts) ? data.parts : []).flatMap((item): PublicPart[] => {
    const part = record(item);
    const name = text(part?.name);
    if (!name) return [];
    const quantity = typeof part?.quantity === "number" ? part.quantity : 1;
    const days = typeof part?.warranty_days === "number" ? part.warranty_days : null;
    return [{ name, quantity, warrantyDays: days }];
  });

  return {
    id,
    code,
    kind,
    status,
    deviceSummary: text(data.device_summary),
    laptopModel: text(data.laptop_model),
    modules: (Array.isArray(data.modules) ? data.modules : []).filter((m): m is string => typeof m === "string"),
    parts,
    issuedAt,
    workSubmittedAt: text(data.work_submitted_at),
    serviceExpiresAt: text(data.service_warranty_expires_at),
    partExpiresAt,
    // Whatever arrives here, only initials leave.
    customerInitials: maskName(text(data.customer_initials)),
    technicianName: text(data.technician_name),
    actionNotes: text(data.action_notes),
    proofHash,
    blockchainStatus,
    blockchainNetwork: text(data.blockchain_network) ?? "mock",
    txHash,
    blockNumber,
    blockTimestamp: text(data.block_timestamp),
    claims,
  };
}

/** The banner wording on the public page. */
export const PUBLIC_STATUS_LABELS = {
  active: "AKTIF",
  expired: "KEDALUWARSA",
  claimed: "DALAM KLAIM",
  void: "DIBATALKAN",
} as const satisfies Record<WarrantyStatus, string>;

export type ClaimAvailability =
  /** The registered owner may file a claim now. */
  | { kind: "claim" }
  /** A visitor who is not signed in: send them to the login page and back. */
  | { kind: "login" }
  /** Signed in, but not the owner: the button is hidden and a short note says why. */
  | { kind: "not-owner" }
  /** A claim is already being handled. */
  | { kind: "in-claim" }
  /** Nothing to claim any more. */
  | { kind: "closed"; reason: "expired" | "void" };

/**
 * What the claim area of the public page offers this visitor. `ownerId` is the warranty's customer when the viewer is
 * allowed to read the warranty row (its customer, its technician, an admin) and null for everybody else, so a stranger
 * can never learn who the owner is.
 */
export function claimAvailability(status: WarrantyStatus, viewerId: string | null, ownerId: string | null): ClaimAvailability {
  if (status === "claimed") return { kind: "in-claim" };
  if (status === "expired" || status === "void") return { kind: "closed", reason: status };
  if (!viewerId) return { kind: "login" };
  return ownerId !== null && ownerId === viewerId ? { kind: "claim" } : { kind: "not-owner" };
}

export const CLAIM_STATUS_LABELS = {
  submitted: "Klaim diajukan",
  reviewing: "Sedang ditinjau",
  approved_rework: "Disetujui, servis ulang",
  rejected: "Ditolak",
  resolved: "Selesai",
} as const satisfies Record<WarrantyClaimStatus, string>;

/** The Polygonscan link of this warranty's transaction, only once it is really on a chain. */
export function publicExplorerUrl(warranty: Pick<PublicWarranty, "blockchainStatus" | "blockchainNetwork" | "txHash">): string | null {
  return warranty.blockchainStatus === "confirmed" ? explorerTxUrl(warranty.blockchainNetwork, warranty.txHash) : null;
}

/** The login link that brings a visitor back to the warranty. `next` is the name this project's login page reads. */
export function loginUrlFor(warrantyId: string): string {
  return `/login?next=${encodeURIComponent(`/garansi/${warrantyId}`)}`;
}
