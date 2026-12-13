import assert from "node:assert/strict";
import { test } from "node:test";

import { selectChunks } from "./select-chunks.ts";

const match = (sourceId, chunkIndex, similarity, sourceType, content = "x".repeat(100)) => ({
  id: `${sourceId}${chunkIndex}`, sourceId, chunkIndex, similarity, sourceType, title: sourceId, category: "c", language: "id", content,
});

test("app focus prefers Beresin docs over a slightly more similar hardware chunk", () => {
  const picked = selectChunks([match("hw", 0, 0.84, "general_hardware"), match("app", 0, 0.82, "beresin_docs")], { focus: "app", limit: 1, maxChars: 5000 });
  assert.equal(picked[0].sourceId, "app");
});

test("hardware focus prefers general hardware, both focus keeps raw order", () => {
  const input = [match("hw", 0, 0.8, "general_hardware"), match("app", 0, 0.82, "beresin_docs")];
  assert.equal(selectChunks(input, { focus: "hardware", limit: 1, maxChars: 5000 })[0].sourceId, "hw");
  assert.equal(selectChunks(input, { focus: "both", limit: 1, maxChars: 5000 })[0].sourceId, "app");
});

test("limits per source, drops duplicates and respects the character budget", () => {
  const input = [0, 1, 2, 3].map((i) => match("one", i, 0.9 - i / 100, "beresin_docs"));
  assert.equal(selectChunks(input, { focus: "both", limit: 5, maxChars: 5000 }).length, 3);
  assert.equal(selectChunks([input[0], input[0]], { focus: "both", limit: 5, maxChars: 5000 }).length, 1);
  assert.equal(selectChunks([match("a", 0, 0.9, "beresin_docs", "x".repeat(400)), match("b", 0, 0.8, "beresin_docs", "x".repeat(400))], { focus: "both", limit: 5, maxChars: 500 }).length, 1);
});

test("empty input gives no context", () => {
  assert.deepEqual(selectChunks([], { focus: "both", limit: 5, maxChars: 5000 }), []);
});
