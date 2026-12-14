import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { polygonAmoy } from "viem/chains";

import type { AnchorProvider } from "@/lib/blockchain/warranty-anchor";

/**
 * Real Polygon Amoy (testnet) provider: sends a zero-value transaction from the app wallet to itself whose calldata is
 * the warranty's 32-byte proof hash. Anyone can then open the transaction on Polygonscan and compare its input data
 * with the hash shown on the warranty card.
 *
 * Server only. It handles a private key, so it is imported solely by warranty-anchor.ts and never from a component.
 * Nothing here ever puts the key or the RPC URL (which carries the provider's secret) into an error message or a log.
 */
export type PolygonAmoyConfig = {
  rpcUrl: string;
  privateKey: Hex;
};

type Env = Record<string, string | undefined>;

/** Reads and validates the two server-only settings. Throws an Error that names the setting, never its value. */
export function readPolygonAmoyConfig(env: Env = process.env): PolygonAmoyConfig {
  const rpcUrl = env.POLYGON_AMOY_RPC_URL?.trim();
  const rawKey = env.ANCHOR_WALLET_PRIVATE_KEY?.trim();
  const missing = [!rpcUrl && "POLYGON_AMOY_RPC_URL", !rawKey && "ANCHOR_WALLET_PRIVATE_KEY"].filter(Boolean);
  if (missing.length > 0 || !rpcUrl || !rawKey) throw new Error(`Missing server setting: ${missing.join(", ")}`);

  if (!/^https?:\/\//i.test(rpcUrl)) throw new Error("POLYGON_AMOY_RPC_URL must start with https://");

  // MetaMask exports the key without the 0x prefix.
  const privateKey = (rawKey.startsWith("0x") || rawKey.startsWith("0X") ? `0x${rawKey.slice(2)}` : `0x${rawKey}`) as string;
  if (!/^0x[0-9a-fA-F]{64}$/.test(privateKey)) {
    throw new Error("ANCHOR_WALLET_PRIVATE_KEY must be 64 hex characters (a MetaMask private key, not the recovery phrase)");
  }
  return { rpcUrl, privateKey: privateKey as Hex };
}

export type PolygonAmoyOptions = {
  /** How long to wait for the transaction to be mined. Amoy blocks take about 2 seconds. */
  receiptTimeoutMs?: number;
};

export function createPolygonAmoyProvider(config: PolygonAmoyConfig, options: PolygonAmoyOptions = {}): AnchorProvider {
  const account = privateKeyToAccount(config.privateKey);
  const transport = http(config.rpcUrl, { timeout: 15_000, retryCount: 2 });
  const publicClient = createPublicClient({ chain: polygonAmoy, transport });
  const walletClient = createWalletClient({ account, chain: polygonAmoy, transport });
  const receiptTimeout = options.receiptTimeoutMs ?? 30_000;

  return {
    async anchor(proofHash) {
      if (!/^[0-9a-f]{64}$/.test(proofHash)) throw new Error("proof hash must be 64 lowercase hex characters");

      // A mistyped RPC URL pointing at another network would otherwise burn real funds on it.
      const chainId = await publicClient.getChainId();
      if (chainId !== polygonAmoy.id) throw new Error(`RPC is on chain ${chainId}, expected Polygon Amoy (${polygonAmoy.id})`);

      const txHash = await walletClient.sendTransaction({ to: account.address, value: BigInt(0), data: `0x${proofHash}` });
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash, timeout: receiptTimeout });
      if (receipt.status !== "success") throw new Error(`transaction ${txHash} reverted`);

      const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
      return {
        txHash,
        blockNumber: Number(receipt.blockNumber),
        blockTimestamp: new Date(Number(block.timestamp) * 1000),
        network: "polygon-amoy",
      };
    },
  };
}
