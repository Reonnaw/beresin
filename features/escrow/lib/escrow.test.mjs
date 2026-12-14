import assert from "node:assert/strict";
import { test } from "node:test";

import { parseBalance, summarizeLedger } from "./balance.ts";
import { allowedEscrowActions } from "./escrow-rules.ts";
import { parsePayoutInput } from "./payout-input.ts";
import { sniffProofType } from "./proof-file.ts";

const row = (o) => ({
  status: "held",
  total_amount: 200000,
  platform_fee: 20000,
  technician_amount: 180000,
  part_amount: 0,
  technician_released: 0,
  refunded_amount: null,
  needs_refund: false,
  ...o,
});

test("parseBalance reads technician_balance() and rejects odd shapes", () => {
  assert.deepEqual(parseBalance({ held: 1, available: 2, paid_out: 3 }), { held: 1, available: 2, paidOut: 3 });
  assert.throws(() => parseBalance(null));
  assert.throws(() => parseBalance({ held: "1", available: 2, paid_out: 3 }));
  assert.throws(() => parseBalance({ held: 1.5, available: 2, paid_out: 3 }));
});

test("summarizeLedger separates held, refund-needed, released, earned and refunded", () => {
  const s = summarizeLedger([
    row({}),
    row({ status: "released_partial", technician_released: 90000 }),
    row({ status: "released_full", technician_released: 180000 }),
    row({ needs_refund: true }),
    row({ status: "refunded", refunded_amount: 200000 }),
  ]);
  assert.equal(s.held, 200000 + 110000);
  assert.equal(s.releasedToTechnicians, 90000 + 180000);
  assert.equal(s.shopEarned, 20000);
  assert.equal(s.needsRefundCount, 1);
  assert.equal(s.needsRefundTotal, 200000);
  assert.equal(s.refunded, 200000);
});

test("summarizeLedger of nothing is all zeros", () => {
  assert.deepEqual(summarizeLedger([]), { held: 0, needsRefundCount: 0, needsRefundTotal: 0, releasedToTechnicians: 0, shopEarned: 0, refunded: 0 });
});

test("allowedEscrowActions: orders release only after delivery", () => {
  const order = (o) => ({ ...row({ technician_amount: 0, platform_fee: 0, part_amount: 200000 }), order_id: "o1", ...o });
  assert.equal(allowedEscrowActions(order(), "dibayar_escrow").full, false);
  assert.equal(allowedEscrowActions(order(), "dibayar_escrow").refund, true);
  assert.equal(allowedEscrowActions(order(), "delivered").full, true);
  assert.equal(allowedEscrowActions(order(), "delivered").partial, false);
});

test("allowedEscrowActions: tickets release partly while working, fully when completed", () => {
  const t = (o) => ({ ...row({}), order_id: null, ...o });
  assert.deepEqual(
    (({ full, partial, refund }) => ({ full, partial, refund }))(allowedEscrowActions(t(), "dibayar_escrow")),
    { full: false, partial: false, refund: true },
  );
  assert.equal(allowedEscrowActions(t(), "in_progress").partial, true);
  assert.equal(allowedEscrowActions(t(), "in_progress").full, false);
  assert.equal(allowedEscrowActions(t(), "completed").full, true);
  assert.equal(allowedEscrowActions(t({ technician_released: 179999 }), "in_progress").partial, false);
});

test("allowedEscrowActions: a ticket waiting for the customer's confirmation can still be part-released or refunded", () => {
  const t = (o) => ({ ...row({}), order_id: null, ...o });
  const waiting = allowedEscrowActions(t(), "menunggu_konfirmasi");
  assert.deepEqual({ full: waiting.full, partial: waiting.partial, refund: waiting.refund }, { full: false, partial: true, refund: true });
  assert.match(waiting.hint, /otomatis/);
});

test("allowedEscrowActions: finished rows offer nothing, refund-needed rows only refund", () => {
  const none = { full: false, partial: false, refund: false };
  for (const status of ["released_full", "refunded"]) {
    const a = allowedEscrowActions({ ...row({ status }), order_id: null }, "completed");
    assert.deepEqual({ full: a.full, partial: a.partial, refund: a.refund }, none);
  }
  const a = allowedEscrowActions({ ...row({ needs_refund: true }), order_id: "o1" }, "cancelled");
  assert.deepEqual({ full: a.full, partial: a.partial, refund: a.refund }, { ...none, refund: true });
});

test("sniffProofType reads the file's own bytes", () => {
  assert.equal(sniffProofType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.ext, "jpg");
  assert.equal(sniffProofType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext, "png");
  assert.equal(sniffProofType(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))?.ext, "pdf");
  const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.equal(sniffProofType(webp)?.ext, "webp");
  assert.equal(sniffProofType(new TextEncoder().encode("<script>alert(1)</script>")), null);
  assert.equal(sniffProofType(new Uint8Array()), null);
});

function form(fields) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}
const UUID = "3f8a2c1e-9b4d-4e6f-8a1b-2c3d4e5f6a7b";

test("parsePayoutInput validates technician, amount and note", () => {
  assert.deepEqual(parsePayoutInput(form({ technicianId: UUID, amount: "150000", note: " transfer BCA " })), {
    technicianId: UUID,
    amount: 150000,
    note: "transfer BCA",
  });
  assert.equal(parsePayoutInput(form({ technicianId: UUID, amount: "150000" })).note, null);
  for (const amount of ["0", "-1", "1.5", "1,000", "abc", "", "99999999999"]) {
    assert.ok("error" in parsePayoutInput(form({ technicianId: UUID, amount })), amount);
  }
  assert.ok("error" in parsePayoutInput(form({ technicianId: "nope", amount: "10" })));
  assert.ok("error" in parsePayoutInput(form({ technicianId: UUID, amount: "10", note: "x".repeat(501) })));
});
