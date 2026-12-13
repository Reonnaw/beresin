import assert from "node:assert/strict";
import { test } from "node:test";

import { EmbeddingError, requestEmbeddings } from "./embedding-http.ts";

const base = { baseUrl: "http://e.test", texts: ["a"], kind: "query", timeoutMs: 200, expectedDim: 3 };
const reply = (body, status = 200) => async () => new Response(JSON.stringify(body), { status });

test("returns vectors and sends kind + texts + user agent", async () => {
  let sent;
  const vectors = await requestEmbeddings({
    ...base,
    fetchImpl: async (url, init) => {
      sent = {
        url,
        body: JSON.parse(init.body),
        headers: init.headers,
      };
      return new Response(JSON.stringify({ embeddings: [[1, 2, 3]] }));
    },
  });

  assert.deepEqual(vectors, [[1, 2, 3]]);
  assert.equal(sent.url, "http://e.test/embed");
  assert.deepEqual(sent.body, { texts: ["a"], kind: "query" });
  assert.equal(sent.headers["User-Agent"], "Beresin-Embedding/1.0");
});

test("rejects wrong counts, wrong dimensions and non-numbers", async () => {
  await assert.rejects(requestEmbeddings({ ...base, fetchImpl: reply({ embeddings: [] }) }), EmbeddingError);
  await assert.rejects(requestEmbeddings({ ...base, fetchImpl: reply({ embeddings: [[1, 2]] }) }), /not 3 finite/);
  await assert.rejects(requestEmbeddings({ ...base, fetchImpl: reply({ embeddings: [[1, 2, "x"]] }) }), EmbeddingError);
  await assert.rejects(requestEmbeddings({ ...base, fetchImpl: reply({ nope: 1 }) }), EmbeddingError);
});

test("wraps HTTP errors, unreachable service and timeouts", async () => {
  await assert.rejects(requestEmbeddings({ ...base, fetchImpl: reply({}, 503) }), /HTTP 503/);
  await assert.rejects(requestEmbeddings({ ...base, fetchImpl: async () => { throw new TypeError("ECONNREFUSED"); } }), /unreachable/);
  const hang = (_, init) => new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(Object.assign(new Error("a"), { name: "AbortError" }))));
  await assert.rejects(requestEmbeddings({ ...base, timeoutMs: 20, fetchImpl: hang }), /timed out/);
});

test("empty input makes no request", async () => {
  assert.deepEqual(await requestEmbeddings({ ...base, texts: [], fetchImpl: async () => { throw new Error("must not be called"); } }), []);
});

test("sends the shared secret as a Bearer token only when one is configured", async () => {
  const seen = [];
  const fetchImpl = async (_, init) => { seen.push(init.headers); return new Response(JSON.stringify({ embeddings: [[1, 2, 3]] })); };
  await requestEmbeddings({ ...base, token: "rahasia", fetchImpl });
  await requestEmbeddings({ ...base, fetchImpl });
  assert.equal(seen[0].Authorization, "Bearer rahasia");
  assert.equal("Authorization" in seen[1], false);
});

test("a rejected token surfaces as an embedding error", async () => {
  await assert.rejects(requestEmbeddings({ ...base, token: "salah", fetchImpl: reply({}, 401) }), /HTTP 401/);
});
