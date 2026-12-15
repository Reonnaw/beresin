import "server-only";

import { isVideoPath } from "@/features/warranty/lib/work-proof-input";
import { parsePublicWarranty, type PublicWarranty } from "@/features/warranty/lib/public-warranty";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { AppNotification, WarrantyClaim } from "@/types/domain";

export const CLAIM_BUCKET = "claim-evidence";
const PROOF_BUCKET = "work-proofs";
const LIST_LIMIT = 100;
/** The public page is read by strangers, so its photo links are short-lived. */
const PUBLIC_LINK_SECONDS = 3600;

/** The anonymised warranty anyone with the link may see, or null when there is no such warranty. */
export async function getPublicWarranty(id: string): Promise<PublicWarranty | null> {
  const { data, error } = await createPublicClient().rpc("get_public_warranty", { p_warranty_id: id });
  if (error) throw new Error(`Gagal memuat garansi: ${error.message}`);
  return parsePublicWarranty(data);
}

export type MediaLink = { path: string; url: string; video: boolean };

/**
 * Photos and videos of the finished work, for the public page. The paths come from the database (by warranty id); the
 * links are signed with the service role because the bucket is private and the visitor has no account. A file that
 * cannot be signed is left out.
 */
export async function getPublicProofMedia(warrantyId: string): Promise<MediaLink[]> {
  const { data: paths, error } = await createPublicClient().rpc("get_public_warranty_media", { p_warranty_id: warrantyId });
  if (error) throw new Error(`Gagal memuat bukti kerja: ${error.message}`);
  if (!paths || paths.length === 0) return [];

  const { data } = await createAdminClient().storage.from(PROOF_BUCKET).createSignedUrls(paths, PUBLIC_LINK_SECONDS);
  const urls = new Map((data ?? []).flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])));
  return paths.flatMap((path) => {
    const url = urls.get(path);
    return url ? [{ path, url, video: isVideoPath(path) }] : [];
  });
}

/**
 * The warranty's customer, but only when the signed-in viewer may read the row (its customer, its technician, an admin;
 * row level security decides). Everybody else gets null, so a stranger never learns who the owner is.
 */
export async function getReadableWarrantyOwner(warrantyId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("warranties").select("customer_id").eq("id", warrantyId).maybeSingle();
  return data?.customer_id ?? null;
}

export type ClaimRow = WarrantyClaim & {
  warranty: {
    warranty_code: string;
    device_info: unknown;
    booking_id: string | null;
    order_id: string | null;
    technician_id: string | null;
  } | null;
};

/** The claims this staff member may see: an admin all of them, a technician the ones on their own work (RLS). */
export async function getClaims(): Promise<ClaimRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("warranty_claims")
    .select("*, warranty:warranties(warranty_code, device_info, booking_id, order_id, technician_id)")
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat klaim: ${error.message}`);
  return data;
}

/** Admins only (a technician cannot read customer profiles): name and phone of the claimants. */
export async function getClaimantContacts(ids: readonly string[]): Promise<Map<string, { full_name: string | null; phone: string | null }>> {
  if (ids.length === 0) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id, full_name, phone").in("id", [...ids]);
  if (error) throw new Error(`Gagal memuat pelanggan: ${error.message}`);
  return new Map(data.map((row) => [row.id, { full_name: row.full_name, phone: row.phone }]));
}

/** Short-lived links to claim photos and videos, signed as the signed-in staff member (storage RLS decides). */
export async function getClaimEvidence(paths: readonly string[]): Promise<MediaLink[]> {
  if (paths.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase.storage.from(CLAIM_BUCKET).createSignedUrls([...paths], 600);
  const urls = new Map((data ?? []).flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])));
  return paths.flatMap((path) => {
    const url = urls.get(path);
    return url ? [{ path, url, video: isVideoPath(path) }] : [];
  });
}

/** The newest notifications of the signed-in user (RLS limits the table to their own). */
export async function getNotifications(userId: string): Promise<AppNotification[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`Gagal memuat notifikasi: ${error.message}`);
  return data;
}

/** warranty code by repeat-ticket id, for the customer's own tickets that were opened by an approved claim. */
export async function getReworkCodes(bookingIds: readonly string[]): Promise<Map<string, string>> {
  if (bookingIds.length === 0) return new Map();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("warranty_claims")
    .select("rework_booking_id, warranty:warranties(warranty_code)")
    .in("rework_booking_id", [...bookingIds]);
  if (error) throw new Error(`Gagal memuat klaim: ${error.message}`);
  return new Map(data.flatMap((row) => (row.rework_booking_id && row.warranty ? [[row.rework_booking_id, row.warranty.warranty_code] as const] : [])));
}
