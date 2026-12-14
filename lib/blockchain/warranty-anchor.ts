import "server-only";

import { createHash } from "node:crypto";

import { createPolygonAmoyProvider, readPolygonAmoyConfig } from "@/lib/blockchain/polygon-anchor";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Writes a warranty's proof hash to a blockchain and records the receipt on the warranty row.
 *
 * Modes, from BLOCKCHAIN_ANCHOR_MODE:
 *  - "mock" (default): no network and no key. The transaction hash and block number are derived from the proof hash
 *    and the clock, and the row is marked network = 'mock' so nothing downstream can mistake it for a real chain
 *    write. It makes the whole flow (queue, confirmation, display) testable without a wallet.
 *  - "polygon-amoy": a real transaction on the Polygon Amoy testnet (see polygon-anchor.ts). Needs the server-only
 *    POLYGON_AMOY_RPC_URL and ANCHOR_WALLET_PRIVATE_KEY, and a wallet holding a little testnet POL.
 *  - "off": nothing is anchored; warranties stay 'queued'.
 */
export type AnchorReceipt = {
  txHash: string;
  blockNumber: number;
  blockTimestamp: Date;
  network: "mock" | "polygon-amoy" | "polygon";
};

export interface AnchorProvider {
  anchor(proofHash: string): Promise<AnchorReceipt>;
}

export type AnchorMode = "mock" | "off" | "polygon-amoy";

export function anchorMode(raw = process.env.BLOCKCHAIN_ANCHOR_MODE): AnchorMode {
  const mode = raw?.trim().toLowerCase();
  if (mode === "off" || mode === "polygon-amoy") return mode;
  if (mode && mode !== "mock") console.warn(`[warranty-anchor] unknown BLOCKCHAIN_ANCHOR_MODE "${mode}", using mock`);
  return "mock";
}

/** Throws (inside anchorWarranty's try) when a real provider is selected but its settings are missing or malformed. */
function providerFor(mode: AnchorMode): AnchorProvider {
  return mode === "polygon-amoy" ? createPolygonAmoyProvider(readPolygonAmoyConfig()) : mockProvider;
}

/** Polygon produces a block roughly every 2 seconds. */
const BLOCK_SECONDS = 2;

export const mockProvider: AnchorProvider = {
  async anchor(proofHash) {
    const now = new Date();
    return {
      txHash: "0x" + createHash("sha256").update(`beresin-mock-anchor:${proofHash}`).digest("hex"),
      blockNumber: Math.floor(now.getTime() / 1000 / BLOCK_SECONDS),
      blockTimestamp: now,
      network: "mock",
    };
  },
};

export type AnchorResult = "anchored" | "skipped" | "failed";

/**
 * Anchors one warranty. `warrantyId` must come from confirm_work_proof (which only returns the caller's own
 * warranty): the service-role client below ignores row level security. Never throws; a failure marks the warranty
 * 'failed' so it shows up instead of hanging in the queue.
 */
export async function anchorWarranty(warrantyId: string, provider?: AnchorProvider): Promise<AnchorResult> {
  const mode = anchorMode();
  if (mode === "off") return "skipped";
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("warranties")
      .select("proof_hash, blockchain_status")
      .eq("id", warrantyId)
      .maybeSingle();
    if (error || !data) throw new Error(error?.message ?? "warranty not found");
    if (data.blockchain_status === "confirmed") return "skipped";

    const receipt = await (provider ?? providerFor(mode)).anchor(data.proof_hash);
    const { error: markError } = await supabase.rpc("mark_warranty_anchored", {
      p_warranty: warrantyId,
      p_tx_hash: receipt.txHash,
      p_block_number: receipt.blockNumber,
      p_block_timestamp: receipt.blockTimestamp.toISOString(),
      p_network: receipt.network,
    });
    if (markError) throw new Error(markError.message);
    return "anchored";
  } catch (error) {
    console.error("[warranty-anchor] failed", warrantyId, error instanceof Error ? error.message : error);
    try {
      await createAdminClient().rpc("mark_warranty_anchor_failed", { p_warranty: warrantyId });
    } catch {
      // The warranty stays 'queued'; nothing more to do from here.
    }
    return "failed";
  }
}
