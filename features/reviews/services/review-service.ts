import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { PartReview } from "@/types/domain";

/** Null when reviews cannot be loaded, so the product page can say so and still sell the part. */
export async function getPartReviews(sparePartId: string): Promise<PartReview[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("part_reviews")
    .select("*")
    .eq("spare_part_id", sparePartId)
    .order("created_at", { ascending: false });
  if (error) console.error(`Ulasan tidak dimuat: ${error.message}`);
  return data;
}

/** Whether the signed-in user has a non-cancelled order with this part, the rule RLS enforces too. */
export async function hasPurchased(sparePartId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("has_purchased", { part: sparePartId });
  if (error) throw new Error(`Gagal memeriksa riwayat pesanan: ${error.message}`);
  return data;
}
