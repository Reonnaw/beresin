import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { ServiceBooking } from "@/types/domain";

/** Filtered by owner on top of RLS, because admins can read everyone's bookings. */
export async function getMyBookings(userId: string): Promise<ServiceBooking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_bookings")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Gagal memuat booking: ${error.message}`);
  return data;
}
