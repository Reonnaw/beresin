import assert from "node:assert/strict";
import { test } from "node:test";

import { safeAuthNextPath, safeNextPath } from "./safe-redirect.ts";

test("keeps same-origin paths", () => {
  assert.equal(safeNextPath("/service/track?x=1"), "/service/track?x=1");
});

test("rejects external, protocol-relative and missing targets", () => {
  for (const value of ["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "/\n/evil.test", "", undefined, 42]) {
    assert.equal(safeNextPath(value), "/");
  }
});

test("auth next path also rejects the auth pages themselves", () => {
  assert.equal(safeAuthNextPath("/checkout"), "/checkout");
  for (const value of ["/login", "/login?next=/cart", "/register", "/register/", "/login#x", "https://evil.test"]) {
    assert.equal(safeAuthNextPath(value), "/");
  }
  // Only the exact auth routes are blocked.
  assert.equal(safeAuthNextPath("/login-help"), "/login-help");
});
