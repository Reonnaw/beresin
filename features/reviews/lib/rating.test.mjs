import assert from "node:assert/strict";
import { test } from "node:test";

import { parseReviewInput, parseSiteReviewInput, summarizeRatings } from "./rating.ts";

test("summary averages to one decimal and counts each star", () => {
  const summary = summarizeRatings([5, 4, 4, 1]);
  assert.equal(summary.count, 4);
  assert.equal(summary.average, 3.5);
  assert.deepEqual(summary.counts, [1, 0, 0, 2, 1]);
});

test("no reviews gives a zero average", () => {
  assert.deepEqual(summarizeRatings([]), { count: 0, average: 0, counts: [0, 0, 0, 0, 0] });
});

test("rating must be a whole number from 1 to 5", () => {
  for (const bad of [null, "", "0", "6", "4.5", "abc"]) {
    assert.ok("error" in parseReviewInput(bad, ""), String(bad));
  }
  assert.deepEqual(parseReviewInput("4", "  Mantap  "), { rating: 4, comment: "Mantap" });
});

test("blank comment becomes null and long comment is rejected", () => {
  assert.deepEqual(parseReviewInput("5", "   "), { rating: 5, comment: null });
  assert.ok("error" in parseReviewInput("5", "x".repeat(1001)));
});

test("a site review needs a comment of at most 500 characters", () => {
  assert.deepEqual(parseSiteReviewInput("5", " Mudah "), { rating: 5, comment: "Mudah" });
  for (const bad of ["", "   ", null, "x".repeat(501)]) assert.ok("error" in parseSiteReviewInput("5", bad));
  assert.ok("error" in parseSiteReviewInput("0", "Mudah"));
});
