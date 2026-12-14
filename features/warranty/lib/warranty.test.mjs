import assert from "node:assert/strict";
import { test } from "node:test";

import {
  isVideoPath,
  MAX_PROOF_FILES,
  parseProofPaths,
  proofFolder,
  sniffMediaType,
  validateFileCount,
  validateFileSize,
  validateNotes,
} from "./work-proof-input.ts";

const ID = "7f3a91c2-4b6d-4e0a-9c15-2d8e5a60b7f1";
const FILE = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

test("notes need at least 20 characters after trimming, and at most 2000", () => {
  assert.match(validateNotes("terlalu pendek"), /minimal 20/);
  assert.match(validateNotes("   " + "a".repeat(19) + "   "), /minimal 20/);
  assert.equal(validateNotes("Kipas dibersihkan, pasta termal diganti."), null);
  assert.equal(validateNotes("a".repeat(2000)), null);
  assert.match(validateNotes("a".repeat(2001)), /maksimal 2000/);
});

test("at least one and at most ten proof files; empty or oversized files are refused", () => {
  assert.match(validateFileCount(0), /minimal satu/);
  assert.equal(validateFileCount(1), null);
  assert.equal(validateFileCount(MAX_PROOF_FILES), null);
  assert.match(validateFileCount(MAX_PROOF_FILES + 1), /Maksimal/);
  assert.match(validateFileSize(0), /kosong/);
  assert.equal(validateFileSize(50 * 1024 * 1024), null);
  assert.match(validateFileSize(50 * 1024 * 1024 + 1), /50 MB/);
});

test("sniffMediaType reads the file's own bytes", () => {
  assert.equal(sniffMediaType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))?.ext, "jpg");
  assert.equal(sniffMediaType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))?.ext, "png");
  assert.equal(sniffMediaType(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))?.ext, "webp");
  const mp4 = sniffMediaType(Uint8Array.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]));
  assert.deepEqual([mp4?.ext, mp4?.kind], ["mp4", "video"]);
  assert.equal(sniffMediaType(Uint8Array.from([0, 0, 0, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20]))?.ext, "mov");
  assert.equal(sniffMediaType(new TextEncoder().encode("<script>alert(1)</script>")), null);
  assert.equal(sniffMediaType(new Uint8Array(0)), null);
});

test("parseProofPaths accepts only this job's own single-level files", () => {
  const ok = `bookings/${ID}/${FILE}.jpg`;
  assert.deepEqual(parseProofPaths(JSON.stringify([ok]), "booking", ID), [ok]);
  assert.equal(proofFolder("order", ID), `orders/${ID}/`);
  const bad = [
    [`orders/${ID}/${FILE}.jpg`], // another kind
    [`bookings/${ID.replace("7f", "7e")}/${FILE}.jpg`], // another job
    [`bookings/${ID}/../${FILE}.jpg`],
    [`bookings/${ID}/sub/${FILE}.jpg`],
    [`bookings/${ID}/${FILE}.exe`],
    [`bookings/${ID}/notes.jpg`],
    [42],
    [],
    Array.from({ length: 11 }, () => ok),
  ];
  for (const list of bad) assert.ok("error" in parseProofPaths(JSON.stringify(list), "booking", ID), JSON.stringify(list).slice(0, 80));
  for (const raw of ["not json", '{"a":1}', 5, null, undefined]) assert.ok("error" in parseProofPaths(raw, "booking", ID));
});

test("videos are told apart from photos by their extension", () => {
  assert.equal(isVideoPath("bookings/x/a.mp4"), true);
  assert.equal(isVideoPath("bookings/x/a.MOV"), true);
  assert.equal(isVideoPath("bookings/x/a.jpg"), false);
});
