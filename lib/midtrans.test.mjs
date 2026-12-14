import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import {
  buildSnapBody,
  classifyNotification,
  computeSignature,
  keyModeProblem,
  parseGrossAmount,
  parseNotification,
  verifySignature,
} from "./midtrans.ts";

const KEY = "SB-Mid-server-test";
const base = { order_id: "BRS-1", status_code: "200", gross_amount: "150000.00" };
const signed = (overrides = {}, key = KEY) => {
  const n = { ...base, transaction_status: "settlement", ...overrides };
  return { ...n, signature_key: computeSignature(n.order_id, n.status_code, n.gross_amount, key) };
};

test("signature is SHA512(order_id + status_code + gross_amount + server key)", () => {
  const expected = createHash("sha512").update("BRS-1200150000.00" + KEY).digest("hex");
  assert.equal(computeSignature("BRS-1", "200", "150000.00", KEY), expected);
});

test("a correct signature verifies", () => {
  assert.equal(verifySignature(signed(), KEY), true);
});

test("a wrong key, a tampered field or a malformed signature is rejected", () => {
  assert.equal(verifySignature(signed({}, "SB-other"), KEY), false);
  assert.equal(verifySignature({ ...signed(), gross_amount: "1.00" }, KEY), false);
  assert.equal(verifySignature({ ...signed(), order_id: "BRS-2" }, KEY), false);
  assert.equal(verifySignature({ ...signed(), signature_key: "abc" }, KEY), false);
  assert.equal(verifySignature({ ...signed(), signature_key: "" }, KEY), false);
});

test("the amount is hashed as sent: 150000 and 150000.00 are different strings", () => {
  const n = signed({ gross_amount: "150000" });
  assert.equal(verifySignature(n, KEY), true);
  assert.equal(verifySignature({ ...n, gross_amount: "150000.00" }, KEY), false);
});

test("parseNotification needs the five mandatory string fields", () => {
  assert.ok(parseNotification(signed()));
  assert.equal(parseNotification(null), null);
  assert.equal(parseNotification("x"), null);
  const withoutSignature = { ...signed(), signature_key: undefined };
  assert.equal(parseNotification(withoutSignature), null);
  assert.equal(parseNotification({ ...signed(), gross_amount: 150000 }), null);
});

test("parseGrossAmount accepts whole rupiah only", () => {
  assert.equal(parseGrossAmount("200000.00"), 200000);
  assert.equal(parseGrossAmount("200000"), 200000);
  assert.equal(parseGrossAmount("200000.50"), null);
  assert.equal(parseGrossAmount("0.00"), null);
  assert.equal(parseGrossAmount("-5"), null);
  assert.equal(parseGrossAmount("1e5"), null);
  assert.equal(parseGrossAmount(""), null);
});

test("classifyNotification follows the Midtrans status table", () => {
  const cases = [
    [{ transaction_status: "settlement", status_code: "200" }, "paid"],
    [{ transaction_status: "settlement", status_code: "200", fraud_status: "accept" }, "paid"],
    [{ transaction_status: "settlement", status_code: "200", fraud_status: "challenge" }, "pending"],
    [{ transaction_status: "settlement", status_code: "200", fraud_status: "deny" }, "failed"],
    [{ transaction_status: "capture", status_code: "200", fraud_status: "accept" }, "paid"],
    [{ transaction_status: "capture", status_code: "200", fraud_status: "challenge" }, "pending"],
    [{ transaction_status: "capture", status_code: "200" }, "pending"],
    [{ transaction_status: "capture", status_code: "200", fraud_status: "deny" }, "failed"],
    [{ transaction_status: "pending", status_code: "201" }, "pending"],
    [{ transaction_status: "authorize", status_code: "200" }, "pending"],
    [{ transaction_status: "expire", status_code: "407" }, "failed"],
    [{ transaction_status: "cancel", status_code: "200" }, "failed"],
    [{ transaction_status: "deny", status_code: "202" }, "failed"],
    [{ transaction_status: "failure", status_code: "202" }, "failed"],
    [{ transaction_status: "refund", status_code: "200" }, "ignored"],
    [{ transaction_status: "partial_refund", status_code: "200" }, "ignored"],
    [{ transaction_status: "chargeback", status_code: "200" }, "ignored"],
    [{ transaction_status: "whatever", status_code: "200" }, "ignored"],
  ];
  for (const [input, outcome] of cases) assert.equal(classifyNotification(input), outcome, JSON.stringify(input));
});

test("keyModeProblem catches sandbox/production key mix-ups", () => {
  assert.equal(keyModeProblem("SB-Mid-server-x", false), null);
  assert.equal(keyModeProblem("Mid-server-x", true), null);
  assert.equal(keyModeProblem("newformatkey", false), null);
  assert.ok(keyModeProblem("SB-Mid-server-x", true));
});

test("buildSnapBody keeps items that add up and falls back to one line when they do not", () => {
  const input = {
    orderId: "BRS-1",
    grossAmount: 150000,
    items: [
      { id: "a", name: "Kipas", price: 50000, quantity: 2 },
      { id: "b", name: "Pasta", price: 50000, quantity: 1 },
    ],
    customer: { name: "Adel", email: "a@b.co", phone: "0812-3456-7890" },
    finishUrl: "https://x.test/done",
    expiryMinutes: 60,
  };
  const body = buildSnapBody(input);
  assert.equal(body.item_details.length, 2);
  assert.equal(body.transaction_details.gross_amount, 150000);
  assert.equal(body.customer_details.phone, "081234567890");
  assert.deepEqual(body.expiry, { unit: "minutes", duration: 60 });
  assert.equal(body.callbacks.finish, "https://x.test/done");
  assert.equal(body.enabled_payments, undefined);

  const off = buildSnapBody({ ...input, items: [{ id: "a", name: "Kipas", price: 1, quantity: 1 }] });
  assert.equal(off.item_details.length, 1);
  assert.equal(off.item_details[0].price, 150000);

  const sum = (b) => b.item_details.reduce((s, i) => s + i.price * i.quantity, 0);
  assert.equal(sum(body), body.transaction_details.gross_amount);
  assert.equal(sum(off), off.transaction_details.gross_amount);
});

test("buildSnapBody clips long names and drops an unusable phone", () => {
  const body = buildSnapBody({
    orderId: "BRS-1",
    grossAmount: 10,
    items: [{ id: "a", name: "x".repeat(200), price: 10, quantity: 1 }],
    customer: { phone: "12" },
    finishUrl: "https://x.test",
    expiryMinutes: 5,
    enabledPayments: ["gopay"],
  });
  assert.ok(body.item_details[0].name.length <= 50);
  assert.equal(body.customer_details.phone, undefined);
  assert.deepEqual(body.enabled_payments, ["gopay"]);
});
