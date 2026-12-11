import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { OrderWithItems } from "@/types/domain";

/** RLS limits this to the user's own orders, or any order for an admin. */
export async function getOrder(orderId: string): Promise<OrderWithItems | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*, spare_parts(*))")
    .eq("id", orderId)
    .maybeSingle();
  // An invalid uuid is a "not found", not a crash.
  if (error?.code === "22P02") return null;
  if (error) throw new Error(`Gagal memuat pesanan: ${error.message}`);
  return data;
}

/** Filtered by owner on top of RLS, because admins can read everyone's orders. */
export async function getMyOrders(userId: string): Promise<OrderWithItems[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*, spare_parts(*))")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Gagal memuat pesanan: ${error.message}`);
  return data;
}
