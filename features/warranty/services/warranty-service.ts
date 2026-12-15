import "server-only";

import { maskName } from "@/features/warranty/lib/public-warranty";
import { isVideoPath } from "@/features/warranty/lib/work-proof-input";
import { createClient } from "@/lib/supabase/server";
import type { ServiceBooking, Warranty, WorkProof } from "@/types/domain";

export const PROOF_BUCKET = "work-proofs";

const LIST_LIMIT = 100;

/** The proof of one ticket or order. RLS lets the customer, the technician and admins read it, nobody else. */
export async function getWorkProof(kind: "booking" | "order", targetId: string): Promise<WorkProof | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("work_proofs")
    .select("*")
    .eq(kind === "booking" ? "booking_id" : "order_id", targetId)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat bukti kerja: ${error.message}`);
  return data;
}

export type ProofMedia = { path: string; url: string; video: boolean };

/** Short-lived links to the private proof files. A file that cannot be signed is left out. */
export async function getProofMedia(paths: readonly string[]): Promise<ProofMedia[]> {
  if (paths.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase.storage.from(PROOF_BUCKET).createSignedUrls([...paths], 600);
  const urls = new Map((data ?? []).flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])));
  return paths.flatMap((path) => {
    const url = urls.get(path);
    return url ? [{ path, url, video: isVideoPath(path) }] : [];
  });
}

export type WarrantyWithOwner = Warranty & { customer: { full_name: string | null } | null };

/** One warranty. Visible to its customer, its technician and admins; anybody else gets null. */
export async function getWarranty(id: string): Promise<WarrantyWithOwner | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("warranties")
    .select("*, customer:profiles!warranties_customer_id_fkey(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat garansi: ${error.message}`);
  return data;
}

/** The anonymised view anyone with the link may see, reduced to initials for the card shown inside the account. */
export async function getPublicWarrantyInitials(id: string): Promise<{ customer: string | null; technician: string | null }> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_public_warranty", { p_warranty_id: id });
  const payload = data && typeof data === "object" && !Array.isArray(data) ? data : {};
  const read = (key: string) => (typeof payload[key] === "string" ? (payload[key] as string) : null);
  // The public payload names the technician; this view only ever shows initials.
  return { customer: maskName(read("customer_initials")), technician: maskName(read("technician_name")) };
}

/** Filtered by owner on top of RLS, because admins can read every warranty. */
export async function getMyWarranties(userId: string): Promise<Warranty[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("warranties")
    .select("*")
    .eq("customer_id", userId)
    .order("issued_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat garansi: ${error.message}`);
  return data;
}

export async function getTechnicianWarranties(technicianId: string): Promise<Warranty[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("warranties")
    .select("*")
    .eq("technician_id", technicianId)
    .order("issued_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat garansi: ${error.message}`);
  return data;
}

/** warranty id by ticket id, for the tickets the customer already confirmed. */
export async function getWarrantyIdsByBooking(bookingIds: readonly string[]): Promise<Map<string, string>> {
  if (bookingIds.length === 0) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase.from("warranties").select("id, booking_id").in("booking_id", [...bookingIds]);
  if (error) throw new Error(`Gagal memuat garansi: ${error.message}`);
  return new Map(data.flatMap((row) => (row.booking_id ? [[row.booking_id, row.id] as const] : [])));
}

export async function getWarrantyIdByOrder(orderId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("warranties").select("id").eq("order_id", orderId).maybeSingle();
  if (error) throw new Error(`Gagal memuat garansi: ${error.message}`);
  return data?.id ?? null;
}

/** The tickets handed to this technician, newest first. RLS already limits it to theirs; the filter says so. */
export async function getTechnicianTickets(technicianId: string): Promise<ServiceBooking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_bookings")
    .select("*")
    .eq("technician_id", technicianId)
    .neq("status", "cancelled")
    .order("scheduled_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat tiket: ${error.message}`);
  return data;
}

export async function getTechnicianTicket(technicianId: string, id: string): Promise<ServiceBooking | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_bookings")
    .select("*")
    .eq("id", id)
    .eq("technician_id", technicianId)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat tiket: ${error.message}`);
  return data;
}
