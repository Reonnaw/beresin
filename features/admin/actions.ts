"use server";

import { refresh, updateTag } from "next/cache";

import { parsePartInput } from "@/features/admin/lib/part-input";
import { BOOKING_FLOW, ORDER_FLOW, statusesBefore } from "@/features/admin/lib/status-flow";
import { requireAdmin } from "@/features/auth/services/auth-service";
import { SITE_REVIEWS_TAG } from "@/features/reviews/services/site-review-service";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";
import type { BookingStatus, OrderStatus } from "@/types/domain";

export type AdminFormState = { error?: string; saved?: boolean };

const MOVED = "Data ini baru saja berubah. Muat ulang halaman untuk melihat yang terbaru.";
const FAILED = "Perubahan gagal disimpan. Coba lagi.";

export async function updateOrderStatus(_: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin("/admin/orders");
  const id = formData.get("id");
  const status = formData.get("status") as OrderStatus;
  const from = statusesBefore(ORDER_FLOW, status);
  if (!isUuid(id) || from.length === 0) return { error: "Status tidak valid." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("orders").update({ status }).eq("id", id).in("status", from).select("id");
  if (error) return { error: error.code === "P0001" ? error.message : FAILED };
  refresh();
  return data.length === 0 ? { error: MOVED } : { saved: true };
}

export async function updateBookingStatus(_: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin("/admin/bookings");
  const id = formData.get("id");
  const status = formData.get("status") as BookingStatus;
  const from = statusesBefore(BOOKING_FLOW, status);
  if (!isUuid(id) || from.length === 0) return { error: "Status tidak valid." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_bookings")
    .update({ status })
    .eq("id", id)
    .in("status", from)
    .select("id");
  // P0001 carries the database's own explanation, e.g. a ticket that must be paid before work starts.
  if (error) return { error: error.code === "P0001" ? error.message : FAILED };
  refresh();
  return data.length === 0 ? { error: MOVED } : { saved: true };
}

export async function assignTechnician(_: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin("/admin/bookings");
  const id = formData.get("id");
  const raw = String(formData.get("technicianId") ?? "");
  const technicianId = raw === "" ? null : raw;
  if (!isUuid(id) || (technicianId !== null && !isUuid(technicianId))) return { error: "Data tidak valid." };

  const supabase = await createClient();
  // Only before payment starts; the database trigger also checks that the person really is a technician.
  const { data, error } = await supabase
    .from("service_bookings")
    .update({ technician_id: technicianId })
    .eq("id", id)
    .in("status", ["pending", "confirmed"])
    .select("id");
  if (error) return { error: error.code === "P0001" ? error.message : FAILED };
  refresh();
  return data.length === 0 ? { error: MOVED } : { saved: true };
}

export async function updatePart(_: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin("/admin/parts");
  const id = formData.get("id");
  const input = parsePartInput(formData);
  if (!isUuid(id)) return { error: "Spare part tidak valid." };
  if ("error" in input) return input;

  const { stockBefore, ...values } = input;
  const supabase = await createClient();
  // Matching the stock the admin saw keeps a checkout in between from being overwritten.
  const { data, error } = await supabase
    .from("spare_parts")
    .update(values)
    .eq("id", id)
    .eq("stock", stockBefore)
    .select("id");
  if (error) return { error: FAILED };
  refresh();
  return data.length === 0 ? { error: MOVED } : { saved: true };
}

export async function setSiteReviewHidden(_: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin("/admin/reviews");
  const id = formData.get("id");
  if (!isUuid(id)) return { error: "Ulasan tidak valid." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_site_review_hidden", {
    review: id,
    hidden: formData.get("status") === "hidden",
  });
  if (error) return { error: FAILED };
  updateTag(SITE_REVIEWS_TAG);
  refresh();
  return { saved: true };
}
