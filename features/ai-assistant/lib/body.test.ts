import assert from "node:assert/strict";
import { test } from "node:test";

import { clientKeyFromHeaders, readTextLimited } from "./body.ts";

const post = (body, headers = {}) => new Request("http://x.test", { method: "POST", body, headers });

test("reads small bodies", async () => {
  assert.equal(await readTextLimited(post("halo"), 100), "halo");
});

test("returns null for oversized bodies, declared or streamed", async () => {
  assert.equal(await readTextLimited(post("x".repeat(200)), 100), null);
  const stream = new ReadableStream({ start(c) { c.enqueue(new Uint8Array(80)); c.enqueue(new Uint8Array(80)); c.close(); } });
  assert.equal(await readTextLimited(new Request("http://x.test", { method: "POST", body: stream, duplex: "half" }), 100), null);
});

test("client key prefers the first forwarded hop", () => {
  assert.equal(clientKeyFromHeaders(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" })), "1.2.3.4");
  assert.equal(clientKeyFromHeaders(new Headers({ "x-real-ip": "5.6.7.8" })), "5.6.7.8");
  assert.equal(clientKeyFromHeaders(new Headers()), "unknown");
});
