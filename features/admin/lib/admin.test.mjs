import assert from "node:assert/strict";
import { test } from "node:test";

import { parsePartInput } from "./part-input.ts";
import { dailyRevenue, revenueSince } from "./revenue.ts";
import { BOOKING_FLOW, ORDER_FLOW, statusesBefore } from "./status-flow.ts";

test("revenue is grouped by Jakarta day, with empty days kept", () => {
  const now = new Date("2026-12-11T03:00:00Z");
  const days = dailyRevenue(
    [
      { paid_at: "2026-12-10T17:30:00Z", total_amount: 100 }, // 00:30 on the 11th in Jakarta
      { paid_at: "2026-12-10T16:30:00Z", total_amount: 50 }, // 23:30 on the 10th
      { paid_at: "2026-12-11T01:00:00Z", total_amount: 5 },
      { paid_at: "2026-11-01T01:00:00Z", total_amount: 999 },
      { paid_at: null, total_amount: 999 },
    ],
    now,
    3,
  );
  assert.deepEqual(days, [
    { day: "2026-12-09", total: 0 },
    { day: "2026-12-10", total: 50 },
    { day: "2026-12-11", total: 105 },
  ]);
  assert.equal(revenueSince(now, 3).toISOString(), "2026-12-08T17:00:00.000Z");
});

test("orders and bookings only move along their flow", () => {
  assert.deepEqual(statusesBefore(ORDER_FLOW, "shipped"), ["dibayar_escrow", "paid"]);
  // Finishing needs proof and the customer's confirmation: no admin button leads to completed, delivered, or the waiting state.
  assert.deepEqual(statusesBefore(BOOKING_FLOW, "completed"), []);
  assert.deepEqual(statusesBefore(ORDER_FLOW, "delivered"), []);
  assert.deepEqual(statusesBefore(BOOKING_FLOW, "menunggu_konfirmasi"), []);
  assert.deepEqual(statusesBefore(ORDER_FLOW, "menunggu_konfirmasi"), []);
  assert.deepEqual(statusesBefore(ORDER_FLOW, "cancelled"), ["pending", "paid"]);
  assert.deepEqual(statusesBefore(ORDER_FLOW, "pending"), []);
  // Payment states are only ever set by the payment system, never by an admin button.
  assert.deepEqual(statusesBefore(ORDER_FLOW, "paid"), []);
  assert.deepEqual(statusesBefore(ORDER_FLOW, "dibayar_escrow"), []);
  assert.deepEqual(statusesBefore(BOOKING_FLOW, "dibayar_escrow"), []);
  assert.deepEqual(statusesBefore(ORDER_FLOW, "cancelled").includes("dibayar_escrow"), false);
  assert.deepEqual(statusesBefore(ORDER_FLOW, "hacked"), []);
});

test("part edits only accept whole, non-negative numbers", () => {
  const form = (fields) => {
    const data = new FormData();
    for (const [key, value] of Object.entries({ price: "1000", stock: "5", stockBefore: "4", ...fields })) data.set(key, value);
    return parsePartInput(data);
  };
  assert.deepEqual(form({ is_active: "on" }), { price: 1000, stock: 5, stockBefore: 4, is_active: true });
  assert.equal(form({ stock: "0" }).is_active, false);
  for (const bad of [{ price: "0" }, { price: "-1" }, { price: "1e9" }, { price: "99999999999" }, { stock: "1.5" }, { stock: "" }]) {
    assert.ok("error" in form(bad), JSON.stringify(bad));
  }
});
