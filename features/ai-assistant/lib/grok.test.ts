import assert from "node:assert/strict";
import { test } from "node:test";

import { extractGrokText, generateWithGrok } from "./grok.ts";

const settings = {
  apiKey: "k",
  model: "openai/gpt-oss-120b",
  baseUrl: "https://api.groq.com/openai/v1",
  timeoutMs: 200,
  maxOutputTokens: 100,
  temperature: 0.3,
};

const input = {
  instructions: "sys",
  turns: [{ role: "user" as const, content: "hai" }],
};

const message = (content: string) => ({
  choices: [{ message: { role: "assistant", content, reasoning: "internal reasoning" } }],
});

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return `${(error as { status: number }).status}:${(error as { code: string }).code}`;
  }
  return "ok";
}

test("sends a Groq Chat Completions request", async () => {
  let seen: { url: string; init: RequestInit; body: Record<string, unknown> } | undefined;

  const fetchImpl = async (url: string, init?: RequestInit) => {
    seen = { url, init: init!, body: JSON.parse(String(init!.body)) };
    return new Response(JSON.stringify(message("Halo")), { status: 200 });
  };

  assert.equal(await generateWithGrok(settings, input, fetchImpl), "Halo");
  assert.equal(seen!.url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal((seen!.init.headers as Record<string, string>).Authorization, "Bearer k");
  assert.equal(seen!.body.model, "openai/gpt-oss-120b");
  assert.deepEqual(seen!.body.messages, [
    { role: "system", content: "sys" },
    { role: "user", content: "hai" },
  ]);
  assert.equal(seen!.body.max_completion_tokens, 100);
  assert.equal(seen!.body.temperature, 0.3);
  assert.equal("store" in seen!.body, false);
  assert.equal("safety_identifier" in seen!.body, false);
});

test("extracts message content and ignores reasoning", () => {
  assert.equal(extractGrokText(message(" Jawaban ")), "Jawaban");
});

test("rejects malformed or empty responses", () => {
  assert.throws(() => extractGrokText(null));
  assert.throws(() => extractGrokText({ choices: [] }));
  assert.throws(() => extractGrokText({ choices: [{ message: { content: " " } }] }));
  assert.throws(() => extractGrokText({ error: { message: "x" } }));
});

test("maps HTTP errors and network failures to safe errors", async () => {
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => new Response("no", { status: 401 }))), "502:llm_unavailable");
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => new Response("no", { status: 429 }))), "502:llm_unavailable");
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => new Response("no", { status: 503 }))), "502:llm_unavailable");
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => { throw new TypeError("fetch failed"); })), "502:llm_unavailable");
  assert.equal(await codeOf(generateWithGrok(settings, input, async () => new Response("<html>", { status: 200 }))), "502:llm_bad_response");
});

test("times out when Groq does not answer", async () => {
  const hang = (_: string, init?: RequestInit) =>
    new Promise<Response>((_, reject) => {
      init!.signal!.addEventListener("abort", () =>
        reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
      );
    });

  assert.equal(
    await codeOf(generateWithGrok({ ...settings, timeoutMs: 20 }, input, hang)),
    "504:llm_timeout",
  );
});

test("the API key never appears in thrown errors", async () => {
  try {
    await generateWithGrok(
      { ...settings, apiKey: "SECRET-KEY" },
      input,
      async () => new Response("bad", { status: 401 }),
    );
  } catch (error) {
    assert.ok(!JSON.stringify({ message: (error as Error).message, cause: String((error as Error).cause) }).includes("SECRET-KEY"));
  }
});
