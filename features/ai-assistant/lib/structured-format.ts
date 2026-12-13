import { MODULE_LABELS, SEVERITY_LABELS } from "../../../lib/constants/modules.ts";
import { formatCostRange, formatDuration, formatRupiah } from "../../../lib/format.ts";
import { MAX_RATING } from "../../reviews/lib/rating.ts";
import { escapeForPrompt } from "./text.ts";
import type { ModuleType } from "../../../types/domain.ts";
import type { StructuredBlock } from "../types/index.ts";

const MAX_ROWS = 20;
const plain = (value: string) => escapeForPrompt(value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim());

export type SparePartRow = {
  sku: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  module_type: ModuleType;
  /** Average and number of buyer reviews; null when ratings could not be loaded. */
  rating: { average: number; count: number } | null;
};

export type IssueRow = {
  title: string;
  module_type: ModuleType;
  severity: keyof typeof SEVERITY_LABELS;
  symptoms: string[];
  estimated_cost_min: number;
  estimated_cost_max: number;
  estimated_duration_minutes: number;
};

function formatRating(rating: SparePartRow["rating"]): string {
  if (!rating) return "";
  if (rating.count === 0) return "; belum ada ulasan";
  const average = rating.average.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `; rating ${average} dari ${MAX_RATING} (${rating.count} ulasan)`;
}

/** Catalog rows as the shop shows them: price, stock and buyer rating. Review texts are never included. */
export function formatSpareParts(rows: readonly SparePartRow[]): StructuredBlock | null {
  if (rows.length === 0) return null;
  const lines = rows.slice(0, MAX_ROWS).map((row) => {
    const stock = row.stock > 0 ? `stok ${row.stock} unit` : "stok habis";
    const detail = row.description ? ` — ${plain(row.description)}` : "";
    return `- [${plain(row.sku)}] ${plain(row.name)} (modul ${MODULE_LABELS[row.module_type]}) — harga ${plain(formatRupiah(row.price))}; ${stock}${formatRating(row.rating)}${detail}`;
  });
  return { title: "Katalog spare part (tabel spare_parts)", table: "spare_parts", href: "/spare-parts", text: lines.join("\n") };
}

export function formatIssues(rows: readonly IssueRow[]): StructuredBlock | null {
  if (rows.length === 0) return null;
  const lines = rows.slice(0, MAX_ROWS).map((row) => {
    const symptoms = row.symptoms.length > 0 ? `; gejala: ${row.symptoms.map(plain).join(" / ")}` : "";
    return `- ${plain(row.title)} (modul ${MODULE_LABELS[row.module_type]}; tingkat ${SEVERITY_LABELS[row.severity]}${symptoms}) — perkiraan biaya ${plain(formatCostRange(row.estimated_cost_min, row.estimated_cost_max))}; perkiraan waktu ${formatDuration(row.estimated_duration_minutes)}`;
  });
  lines.push("Catatan: angka di atas perkiraan awal, bukan harga akhir; teknisi menentukan biaya setelah pemeriksaan.");
  return { title: "Daftar kerusakan dan perkiraan biaya (tabel diagnostic_issues)", table: "diagnostic_issues", href: "/workbench", text: lines.join("\n") };
}
