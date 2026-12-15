import "server-only";

import { cacheLife } from "next/cache";

import { rankRecommended } from "@/features/spare-parts/lib/recommend";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { ModuleType, SparePart, SparePartWithRatings } from "@/types/domain";

/**
 * Stars are an extra on top of the catalog, so they load in their own query: if reviews fail
 * (for example before their migration has run), the parts still show, just without ratings.
 * shortcut: stars are averaged in JS from every rating row; move to a SQL view once parts get hundreds of reviews.
 */
async function withRatings(parts: SparePart[]): Promise<SparePartWithRatings[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("part_reviews")
    .select("spare_part_id, rating")
    .in("spare_part_id", parts.map((part) => part.id));
  if (error) console.error(`Rating tidak dimuat: ${error.message}`);

  const byPart = Map.groupBy(data ?? [], (review) => review.spare_part_id);
  return parts.map((part) => ({ ...part, part_reviews: byPart.get(part.id) ?? [] }));
}

export async function getSpareParts(moduleType?: ModuleType): Promise<SparePartWithRatings[]> {
  const supabase = await createClient();
  let query = supabase.from("spare_parts").select("*").eq("is_active", true);
  if (moduleType) query = query.eq("module_type", moduleType);

  const { data, error } = await query.order("module_type").order("price");
  if (error) throw new Error(`Gagal memuat spare part: ${error.message}`);
  return withRatings(data);
}

export async function getSparePartBySku(sku: string): Promise<SparePartWithRatings | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("spare_parts")
    .select("*")
    .eq("sku", sku)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat spare part: ${error.message}`);
  return data ? ((await withRatings([data]))[0] ?? null) : null;
}

/**
 * Homepage picks: best rated, then best selling, in stock only. Cached so the homepage stays static;
 * null when the catalog itself cannot load. Missing reviews or sales just weaken the ranking.
 * shortcut: ranks every active part in JS, which is fine for a catalog of dozens; rank in SQL past that.
 */
export async function getTopRatedParts(limit = 4): Promise<SparePartWithRatings[] | null> {
  "use cache";
  cacheLife("minutes");

  const supabase = createPublicClient();
  const [parts, reviews, sales] = await Promise.all([
    supabase.from("spare_parts").select("*").eq("is_active", true),
    supabase.from("part_reviews").select("spare_part_id, rating"),
    supabase.rpc("part_sales"),
  ]);
  if (parts.error) {
    console.error(`Rekomendasi tidak dimuat: ${parts.error.message}`);
    return null;
  }
  if (reviews.error) console.error(`Rating rekomendasi tidak dimuat: ${reviews.error.message}`);
  if (sales.error) console.error(`Data penjualan tidak dimuat: ${sales.error.message}`);

  const byPart = Map.groupBy(reviews.data ?? [], (review) => review.spare_part_id);
  const sold = new Map((sales.data ?? []).map((row) => [row.spare_part_id, row.sold]));
  const withRatings = parts.data.map((part) => ({ ...part, part_reviews: byPart.get(part.id) ?? [] }));
  return rankRecommended(withRatings, sold, limit);
}
