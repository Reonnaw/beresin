import assert from "node:assert/strict";
import { test } from "node:test";

import { parseAiConfig } from "./config.ts";

test("defaults need no env and never invent a model or key", () => {
  const config = parseAiConfig({});
  assert.equal(config.llm.apiKey, null);
  assert.equal(config.llm.model, null);
  assert.equal(config.llm.baseUrl, "https://api.groq.com/openai/v1");
  assert.equal(config.embedding.url, "http://127.0.0.1:8765");
  assert.equal(config.embedding.dim, 384);
});

test("reads LLM overrides and strips trailing slashes", () => {
  const config = parseAiConfig({
    LLM_API_KEY: " k ",
    LLM_MODEL: "openai/gpt-oss-120b",
    LLM_BASE_URL: "https://groq.test/v1/",
    RAG_MIN_SIMILARITY: "0.8",
  });
  assert.equal(config.llm.apiKey, "k");
  assert.equal(config.llm.model, "openai/gpt-oss-120b");
  assert.equal(config.llm.baseUrl, "https://groq.test/v1");
  assert.equal(config.rag.minSimilarity, 0.8);
});

test("throws on malformed numbers instead of silently using a default", () => {
  assert.throws(() => parseAiConfig({ RAG_MIN_SIMILARITY: "abc" }), /RAG_MIN_SIMILARITY/);
  assert.throws(() => parseAiConfig({ LLM_TIMEOUT_MS: "5" }), /LLM_TIMEOUT_MS/);
});

test("a shared secret may travel over https or loopback only", () => {
  assert.equal(parseAiConfig({ EMBEDDING_SERVICE_TOKEN: "t" }).embedding.token, "t");
  assert.equal(parseAiConfig({ EMBEDDING_SERVICE_URL: "https://embed.contoh.id", EMBEDDING_SERVICE_TOKEN: "t" }).embedding.token, "t");
  assert.throws(() => parseAiConfig({ EMBEDDING_SERVICE_URL: "http://embed.contoh.id", EMBEDDING_SERVICE_TOKEN: "t" }), /https/);
  assert.equal(parseAiConfig({ EMBEDDING_SERVICE_URL: "http://embed.contoh.id" }).embedding.token, null);
});
