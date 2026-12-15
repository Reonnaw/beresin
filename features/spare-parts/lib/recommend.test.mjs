import assert from "node:assert/strict";
import { test } from "node:test";

import { rankRecommended, recommendationScore } from "./recommend.ts";

const part = (id, ratings, stock = 5) => ({ id, stock, part_reviews: ratings.map((rating) => ({ rating })) });

test("many good reviews beat a single perfect one", () => {
  assert.ok(recommendationScore([5, 5, 5, 5, 4, 5, 5, 5]) > recommendationScore([5]));
});

test("unreviewed parts fall back to units sold, below well-rated ones", () => {
  const parts = [part("quiet", []), part("popular", []), part("loved", [5, 5, 4]), part("disliked", [2, 1])];
  const sold = new Map([["popular", 12], ["quiet", 1], ["disliked", 30]]);
  assert.deepEqual(
    rankRecommended(parts, sold, 10).map((p) => p.id),
    ["loved", "popular", "quiet", "disliked"],
  );
});

test("out-of-stock parts are never recommended and the limit holds", () => {
  const parts = [part("gone", [5, 5, 5], 0), part("a", [4]), part("b", [3]), part("c", [])];
  assert.deepEqual(rankRecommended(parts, new Map(), 2).map((p) => p.id), ["a", "c"]);
});
