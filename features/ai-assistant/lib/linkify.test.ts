import assert from "node:assert/strict";
import { test } from "node:test";

import { splitRoutes } from "./linkify.ts";

const links = (text) => splitRoutes(text).filter((p) => p.type === "link").map((p) => p.href);

test("turns known pages into links, including a part page and trailing punctuation", () => {
  assert.deepEqual(links("Buka /workbench, lalu /spare-parts/BRS-SSD-512-G4. Atau /service/book!"), ["/workbench", "/spare-parts/BRS-SSD-512-G4", "/service/book"]);
});

test("ignores unknown paths, admin pages, urls and file paths", () => {
  assert.deepEqual(links("lihat /admin atau /etc/passwd atau https://x.id/workbench atau /workbenchx atau a/workbench"), []);
});

test("keeps the original text intact when parts are joined", () => {
  const text = "Cek /cart sekarang, /checkout nanti.";
  assert.equal(splitRoutes(text).map((p) => p.value).join(""), text);
});
