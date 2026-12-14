import { createHash } from "node:crypto";

export type ProofHashInput = {
  kind: "booking" | "order";
  targetId: string;
  customerId: string;
  /** The ticket's technician. Null for an order. */
  technicianId: string | null;
  /** warranties.device_info.summary, exactly as stored. */
  deviceSummary: string;
  /** work_proofs.action_notes, exactly as stored (already trimmed by the database). */
  actionNotes: string;
  /** work_proofs.media_urls (storage paths). Order does not matter, they are sorted here. */
  mediaPaths: readonly string[];
  /** work_proofs.customer_confirmed_at / warranties.issued_at. Whole seconds. */
  confirmedAt: Date | string;
};

/** "label=<UTF-8 byte length>:<value>". The length prefix keeps one field's text from ever passing for the next. */
function field(label: string, value: string): string {
  return `${label}=${Buffer.byteLength(value, "utf8")}:${value}`;
}

/** The text that is hashed. Keep it identical to public.warranty_proof_hash in the 20261214000000 migration. */
export function canonicalProofText(input: ProofHashInput): string {
  const confirmed = new Date(input.confirmedAt).toISOString().slice(0, 19) + "Z";
  // Storage paths are plain ASCII, so the default sort (UTF-16 order) equals the database's COLLATE "C".
  const media = [...input.mediaPaths].sort().join(",");
  return [
    "beresin-warranty-v1",
    field("kind", input.kind),
    field("target", input.targetId),
    field("customer", input.customerId),
    field("technician", input.technicianId ?? "-"),
    field("device", input.deviceSummary),
    field("notes", input.actionNotes),
    field("media", media),
    field("confirmed_at", confirmed),
  ].join("\n");
}

/**
 * SHA-256 (hex) fingerprint of the evidence behind a warranty. The database computes it when the customer confirms
 * (so a browser cannot choose its own hash); this function recomputes it, which is how anyone can check that the
 * stored data still matches the hash that was written to the blockchain.
 */
export function computeProofHash(input: ProofHashInput): string {
  return createHash("sha256").update(canonicalProofText(input), "utf8").digest("hex");
}
