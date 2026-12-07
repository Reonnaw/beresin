import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { LaptopModel, ModuleType, SparePart } from "@/types/domain";

export async function getLaptopModels(): Promise<LaptopModel[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("laptop_models").select("*").order("name");
  if (error) throw new Error(`Gagal memuat seri laptop: ${error.message}`);
  return data;
}

export async function getSpareParts(moduleType?: ModuleType): Promise<SparePart[]> {
  const supabase = await createClient();
  let query = supabase.from("spare_parts").select("*").eq("is_active", true);
  if (moduleType) query = query.eq("module_type", moduleType);

  const { data, error } = await query.order("module_type").order("price");
  if (error) throw new Error(`Gagal memuat spare part: ${error.message}`);
  return data;
}

export async function getSparePartBySku(sku: string): Promise<SparePart | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("spare_parts")
    .select("*")
    .eq("sku", sku)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat spare part: ${error.message}`);
  return data;
}
