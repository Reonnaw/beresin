import assert from "node:assert/strict";
import { test } from "node:test";

import { parseAiConfig } from "./config.ts";

test("defaults need no env and never invent a model or key", () => {
  const config = parseAiConfig({});
  assert.equal(config.xai.apiKey, null);
  assert.equal(config.xai.model, null);
  assert.equal(config.xai.baseUrl, "https://api.x.ai/v1");
  assert.equal(config.embedding.url, "http://127.0.0.1:8765");
  assert.equal(config.embedding.dim, 384);
});

test("reads overrides and strips trailing slashes", () => {
  const config = parseAiConfig({ XAI_API_KEY: " k ", XAI_MODEL: "m", XAI_BASE_URL: "https://x.test/v1/", RAG_MIN_SIMILARITY: "0.8", XAI_REASONING_EFFORT: "low" });
  assert.equal(config.xai.apiKey, "k");
  assert.equal(config.xai.baseUrl, "https://x.test/v1");
  assert.equal(config.rag.minSimilarity, 0.8);
  assert.equal(config.xai.reasoningEffort, "low");
});

test("throws on malformed numbers instead of silently using a default", () => {
  assert.throws(() => parseAiConfig({ RAG_MIN_SIMILARITY: "abc" }), /RAG_MIN_SIMILARITY/);
  assert.throws(() => parseAiConfig({ XAI_TIMEOUT_MS: "5" }), /XAI_TIMEOUT_MS/);
});

test("a shared secret may travel over https or loopback only", () => {
  assert.equal(parseAiConfig({ EMBEDDING_SERVICE_TOKEN: "t" }).embedding.token, "t");
  assert.equal(parseAiConfig({ EMBEDDING_SERVICE_URL: "https://embed.contoh.id", EMBEDDING_SERVICE_TOKEN: "t" }).embedding.token, "t");
  assert.throws(() => parseAiConfig({ EMBEDDING_SERVICE_URL: "http://embed.contoh.id", EMBEDDING_SERVICE_TOKEN: "t" }), /https/);
  assert.equal(parseAiConfig({ EMBEDDING_SERVICE_URL: "http://embed.contoh.id" }).embedding.token, null);
});
