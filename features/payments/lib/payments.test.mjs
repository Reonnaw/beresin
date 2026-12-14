import assert from "node:assert/strict";
import { test } from "node:test";

import { computeSignature } from "../../../lib/midtrans.ts";
import { computeEscrowSplit } from "./escrow-split.ts";
import { handleNotification } from "./webhook.ts";

const KEY = "SB-Mid-server-test";

test("order payment: everything is part money, no fee, no technician share", () => {
  assert.deepEqual(computeEscrowSplit("order", 250000, false), { platformFee: 0, technicianAmount: 0, partAmount: 250000 });
});

test("booking payment: 10% fee rounded down, the technician gets the rest", () => {
  assert.deepEqual(computeEscrowSplit("booking", 200000, true), { platformFee: 20000, technicianAmount: 180000, partAmount: 0 });
  assert.deepEqual(computeEscrowSplit("booking", 99999, true), { platformFee: 9999, technicianAmount: 90000, partAmount: 0 });
});

test("a split always adds up to the total", () => {
  for (const total of [1, 9, 10, 11, 999, 12345, 1_000_001]) {
    const s = computeEscrowSplit("booking", total, true);
    assert.equal(s.platformFee + s.technicianAmount + s.partAmount, total);
  }
});

test("a split rejects bad input", () => {
  assert.throws(() => computeEscrowSplit("booking", 100, false));
  for (const bad of [0, -1, 1.5, Number.NaN]) assert.throws(() => computeEscrowSplit("order", bad, false));
});

// A fake that follows the apply_midtrans_notification contract. It proves the orchestration (order of
// checks, status codes, what is passed on). Real idempotency under concurrency lives in Postgres and is
// covered by supabase/tests/payment_escrow.

function payload(overrides = {}) {
  const n = { order_id: "BRS-1", status_code: "200", gross_amount: "200000.00", transaction_status: "settlement", payment_type: "qris", transaction_id: "t-1", ...overrides };
  return { ...n, signature_key: computeSignature(n.order_id, n.status_code, n.gross_amount, KEY) };
}

function setup({ kind = "booking", hasTechnician = true, expected = 200000, failWith } = {}) {
  const state = { ledger: [], applyCalls: 0, lookups: 0, errors: [] };
  const deps = {
    signatureSecret: KEY,
    lookupPayment: async (id) => {
      state.lookups += 1;
      return id === "BRS-1" ? { kind, hasTechnician } : null;
    },
    apply: async (args) => {
      state.applyCalls += 1;
      if (failWith) throw failWith;
      if (args.grossAmount !== expected) return "amount_mismatch";
      if (args.outcome !== "paid") return "pending";
      if (state.ledger.some((row) => row.id === args.midtransOrderId)) return "duplicate";
      state.ledger.push({ id: args.midtransOrderId, ...args.split });
      return "paid";
    },
    onError: (e) => state.errors.push(e),
  };
  return { state, deps };
}

test("webhook: an invalid signature is 401 and touches nothing", async () => {
  const { state, deps } = setup();
  const res = await handleNotification({ ...payload(), signature_key: "00" }, deps);
  assert.equal(res.status, 401);
  assert.equal(state.lookups, 0);
  assert.equal(state.applyCalls, 0);
});

test("webhook: a tampered amount fails the signature", async () => {
  const { state, deps } = setup();
  const res = await handleNotification({ ...payload(), gross_amount: "1.00" }, deps);
  assert.equal(res.status, 401);
  assert.equal(state.applyCalls, 0);
});

test("webhook: a malformed body is 400", async () => {
  const { deps } = setup();
  assert.equal((await handleNotification(null, deps)).status, 400);
  assert.equal((await handleNotification({ order_id: "x" }, deps)).status, 400);
  assert.equal((await handleNotification(payload({ gross_amount: "10.50" }), deps)).status, 400);
});

test("webhook: an unknown order is acknowledged with 200 and not applied", async () => {
  const { state, deps } = setup();
  const res = await handleNotification(payload({ order_id: "OTHER-9" }), deps);
  assert.equal(res.status, 200);
  assert.equal(res.body.result, "unknown_order");
  assert.equal(state.applyCalls, 0);
});

test("webhook: settlement books the split once, replays are duplicates", async () => {
  const { state, deps } = setup();
  const first = await handleNotification(payload(), deps);
  assert.deepEqual([first.status, first.body.result], [200, "paid"]);
  for (let i = 0; i < 5; i += 1) {
    const again = await handleNotification(payload(), deps);
    assert.deepEqual([again.status, again.body.result], [200, "duplicate"]);
  }
  assert.equal(state.ledger.length, 1);
  assert.deepEqual(
    { fee: state.ledger[0].platformFee, tech: state.ledger[0].technicianAmount, part: state.ledger[0].partAmount },
    { fee: 20000, tech: 180000, part: 0 },
  );
});

test("webhook: an order payment is split as all part money", async () => {
  const { state, deps } = setup({ kind: "order", hasTechnician: false });
  await handleNotification(payload(), deps);
  assert.equal(state.ledger[0].partAmount, 200000);
  assert.equal(state.ledger[0].technicianAmount, 0);
});

test("webhook: a pending notice does not create ledger rows", async () => {
  const { state, deps } = setup();
  const res = await handleNotification(payload({ transaction_status: "pending", status_code: "201" }), deps);
  assert.equal(res.status, 200);
  assert.equal(state.ledger.length, 0);
});

test("webhook: a signed notice for the wrong amount is 400", async () => {
  const { deps } = setup({ expected: 300000 });
  const res = await handleNotification(payload(), deps);
  assert.equal(res.status, 400);
  assert.equal(res.body.error, "amount_mismatch");
});

test("webhook: a database failure is 500 so Midtrans retries, and is reported", async () => {
  const boom = new Error("db down");
  const { state, deps } = setup({ failWith: boom });
  const res = await handleNotification(payload(), deps);
  assert.equal(res.status, 500);
  assert.deepEqual(state.errors, [boom]);
});

test("webhook: a booking without a technician cannot be split, so it is retried not booked", async () => {
  const { state, deps } = setup({ hasTechnician: false });
  const res = await handleNotification(payload(), deps);
  assert.equal(res.status, 500);
  assert.equal(state.ledger.length, 0);
});
