import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { LaptopModel, ModuleType, SparePart, SparePartWithRatings } from "@/types/domain";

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

export async function getLaptopModels(): Promise<LaptopModel[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("laptop_models").select("*").order("name");
  if (error) throw new Error(`Gagal memuat seri laptop: ${error.message}`);
  return data;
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
