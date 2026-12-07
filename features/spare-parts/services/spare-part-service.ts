import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { LaptopModel, ModuleType, SparePartWithRatings } from "@/types/domain";

// shortcut: stars are averaged in JS from every rating row; move to a SQL view once parts get hundreds of reviews.
const SPARE_PART_SELECT = "*, part_reviews(rating)";

export async function getLaptopModels(): Promise<LaptopModel[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("laptop_models").select("*").order("name");
  if (error) throw new Error(`Gagal memuat seri laptop: ${error.message}`);
  return data;
}

export async function getSpareParts(moduleType?: ModuleType): Promise<SparePartWithRatings[]> {
  const supabase = await createClient();
  let query = supabase.from("spare_parts").select(SPARE_PART_SELECT).eq("is_active", true);
  if (moduleType) query = query.eq("module_type", moduleType);

  const { data, error } = await query.order("module_type").order("price");
  if (error) throw new Error(`Gagal memuat spare part: ${error.message}`);
  return data;
}

export async function getSparePartBySku(sku: string): Promise<SparePartWithRatings | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("spare_parts")
    .select(SPARE_PART_SELECT)
    .eq("sku", sku)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat spare part: ${error.message}`);
  return data;
}
