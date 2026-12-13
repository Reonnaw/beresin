import assert from "node:assert/strict";
import { test } from "node:test";

import { AssistantError } from "./errors.ts";
import { parseChatRequest } from "./validation.ts";

const user = (content) => ({ role: "user", content });
const assistant = (content) => ({ role: "assistant", content });

function code(fn) {
  try {
    fn();
  } catch (error) {
    assert.ok(error instanceof AssistantError);
    return `${error.status}:${error.code}`;
  }
  return "ok";
}

test("accepts a normal question and trims it", () => {
  assert.deepEqual(parseChatRequest({ messages: [user("  halo\u0000 ")] }), [user("halo")]);
});

test("rejects empty, whitespace-only and missing messages", () => {
  assert.equal(code(() => parseChatRequest({ messages: [user("   ")] })), "400:invalid_request");
  assert.equal(code(() => parseChatRequest({ messages: [] })), "400:invalid_request");
  assert.equal(code(() => parseChatRequest({})), "400:invalid_request");
  assert.equal(code(() => parseChatRequest(null)), "400:invalid_request");
  assert.equal(code(() => parseChatRequest([])), "400:invalid_request");
});

test("rejects user messages over 1000 characters but accepts exactly 1000", () => {
  assert.equal(code(() => parseChatRequest({ messages: [user("a".repeat(1001))] })), "400:invalid_request");
  assert.equal(code(() => parseChatRequest({ messages: [user("a".repeat(1000))] })), "ok");
});

test("rejects unknown roles, non-string content and a last assistant message", () => {
  assert.equal(code(() => parseChatRequest({ messages: [{ role: "system", content: "x" }] })), "400:invalid_request");
  assert.equal(code(() => parseChatRequest({ messages: [{ role: "user", content: 5 }] })), "400:invalid_request");
  assert.equal(code(() => parseChatRequest({ messages: [user("a"), assistant("b")] })), "400:invalid_request");
});

test("rejects more than 20 messages and forwards only the last 6", () => {
  const many = Array.from({ length: 21 }, (_, i) => (i % 2 === 0 ? user(`u${i}`) : assistant(`a${i}`)));
  assert.equal(code(() => parseChatRequest({ messages: many })), "400:invalid_request");

  const twenty = Array.from({ length: 19 }, (_, i) => (i % 2 === 0 ? user(`u${i}`) : assistant(`a${i}`)));
  const turns = parseChatRequest({ messages: twenty });
  assert.equal(turns.length, 6);
  assert.equal(turns.at(-1).content, "u18");
});
