import assert from "node:assert/strict";
import { test } from "node:test";

import { extractGrokText, generateWithGrok } from "./grok.ts";

const settings = { apiKey: "k", model: "m", baseUrl: "https://x.test/v1", timeoutMs: 200, reasoningEffort: null, maxOutputTokens: 100, temperature: 0.3 };
const input = { instructions: "sys", turns: [{ role: "user", content: "hai" }], safetyIdentifier: "abc" };
const ok = (body) => async () => new Response(JSON.stringify(body), { status: 200 });
const message = (text) => ({ output: [{ type: "reasoning", summary: [] }, { type: "message", role: "assistant", content: [{ type: "output_text", text }] }] });

async function codeOf(promise) {
  try {
    await promise;
  } catch (error) {
    return `${error.status}:${error.code}`;
  }
  return "ok";
}

test("sends the documented Responses API request", async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url, init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify(message("Halo")), { status: 200 });
  };
  assert.equal(await generateWithGrok({ ...settings, reasoningEffort: "low" }, input, fetchImpl), "Halo");
  assert.equal(seen.url, "https://x.test/v1/responses");
  assert.equal(seen.init.headers.Authorization, "Bearer k");
  assert.equal(seen.body.model, "m");
  assert.equal(seen.body.instructions, "sys");
  assert.deepEqual(seen.body.input, [{ role: "user", content: "hai" }]);
  assert.equal("store" in seen.body, false);
  assert.equal("safety_identifier" in seen.body, false);
  assert.deepEqual(seen.body.reasoning, { effort: "low" });
});

test("sends store and safety_identifier only to xAI", async () => {
  let body;
  await generateWithGrok({ ...settings, baseUrl: "https://api.x.ai/v1" }, input, async (_, init) => {
    body = JSON.parse(init.body);
    return new Response(JSON.stringify(message("x")), { status: 200 });
  });
  assert.equal(body.store, false);
  assert.equal(body.safety_identifier, "abc");
});

test("omits reasoning when no effort is configured", async () => {
  let body;
  await generateWithGrok(settings, input, async (_, init) => {
    body = JSON.parse(init.body);
    return new Response(JSON.stringify(message("x")), { status: 200 });
  });
  assert.equal("reasoning" in body, false);
});

test("joins output_text parts and ignores reasoning items", () => {
  assert.equal(extractGrokText(message("Jawaban")), "Jawaban");
});

test("maps HTTP errors, bad bodies and network failures to safe errors", async () => {
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => new Response("no", { status: 401 }))), "502:llm_unavailable");
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => new Response("no", { status: 429 }))), "502:llm_unavailable");
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => new Response("no", { status: 503 }))), "502:llm_unavailable");
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => { throw new TypeError("fetch failed"); })), "502:llm_unavailable");
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => new Response("<html>", { status: 200 }))), "502:llm_bad_response");
  assert.equal(await codeOf(generateWithGrok(settings, input, ok({ output: [] }))), "502:llm_bad_response");
  assert.equal(await codeOf(generateWithGrok(settings, input, ok({ error: { message: "x" }, output: [] }))), "502:llm_bad_response");
  assert.equal(await codeOf(generateWithGrok(settings, input, ok({ output: [{ type: "message", content: [{ type: "output_text", text: "  " }] }] }))), "502:llm_bad_response");
});

test("times out when xAI does not answer", async () => {
  const hang = (_, init) => new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))));
  assert.equal(await codeOf(generateWithGrok({ ...settings, timeoutMs: 20 }, input, hang)), "504:llm_timeout");
});

test("the API key never appears in thrown errors", async () => {
  try {
    await generateWithGrok({ ...settings, apiKey: "SECRET-KEY" }, input, async () => new Response("bad", { status: 401 }));
  } catch (error) {
    assert.ok(!JSON.stringify({ m: error.message, c: String(error.cause) }).includes("SECRET-KEY"));
  }
});
