import "server-only";

import { revenueSince } from "@/features/admin/lib/revenue";
import { createClient } from "@/lib/supabase/server";
import type { BookingStatus, OrderStatus, SiteReview, SparePart } from "@/types/domain";

// shortcut: each list shows its newest rows only; add paging once a shop passes this many open rows.
const LIST_LIMIT = 100;

/** RLS lets only admins read other people's rows; pages also call requireAdmin first. */
export async function getAdminOrders(status?: OrderStatus | readonly OrderStatus[]) {
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("*, profiles(full_name, phone), order_items(id, quantity, spare_parts(name))");
  if (Array.isArray(status)) query = query.in("status", status);
  else if (status) query = query.eq("status", status as OrderStatus);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat pesanan: ${error.message}`);
  return data;
}

export async function getAdminBookings(status?: BookingStatus) {
  const supabase = await createClient();
  let query = supabase
    .from("service_bookings")
    // Bookings point at profiles twice (customer and technician), so the relation has to be named.
    .select(
      "*, profiles!service_bookings_user_id_fkey(full_name, phone), technician:profiles!service_bookings_technician_id_fkey(full_name)",
    );
  if (status) query = query.eq("status", status);
  const { data, error } = await query.order("scheduled_at", { ascending: false }).limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat booking: ${error.message}`);
  return data;
}

/** Admins can read every profile, so this is the pick-list for assigning tickets. */
export async function getTechnicians() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, phone")
    .eq("role", "technician")
    .order("full_name");
  if (error) throw new Error(`Gagal memuat teknisi: ${error.message}`);
  return data;
}

/** Every part, hidden ones included, emptiest first. */
export async function getAdminParts(): Promise<SparePart[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("spare_parts").select("*").order("stock").order("name");
  if (error) throw new Error(`Gagal memuat stok: ${error.message}`);
  return data;
}

/** Reviews of the site, hidden ones included. */
export async function getAdminSiteReviews(): Promise<SiteReview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("site_reviews")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat ulasan: ${error.message}`);
  return data;
}

/** Payments kept (not cancelled afterwards) in the last `days` Jakarta days. */
export async function getPayments(now: Date, days: number) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("paid_at, total_amount")
    .gte("paid_at", revenueSince(now, days).toISOString())
    .neq("status", "cancelled");
  if (error) throw new Error(`Gagal memuat pemasukan: ${error.message}`);
  return data;
}

export type AdminOrder = Awaited<ReturnType<typeof getAdminOrders>>[number];
export type AdminBooking = Awaited<ReturnType<typeof getAdminBookings>>[number];
