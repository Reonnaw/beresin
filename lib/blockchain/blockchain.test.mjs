import assert from "node:assert/strict";
import { test } from "node:test";

import { createQr } from "../qr.ts";
import { canonicalProofText, computeProofHash } from "./proof-hash.ts";
import {
  addDays,
  daysLeft,
  DEFAULT_PART_WARRANTY_DAYS,
  effectiveWarrantyStatus,
  SERVICE_WARRANTY_DAYS,
  warrantyEndsAt,
  warrantyExpiry,
} from "./warranty-dates.ts";

const base = {
  kind: "booking",
  targetId: "11111111-1111-4111-8111-111111111111",
  customerId: "22222222-2222-4222-8222-222222222222",
  technicianId: null,
  deviceSummary: "Servis laptop: Kipas bising",
  actionNotes: "Kipas dibersihkan.\nUji 15 menit.",
  mediaPaths: ["bookings/x/b.jpg", "bookings/x/a.jpg"],
  confirmedAt: "2026-12-15T03:12:00Z",
};

test("proof hash: a fixed vector, the same one scenario_work_proof.sql asserts against Postgres", () => {
  assert.equal(computeProofHash(base), "6be69a5749c97874b9d185f11e489252ec10060a9e31705c9b84f1bdff861a4c");
});

test("proof hash is deterministic and ignores the order of the files", () => {
  const again = computeProofHash({ ...base, mediaPaths: ["bookings/x/a.jpg", "bookings/x/b.jpg"] });
  assert.equal(again, computeProofHash(base));
  assert.equal(computeProofHash(base), computeProofHash({ ...base, confirmedAt: new Date("2026-12-15T03:12:00.000Z") }));
});

test("proof hash changes when any part of the evidence changes", () => {
  const original = computeProofHash(base);
  const changes = [
    { actionNotes: "Kipas dibersihkan.\nUji 16 menit." },
    { deviceSummary: "Servis laptop: Baterai" },
    { mediaPaths: ["bookings/x/a.jpg"] },
    { technicianId: "33333333-3333-4333-8333-333333333333" },
    { customerId: "44444444-4444-4444-8444-444444444444" },
    { targetId: "55555555-5555-4555-8555-555555555555" },
    { kind: "order" },
    { confirmedAt: "2026-12-15T03:12:01Z" },
  ];
  for (const change of changes) assert.notEqual(computeProofHash({ ...base, ...change }), original, JSON.stringify(change));
});

test("canonical text counts UTF-8 bytes, so text cannot slide into the next field", () => {
  const text = canonicalProofText({ ...base, actionNotes: "Kipas ✓" });
  assert.match(text, /\nnotes=9:Kipas ✓\n/); // "✓" is 3 bytes
  // A note that imitates the following field does not collide with a note that really is followed by it.
  const forged = computeProofHash({ ...base, actionNotes: "a\nmedia=0:", mediaPaths: ["x"] });
  assert.notEqual(forged, computeProofHash({ ...base, actionNotes: "a", mediaPaths: [] }));
});

test("warranty expiry: 30 days of service and 90 days of parts after confirmation", () => {
  const confirmed = new Date("2026-12-15T03:12:00Z");
  const ticket = warrantyExpiry(confirmed, { kind: "booking" });
  assert.equal(SERVICE_WARRANTY_DAYS, 30);
  assert.equal(DEFAULT_PART_WARRANTY_DAYS, 90);
  assert.equal(ticket.service?.toISOString(), "2027-01-14T03:12:00.000Z");
  assert.equal(ticket.part.toISOString(), "2027-03-15T03:12:00.000Z");
});

test("warranty expiry: an order has no service warranty and follows the part's own days", () => {
  const confirmed = new Date("2026-12-15T03:12:00Z");
  const order = warrantyExpiry(confirmed, { kind: "order", partDays: 120 });
  assert.equal(order.service, null);
  assert.equal(order.part.toISOString(), addDays(confirmed, 120).toISOString());
  assert.equal(warrantyExpiry(confirmed, { kind: "order", partDays: 0 }).part.toISOString(), confirmed.toISOString());
});

test("effective status: expired only once both warranties have ended", () => {
  const w = (over) => ({
    status: "active",
    service_warranty_expires_at: "2027-01-14T03:12:00Z",
    part_warranty_expires_at: "2027-03-15T03:12:00Z",
    ...over,
  });
  assert.equal(effectiveWarrantyStatus(w({}), new Date("2027-02-01T00:00:00Z")), "active"); // service over, part still on
  assert.equal(effectiveWarrantyStatus(w({}), new Date("2027-03-16T00:00:00Z")), "expired");
  assert.equal(effectiveWarrantyStatus(w({ service_warranty_expires_at: null }), new Date("2027-03-14T00:00:00Z")), "active");
  assert.equal(effectiveWarrantyStatus(w({ status: "claimed" }), new Date("2030-01-01T00:00:00Z")), "claimed");
  assert.equal(effectiveWarrantyStatus(w({ status: "void" }), new Date("2026-12-16T00:00:00Z")), "void");
  assert.equal(warrantyEndsAt(w({})).toISOString(), "2027-03-15T03:12:00.000Z");
});

test("days left rounds up and never goes below zero", () => {
  const now = new Date("2026-12-15T00:00:00Z");
  assert.equal(daysLeft(new Date("2026-12-15T06:00:00Z"), now), 1);
  assert.equal(daysLeft(new Date("2027-01-14T00:00:00Z"), now), 30);
  assert.equal(daysLeft(new Date("2026-12-01T00:00:00Z"), now), 0);
});

test("QR code: a square symbol built from dark runs that stay inside it", () => {
  const qr = createQr("https://beresin.naithef.my.id/garansi/7f3a91c2-4b6d-4e0a-9c15-2d8e5a60b7f1");
  assert.ok(qr.size >= 21 && (qr.size - 17) % 4 === 0, `size ${qr.size} is a valid QR version`);
  const runs = [...qr.path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)];
  assert.ok(runs.length > qr.size);
  for (const [, x, y, length] of runs) {
    assert.ok(Number(x) + Number(length) <= qr.size && Number(y) < qr.size);
  }
  // The finder pattern: the top-left 7x7 corner starts with a dark run of 7 modules.
  assert.ok(qr.path.startsWith("M0 0h7v1h-7z"));
  assert.notEqual(createQr("a").path, createQr("b").path);
});
