import { normalizeForMatch } from "./text.ts";
import type { ModuleType } from "../../../types/domain.ts";

/** Keywords are matched as whole words after accent/punctuation stripping, in Indonesian and English. */
const MODULE_KEYWORDS: Record<ModuleType, string[]> = {
  screen: ["layar", "lcd", "display", "screen", "backlight", "monitor"],
  keyboard: ["keyboard", "papan ketik", "tombol", "touchpad", "trackpad", "input deck"],
  battery: ["baterai", "batre", "batrai", "battery"],
  fan: ["kipas", "fan", "heatsink", "pendingin", "overheat", "panas"],
  ssd: ["ssd", "nvme", "storage", "penyimpanan", "hdd", "harddisk", "hard disk", "booting", "bootable"],
  ram: ["ram", "memori", "memory", "blue screen", "bsod", "beep", "sodimm"],
  expansion_card: ["expansion card", "usb", "usb c", "hdmi", "port"],
  motherboard: ["motherboard", "mainboard", "mobo", "papan utama", "mati total"],
};

const SPARE_PART_WORDS = [
  "harga", "price", "stok", "stock", "tersedia", "ready", "spare part", "sparepart", "suku cadang",
  "sku", "beli", "katalog", "kompatibel", "cocok", "termurah", "ganti", "rating", "bintang", "ulasan", "review",
];
/** Only these trigger the diagnosis table without a module; a bare "kenapa" is too vague. */
const STRONG_DIAGNOSIS_WORDS = [
  "biaya", "estimasi", "ongkos", "tarif", "berapa lama", "pengerjaan", "gejala", "kerusakan",
  "diagnosis", "servis", "service",
];
const APP_WORDS = [
  "beresin", "aplikasi", "fitur", "workbench", "halaman", "menu", "booking", "lacak", "tiket",
  "checkout", "keranjang", "login", "akun", "exploded", "kanvas", "3d", "hasil diagnosis",
  "pesanan", "estimasi biaya", "katalog", "tombol", "cara pakai", "cara menggunakan",
  "cara memakai", "kata sandi", "lupa password", "beranda", "nama bagian", "perkembangan", "status servis", "status pesanan",
  "pelacakan", "tracking", "progres servis", "progress servis", "tiket servis", "riwayat servis",
  "perkembangan", "status servis", "status pesanan", "pelacakan", "tracking",
  "progres servis", "progress servis", "tiket servis", "riwayat servis",
];
const HARDWARE_WORDS = [
  "lambat", "lemot", "panas", "mati", "error", "perawatan", "bersihkan", "charger", "cas", "ngecas",
  "overheat", "restart", "hang", "bunyi", "berisik", "layar", "gejala", "penyebab", "kenapa",
];

const SWELL_WORDS = [
  "menggembung", "gembung", "ngembung", "mengembung", "kembung", "bengkak", "membengkak", "melendung",
  "menggelembung", "swollen", "puffy", "ngegembung",
];
const SAFETY_RULES: Record<SafetyFlag, string[]> = {
  swollen_battery: [], // needs a battery word plus a swell word, handled below
  liquid_spill: ["tumpah", "tertumpah", "kena air", "kecipratan", "tersiram", "kesiram", "spill", "kemasukan air", "basah"],
  burning: ["bau gosong", "gosong", "asap", "terbakar", "kebakar", "api", "percikan", "korslet", "korsleting", "meledak", "ledakan"],
  electrical: ["setrum", "kesetrum", "tersetrum", "tegangan tinggi", "terkelupas", "bongkar charger", "buka charger"],
  risky_repair: ["solder", "menyolder", "reball", "reflow", "bongkar baterai", "buka baterai", "bedah baterai", "ganti sel baterai"],
};

export type SafetyFlag = "swollen_battery" | "liquid_spill" | "burning" | "electrical" | "risky_repair";
export type KnowledgeFocus = "app" | "hardware" | "both";

export type StructuredPlan = {
  modules: ModuleType[];
  spareParts: boolean;
  diagnosis: boolean;
};

export type QueryAnalysis = {
  focus: KnowledgeFocus;
  modules: ModuleType[];
  /** null when the question needs no live database lookup. */
  plan: StructuredPlan | null;
  safety: SafetyFlag[];
};

/** Whole-word match that also accepts the Indonesian possessive suffix: "harga" matches "harganya". */
function hasAny(normalized: string, keywords: readonly string[]): boolean {
  return keywords.some((keyword) => {
    const padded = normalizeForMatch(keyword);
    return normalized.includes(padded) || normalized.includes(`${padded.trimEnd()}nya `);
  });
}

export function detectModules(text: string): ModuleType[] {
  const normalized = normalizeForMatch(text);
  return (Object.keys(MODULE_KEYWORDS) as ModuleType[]).filter((module) =>
    hasAny(normalized, MODULE_KEYWORDS[module]),
  );
}

export function detectSafety(text: string): SafetyFlag[] {
  const normalized = normalizeForMatch(text);
  const flags = (Object.keys(SAFETY_RULES) as SafetyFlag[]).filter(
    (flag) => flag !== "swollen_battery" && hasAny(normalized, SAFETY_RULES[flag]),
  );
  if (hasAny(normalized, MODULE_KEYWORDS.battery) && hasAny(normalized, SWELL_WORDS)) {
    flags.unshift("swollen_battery");
  }
  return flags;
}

/**
 * Decides which sources to consult. Deterministic keyword routing keeps the endpoint cheap, testable
 * and predictable; the model never decides to query the database by itself.
 */
export function analyzeQuery(current: string, previousUser?: string): QueryAnalysis {
  const normalized = normalizeForMatch(current);

  let modules = detectModules(current);
  // Short follow-ups ("kalau harganya?") inherit the module from the previous user message.
  if (modules.length === 0 && previousUser && current.length <= 80) modules = detectModules(previousUser);

  const spareParts = hasAny(normalized, SPARE_PART_WORDS);
  const strongDiagnosis = hasAny(normalized, STRONG_DIAGNOSIS_WORDS);

  let plan: StructuredPlan | null = null;
  if (spareParts || strongDiagnosis || modules.length > 0) {
    plan = {
      modules,
      spareParts,
      // A question about a specific module is a symptom question: the issue table is the useful data.
      diagnosis: strongDiagnosis || (modules.length > 0 && !spareParts),
    };
  }

  const appHit = hasAny(normalized, APP_WORDS);
  const hardwareHit = modules.length > 0 || hasAny(normalized, HARDWARE_WORDS);
  const focus: KnowledgeFocus = appHit && !hardwareHit ? "app" : hardwareHit && !appHit ? "hardware" : "both";

  const safety = detectSafety(previousUser ? `${previousUser}\n${current}` : current);
  return { focus, modules, plan, safety };
}

/** Embedding query text: short follow-ups are enriched with the previous user message. */
export function buildRetrievalQuery(current: string, previousUser?: string): string {
  const query = current.length < 40 && previousUser ? `${previousUser}\n${current}` : current;
  return query.slice(0, 600);
}
