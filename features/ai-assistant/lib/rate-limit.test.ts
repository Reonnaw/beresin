import assert from "node:assert/strict";
import { test } from "node:test";

import { createRateLimiter } from "./rate-limit.ts";

test("blocks after max hits inside the window and reports retry time", () => {
  const limiter = createRateLimiter({ max: 2, windowMs: 10_000 });
  assert.equal(limiter.check("a", 0).allowed, true);
  assert.equal(limiter.check("a", 1_000).allowed, true);
  const blocked = limiter.check("a", 2_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 8);
});

test("keys are independent and the window slides", () => {
  const limiter = createRateLimiter({ max: 1, windowMs: 1_000 });
  assert.equal(limiter.check("a", 0).allowed, true);
  assert.equal(limiter.check("b", 0).allowed, true);
  assert.equal(limiter.check("a", 500).allowed, false);
  assert.equal(limiter.check("a", 1_001).allowed, true);
});
