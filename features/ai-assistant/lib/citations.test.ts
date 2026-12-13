import assert from "node:assert/strict";
import { test } from "node:test";

import { extractCitedRefs, stripUnknownRefs } from "./citations.ts";

test("extracts single, grouped and repeated refs but ignores other brackets", () => {
  const cited = extractCitedRefs("Kipas [S1]. Harga naik [D1, S2]. Lihat [catatan] dan [S3][S3].");
  assert.deepEqual([...cited].sort(), ["D1", "S1", "S2", "S3"]);
});

test("strips refs that do not exist and keeps real ones", () => {
  const known = new Set(["S1", "D1"]);
  assert.equal(stripUnknownRefs("Benar [S1] dan palsu [S9].", known), "Benar [S1] dan palsu.");
  assert.equal(stripUnknownRefs("Campur [S1, S7].", known), "Campur [S1].");
  assert.equal(stripUnknownRefs("Tetap [catatan] biasa.", known), "Tetap [catatan] biasa.");
});
