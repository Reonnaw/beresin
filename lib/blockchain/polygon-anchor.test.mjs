import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import { keccak256, parseTransaction, recoverTransactionAddress } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

import { explorerTxUrl } from "./explorer.ts";
import { createPolygonAmoyProvider, readPolygonAmoyConfig } from "./polygon-anchor.ts";

const PROOF = "6be69a5749c97874b9d185f11e489252ec10060a9e31705c9b84f1bdff861a4c";
const hex = (n) => "0x" + n.toString(16);

/** A tiny JSON-RPC node that records the raw transaction it is sent and mines it in block 100. */
async function fakeNode({ chainId = 80002, revert = false } = {}) {
  const sent = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const { id, method, params } = JSON.parse(body);
      const block = {
        number: "0x64", hash: "0x" + "ab".repeat(32), parentHash: "0x" + "cd".repeat(32), timestamp: hex(1_800_000_000),
        baseFeePerGas: hex(1_000_000_000), gasLimit: hex(30_000_000), gasUsed: "0x0", miner: "0x" + "00".repeat(20),
        transactions: [], nonce: "0x0000000000000000", difficulty: "0x0", totalDifficulty: "0x0", extraData: "0x", size: "0x1",
        logsBloom: "0x" + "00".repeat(256), sha3Uncles: "0x" + "00".repeat(32), stateRoot: "0x" + "00".repeat(32),
        receiptsRoot: "0x" + "00".repeat(32), transactionsRoot: "0x" + "00".repeat(32), mixHash: "0x" + "00".repeat(32), uncles: [],
      };
      let result;
      switch (method) {
        case "eth_chainId": result = hex(chainId); break;
        case "eth_getTransactionCount": result = "0x5"; break;
        case "eth_estimateGas": result = "0x5408"; break;
        case "eth_gasPrice": result = hex(30_000_000_000); break;
        case "eth_maxPriorityFeePerGas": result = hex(25_000_000_000); break;
        case "eth_getBlockByNumber": result = block; break;
        case "eth_feeHistory": result = { oldestBlock: "0x63", baseFeePerGas: [hex(1_000_000_000), hex(1_000_000_000)], gasUsedRatio: [0.1], reward: [[hex(25_000_000_000)]] }; break;
        case "eth_sendRawTransaction": sent.push(params[0]); result = keccak256(params[0]); break;
        case "eth_getTransactionReceipt":
          result = {
            transactionHash: keccak256(sent[0]), blockHash: block.hash, blockNumber: "0x64", transactionIndex: "0x0",
            from: "0x" + "11".repeat(20), to: "0x" + "11".repeat(20), cumulativeGasUsed: "0x5408", gasUsed: "0x5408",
            effectiveGasPrice: hex(26_000_000_000), logs: [], logsBloom: "0x" + "00".repeat(256), status: revert ? "0x0" : "0x1",
            type: "0x2", contractAddress: null,
          };
          break;
        default:
          res.end(JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32601, message: `unexpected ${method}` } }));
          return;
      }
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ jsonrpc: "2.0", id, result }));
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${server.address().port}`, sent, close: () => server.close() };
}

test("anchor signs a zero-value self-transaction whose data is the proof hash", async () => {
  const node = await fakeNode();
  try {
    const privateKey = generatePrivateKey();
    const wallet = privateKeyToAccount(privateKey);
    const receipt = await createPolygonAmoyProvider({ rpcUrl: node.url, privateKey }).anchor(PROOF);

    assert.equal(receipt.network, "polygon-amoy");
    assert.equal(receipt.blockNumber, 100);
    assert.equal(receipt.blockTimestamp.toISOString(), new Date(1_800_000_000 * 1000).toISOString());
    assert.equal(node.sent.length, 1);
    assert.equal(receipt.txHash, keccak256(node.sent[0]));

    const tx = parseTransaction(node.sent[0]);
    assert.equal(tx.chainId, 80002);
    assert.equal(tx.to?.toLowerCase(), wallet.address.toLowerCase());
    assert.equal(tx.value ?? BigInt(0), BigInt(0));
    assert.equal(tx.data, "0x" + PROOF);
    assert.equal((await recoverTransactionAddress({ serializedTransaction: node.sent[0] })).toLowerCase(), wallet.address.toLowerCase());
  } finally {
    node.close();
  }
});

test("anchor refuses an RPC that is on another chain, and sends nothing", async () => {
  const node = await fakeNode({ chainId: 1 });
  try {
    const provider = createPolygonAmoyProvider({ rpcUrl: node.url, privateKey: generatePrivateKey() });
    await assert.rejects(() => provider.anchor(PROOF), /expected Polygon Amoy/);
    assert.equal(node.sent.length, 0);
  } finally {
    node.close();
  }
});

test("anchor fails on a reverted transaction and on a malformed hash", async () => {
  const node = await fakeNode({ revert: true });
  try {
    const provider = createPolygonAmoyProvider({ rpcUrl: node.url, privateKey: generatePrivateKey() });
    await assert.rejects(() => provider.anchor(PROOF), /reverted/);
    await assert.rejects(() => provider.anchor("not-a-hash"), /64 lowercase hex/);
  } finally {
    node.close();
  }
});

test("config: names the missing setting, accepts a key with or without 0x, never echoes secrets", () => {
  assert.throws(() => readPolygonAmoyConfig({}), /POLYGON_AMOY_RPC_URL, ANCHOR_WALLET_PRIVATE_KEY/);
  assert.throws(() => readPolygonAmoyConfig({ POLYGON_AMOY_RPC_URL: "https://x.example/v2/abc" }), /ANCHOR_WALLET_PRIVATE_KEY/);

  const key = generatePrivateKey();
  const ok = readPolygonAmoyConfig({ POLYGON_AMOY_RPC_URL: " https://x.example/v2/abc ", ANCHOR_WALLET_PRIVATE_KEY: key.slice(2) });
  assert.equal(ok.privateKey, key);
  assert.equal(ok.rpcUrl, "https://x.example/v2/abc");
  assert.equal(readPolygonAmoyConfig({ POLYGON_AMOY_RPC_URL: "https://x.example", ANCHOR_WALLET_PRIVATE_KEY: key }).privateKey, key);

  // A recovery phrase or a truncated key is rejected without printing it.
  const phrase = "test test test test test test test test test test test junk";
  assert.throws(
    () => readPolygonAmoyConfig({ POLYGON_AMOY_RPC_URL: "https://x.example/v2/SECRET", ANCHOR_WALLET_PRIVATE_KEY: phrase }),
    (e) => /64 hex/.test(e.message) && !e.message.includes("junk"),
  );
  assert.throws(
    () => readPolygonAmoyConfig({ POLYGON_AMOY_RPC_URL: "ftp://SECRET", ANCHOR_WALLET_PRIVATE_KEY: key }),
    (e) => /https/.test(e.message) && !e.message.includes("SECRET"),
  );
});

test("explorer link only for real networks and valid transaction hashes", () => {
  const tx = "0x" + "ab".repeat(32);
  assert.equal(explorerTxUrl("polygon-amoy", tx), `https://amoy.polygonscan.com/tx/${tx}`);
  assert.equal(explorerTxUrl("polygon", tx), `https://polygonscan.com/tx/${tx}`);
  assert.equal(explorerTxUrl("mock", tx), null);
  assert.equal(explorerTxUrl("polygon-amoy", null), null);
  assert.equal(explorerTxUrl("polygon-amoy", "0x123"), null);
});
