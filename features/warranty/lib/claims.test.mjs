import assert from "node:assert/strict";
import { test } from "node:test";

import { effectiveWarrantyStatus } from "../../../lib/blockchain/warranty-dates.ts";
import {
  isReviewAction,
  MAX_CLAIM_FILES,
  parseClaimPaths,
  validateComplaint,
  validateReviewNotes,
} from "./claim-input.ts";
import {
  claimAvailability,
  loginUrlFor,
  maskName,
  parsePublicWarranty,
  publicExplorerUrl,
  PUBLIC_STATUS_LABELS,
} from "./public-warranty.ts";

const W = "11111111-1111-4111-8111-111111111111";
const HASH = "6be69a5749c97874b9d185f11e489252ec10060a9e31705c9b84f1bdff861a4c";
const TX = "0x" + "ab".repeat(32);

const payload = (extra = {}) => ({
  id: W,
  warranty_code: "BRS-2026-A1B2",
  kind: "booking",
  status: "active",
  effective_status: "active",
  device_summary: "Servis ASUS ROG: Kipas bising",
  laptop_model: "ASUS ROG",
  modules: ["cooling"],
  parts: [],
  issued_at: "2026-12-15T03:12:00Z",
  work_submitted_at: "2026-12-15T02:00:00Z",
  service_warranty_expires_at: "2027-01-14T03:12:00Z",
  part_warranty_expires_at: "2027-03-15T03:12:00Z",
  customer_initials: "B. S.",
  technician_name: "Rizky Pratama",
  action_notes: "Kipas dibersihkan.",
  proof_hash: HASH,
  blockchain_status: "confirmed",
  blockchain_network: "polygon-amoy",
  tx_hash: TX,
  block_number: 71204518,
  block_timestamp: "2026-12-15T03:42:00Z",
  claims: [],
  ...extra,
});

test("masking: initials only, at most two words, whatever the casing or spacing", () => {
  assert.equal(maskName("Budi Santoso"), "B. S.");
  assert.equal(maskName("  budi   santoso  "), "B. S.");
  assert.equal(maskName("Budi Santoso Wijaya Kusuma"), "B. S.");
  assert.equal(maskName("Budi"), "B.");
  assert.equal(maskName("Ångström Öberg"), "Å. Ö.");
  assert.equal(maskName("😀 Budi"), "B.");
});

test("masking: nothing to show gives null, and a masked name stays as it is", () => {
  assert.equal(maskName(""), null);
  assert.equal(maskName("   "), null);
  assert.equal(maskName(null), null);
  assert.equal(maskName(undefined), null);
  assert.equal(maskName("B. S."), "B. S.");
  assert.equal(maskName(maskName("Budi Santoso")), "B. S.");
});

test("masking never lets a name, phone number or e-mail through", () => {
  for (const raw of ["Budi Santoso", "budi@example.com", "081234567890", "Jl. Rahasia No. 12"]) {
    const masked = maskName(raw) ?? "";
    assert.match(masked, /^(\S\.)( \S\.)?$/, raw);
    assert.ok(!masked.includes("@") && !/\d{3}/.test(masked), raw);
  }
});

test("public payload: reads the fields, and a full name that slips in is masked again", () => {
  const warranty = parsePublicWarranty(payload({ customer_initials: "Budi Santoso" }));
  assert.ok(warranty);
  assert.equal(warranty.customerInitials, "B. S.");
  assert.equal(JSON.stringify(warranty).includes("Santoso"), false);
  assert.equal(warranty.code, "BRS-2026-A1B2");
  assert.equal(warranty.status, "active");
  assert.equal(warranty.technicianName, "Rizky Pratama");
  assert.equal(warranty.blockNumber, 71204518);
  assert.equal(warranty.txHash, TX);
});

test("public payload: anything that is not the expected shape is refused", () => {
  assert.equal(parsePublicWarranty(null), null);
  assert.equal(parsePublicWarranty([]), null);
  assert.equal(parsePublicWarranty("x"), null);
  assert.equal(parsePublicWarranty(payload({ effective_status: "weird" })), null);
  assert.equal(parsePublicWarranty(payload({ proof_hash: "not-a-hash" })), null);
  assert.equal(parsePublicWarranty(payload({ blockchain_status: undefined })), null);
  assert.equal(parsePublicWarranty(payload({ id: undefined })), null);
});

test("public payload: claim history keeps status and dates and drops malformed rows", () => {
  const warranty = parsePublicWarranty(
    payload({
      effective_status: "claimed",
      claims: [
        { status: "submitted", created_at: "2026-12-16T01:00:00Z", updated_at: "2026-12-16T01:00:00Z", complaint_description: "rahasia" },
        { status: "nonsense", created_at: "x", updated_at: "x" },
        { status: "rejected" },
      ],
    }),
  );
  assert.ok(warranty);
  assert.deepEqual(warranty.claims, [{ status: "submitted", createdAt: "2026-12-16T01:00:00Z", updatedAt: "2026-12-16T01:00:00Z" }]);
  assert.equal(JSON.stringify(warranty).includes("rahasia"), false);
});

test("public payload: parts are read with their own warranty days", () => {
  const warranty = parsePublicWarranty(payload({ parts: [{ name: "SSD 512GB", quantity: 2, warranty_days: 120 }, { quantity: 1 }] }));
  assert.deepEqual(warranty?.parts, [{ name: "SSD 512GB", quantity: 2, warrantyDays: 120 }]);
});

test("status: active, expired and claimed are told apart", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const base = { service_warranty_expires_at: "2027-01-14T00:00:00Z", part_warranty_expires_at: "2027-03-15T00:00:00Z" };
  assert.equal(effectiveWarrantyStatus({ ...base, status: "active" }, now), "active");
  assert.equal(effectiveWarrantyStatus({ ...base, status: "claimed" }, now), "claimed");
  assert.equal(effectiveWarrantyStatus({ ...base, status: "void" }, now), "void");

  const late = new Date("2027-03-16T00:00:00Z");
  assert.equal(effectiveWarrantyStatus({ ...base, status: "active" }, late), "expired");
  assert.equal(effectiveWarrantyStatus({ ...base, status: "claimed" }, late), "claimed", "a claim in progress is not cut short by the calendar");
});

test("status: one running period keeps the warranty active", () => {
  const now = new Date("2027-02-01T00:00:00Z");
  const service = "2027-01-14T00:00:00Z";
  const part = "2027-03-15T00:00:00Z";
  assert.equal(effectiveWarrantyStatus({ status: "active", service_warranty_expires_at: service, part_warranty_expires_at: part }, now), "active");
  assert.equal(effectiveWarrantyStatus({ status: "active", service_warranty_expires_at: null, part_warranty_expires_at: service }, now), "expired");
});

test("banner labels", () => {
  assert.equal(PUBLIC_STATUS_LABELS.active, "AKTIF");
  assert.equal(PUBLIC_STATUS_LABELS.expired, "KEDALUWARSA");
  assert.equal(PUBLIC_STATUS_LABELS.claimed, "DALAM KLAIM");
});

test("claim button: only the owner of an active, unclaimed warranty gets it", () => {
  assert.deepEqual(claimAvailability("active", "u1", "u1"), { kind: "claim" });
  assert.deepEqual(claimAvailability("active", null, null), { kind: "login" });
  assert.deepEqual(claimAvailability("active", "u2", "u1"), { kind: "not-owner" });
  assert.deepEqual(claimAvailability("active", "u2", null), { kind: "not-owner" }, "a viewer who cannot read the row is not the owner");
  assert.deepEqual(claimAvailability("claimed", "u1", "u1"), { kind: "in-claim" });
  assert.deepEqual(claimAvailability("claimed", null, null), { kind: "in-claim" });
  assert.deepEqual(claimAvailability("expired", "u1", "u1"), { kind: "closed", reason: "expired" });
  assert.deepEqual(claimAvailability("void", "u1", "u1"), { kind: "closed", reason: "void" });
});

test("login link brings the visitor back to the warranty", () => {
  assert.equal(loginUrlFor(W), `/login?next=${encodeURIComponent(`/garansi/${W}`)}`);
});

test("explorer link: only for a confirmed transaction on a real network", () => {
  const base = { blockchainStatus: "confirmed", blockchainNetwork: "polygon-amoy", txHash: TX };
  assert.equal(publicExplorerUrl(base), `https://amoy.polygonscan.com/tx/${TX}`);
  assert.equal(publicExplorerUrl({ ...base, blockchainNetwork: "polygon" }), `https://polygonscan.com/tx/${TX}`);
  assert.equal(publicExplorerUrl({ ...base, blockchainNetwork: "mock" }), null);
  assert.equal(publicExplorerUrl({ ...base, blockchainStatus: "queued" }), null);
  assert.equal(publicExplorerUrl({ ...base, txHash: null }), null);
});

test("complaint: 20 to 2000 characters after trimming", () => {
  assert.match(validateComplaint("terlalu pendek") ?? "", /minimal 20/);
  assert.match(validateComplaint(" ".repeat(30) + "pendek") ?? "", /minimal 20/);
  assert.equal(validateComplaint("Kipas kembali bising setelah dua hari."), null);
  assert.equal(validateComplaint("a".repeat(2000)), null);
  assert.match(validateComplaint("a".repeat(2001)) ?? "", /maksimal 2000/);
});

test("claim files: optional, but only this warranty's own single-level files", () => {
  const file = (name = "0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a.jpg") => `${W}/${name}`;
  assert.deepEqual(parseClaimPaths(undefined, W), []);
  assert.deepEqual(parseClaimPaths("", W), []);
  assert.deepEqual(parseClaimPaths("[]", W), []);
  assert.deepEqual(parseClaimPaths(JSON.stringify([file()]), W), [file()]);
  assert.deepEqual(parseClaimPaths(JSON.stringify([file("0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a.mp4")]), W), [file("0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a.mp4")]);
  for (const bad of [
    "not json",
    "{}",
    JSON.stringify([`22222222-2222-4222-8222-222222222222/${file().split("/")[1]}`]),
    JSON.stringify([`${W}/deep/${file().split("/")[1]}`]),
    JSON.stringify([`${W}/x.jpg`]),
    JSON.stringify([`${W}/0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a.exe`]),
    JSON.stringify([file(), file()]),
    JSON.stringify([42]),
  ]) {
    assert.ok("error" in parseClaimPaths(bad, W), bad);
  }
  const many = Array.from({ length: MAX_CLAIM_FILES + 1 }, (_, i) => file(`0a0a0a0a-0a0a-4a0a-8a0a-${String(i).padStart(12, "0")}.jpg`));
  assert.ok("error" in parseClaimPaths(JSON.stringify(many), W));
});

test("review: known actions only, and a rejection needs a reason", () => {
  assert.equal(isReviewAction("review"), true);
  assert.equal(isReviewAction("approve_rework"), true);
  assert.equal(isReviewAction("reject"), true);
  assert.equal(isReviewAction("resolve"), false);
  assert.equal(isReviewAction(undefined), false);
  assert.match(validateReviewNotes("reject", "   ") ?? "", /alasan penolakan/);
  assert.match(validateReviewNotes("reject", "singkat") ?? "", /alasan penolakan/);
  assert.equal(validateReviewNotes("reject", "Kerusakan akibat tumpahan cairan."), null);
  assert.equal(validateReviewNotes("approve_rework", ""), null);
  assert.equal(validateReviewNotes("review", ""), null);
  assert.match(validateReviewNotes("approve_rework", "x".repeat(2001)) ?? "", /maksimal 2000/);
});
