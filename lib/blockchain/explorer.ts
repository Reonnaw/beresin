/** A public block explorer link for a recorded transaction, or null when nothing was written to a real chain. */
export function explorerTxUrl(network: string, txHash: string | null): string | null {
  if (!txHash || !/^0x[0-9a-fA-F]{64}$/.test(txHash)) return null;
  if (network === "polygon-amoy") return `https://amoy.polygonscan.com/tx/${txHash}`;
  if (network === "polygon") return `https://polygonscan.com/tx/${txHash}`;
  return null;
}
