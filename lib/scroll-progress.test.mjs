import assert from "node:assert/strict";
import { test } from "node:test";

import { scrollProgress } from "./scroll-progress.ts";

test("enter runs from the bottom edge over span of a screen", () => {
  assert.equal(scrollProgress("enter", 1000, 200, 1000), 0);
  assert.equal(scrollProgress("enter", 750, 200, 1000, 0.5), 0.5);
  assert.equal(scrollProgress("enter", 100, 200, 1000, 0.5), 1);
});

test("enter completes on screen once the page cannot scroll further", () => {
  assert.equal(scrollProgress("enter", 800, 100, 1000, 0.45, true), 1);
  assert.equal(scrollProgress("enter", 1200, 100, 1000, 0.45, true), 0);
});

test("cover spans the whole pass through the viewport", () => {
  assert.equal(scrollProgress("cover", 1000, 1000, 1000), 0);
  assert.equal(scrollProgress("cover", 0, 1000, 1000), 0.5);
  assert.equal(scrollProgress("cover", -1000, 1000, 1000), 1);
});

test("leave starts at the top edge", () => {
  assert.equal(scrollProgress("leave", 50, 800, 1000), 0);
  assert.equal(scrollProgress("leave", -400, 800, 1000), 0.5);
});

test("pin covers the extra height of a sticky section and never divides by zero", () => {
  assert.equal(scrollProgress("pin", -1000, 3000, 1000), 0.5);
  assert.equal(scrollProgress("pin", -10, 1000, 1000), 1);
  assert.equal(scrollProgress("pin", 10, 1000, 1000), 0);
});
