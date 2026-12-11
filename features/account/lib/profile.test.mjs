import assert from "node:assert/strict";
import { test } from "node:test";

import { parseProfile } from "./profile.ts";

test("trims the name and treats an empty phone as none", () => {
  assert.deepEqual(parseProfile("  Sari Dewi ", " "), { full_name: "Sari Dewi", phone: null });
});

test("accepts Indonesian phone formats", () => {
  for (const phone of ["081234567890", "0812-3456-7890", "+62 812 3456 7890"]) {
    assert.deepEqual(parseProfile("Sari", phone), { full_name: "Sari", phone });
  }
});

test("rejects a missing name and non-phone text", () => {
  assert.ok("error" in parseProfile("", ""));
  assert.ok("error" in parseProfile(null, ""));
  assert.ok("error" in parseProfile("Sari", "wa saya"));
  assert.ok("error" in parseProfile("Sari", "123"));
});
