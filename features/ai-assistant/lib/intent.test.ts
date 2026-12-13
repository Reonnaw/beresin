import assert from "node:assert/strict";
import { test } from "node:test";

import { analyzeQuery, buildRetrievalQuery, detectModules, detectSafety } from "./intent.ts";

test("detects modules in Indonesian and English", () => {
  assert.deepEqual(detectModules("Kipas laptop saya berisik"), ["fan"]);
  assert.deepEqual(detectModules("my ssd is not detected"), ["ssd"]);
  assert.deepEqual(detectModules("halo apa kabar"), []);
});

test("price questions plan a spare-part lookup for the module", () => {
  const { plan } = analyzeQuery("Berapa harga SSD yang tersedia?");
  assert.deepEqual(plan, { modules: ["ssd"], spareParts: true, diagnosis: false });
});

test("rating and review questions also read the catalog", () => {
  const { plan } = analyzeQuery("SSD mana yang ratingnya paling bagus? ada ulasan?");
  assert.equal(plan?.spareParts, true);
  assert.deepEqual(plan?.modules, ["ssd"]);
});

test("cost questions plan a diagnosis lookup, even without a module", () => {
  const { plan } = analyzeQuery("berapa estimasi biaya servis?");
  assert.equal(plan?.diagnosis, true);
  assert.deepEqual(plan?.modules, []);
});

test("symptom question about a module looks up diagnostic issues", () => {
  const { plan } = analyzeQuery("kenapa kipas laptop saya berisik?");
  assert.equal(plan?.diagnosis, true);
  assert.equal(plan?.spareParts, false);
});

test("greetings and app questions need no database lookup", () => {
  assert.equal(analyzeQuery("halo, terima kasih!").plan, null);
  assert.equal(analyzeQuery("bagaimana cara memakai Workbench?").plan, null);
});

test("focus separates Beresin app questions from general hardware questions", () => {
  assert.equal(analyzeQuery("Bagaimana cara memakai Workbench di aplikasi Beresin?").focus, "app");
  assert.equal(analyzeQuery("laptop saya lambat dan panas").focus, "hardware");
  assert.equal(analyzeQuery("Bagaimana cara mengetahui perkembangan perbaikan laptop saya?").focus, "app");
  assert.equal(analyzeQuery("Bagaimana melihat status tiket servis?").focus, "app");
  assert.equal(analyzeQuery("status servis laptop saya panas").focus, "both");
  assert.equal(analyzeQuery("halo").focus, "both");
});

test("short follow-ups inherit the module from the previous user message", () => {
  const { modules, plan } = analyzeQuery("kalau harganya?", "SSD saya tidak terdeteksi");
  assert.deepEqual(modules, ["ssd"]);
  assert.equal(plan?.spareParts, true);
  assert.equal(buildRetrievalQuery("kalau harganya?", "SSD saya tidak terdeteksi"), "SSD saya tidak terdeteksi\nkalau harganya?");
});

test("safety flags", () => {
  assert.deepEqual(detectSafety("baterai laptop saya menggembung"), ["swollen_battery"]);
  assert.ok(detectSafety("laptop kena tumpah kopi").includes("liquid_spill"));
  assert.ok(detectSafety("ada bau gosong dari laptop").includes("burning"));
  assert.ok(detectSafety("cara solder motherboard").includes("risky_repair"));
  assert.deepEqual(detectSafety("baterai cepat habis"), []);
  assert.ok(analyzeQuery("terus gimana?", "baterai saya bengkak").safety.includes("swollen_battery"));
});
