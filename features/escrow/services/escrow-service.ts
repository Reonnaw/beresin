import "server-only";

import { type LedgerAmounts, parseBalance, type TechnicianBalance } from "@/features/escrow/lib/balance";
import { createClient } from "@/lib/supabase/server";
import type { EscrowStatus } from "@/types/domain";

export const PAYOUT_BUCKET = "payout-proofs";

// shortcut: each list shows its newest rows only; add paging once a shop passes this many ledger rows.
const LIST_LIMIT = 100;
// PostgREST returns at most 1000 rows per request, which also caps the summary below.
const SUMMARY_LIMIT = 1000;

/** The technician's balance. RLS-style checks live in the function: only the owner or an admin may ask. */
export async function getTechnicianBalance(technicianId: string): Promise<TechnicianBalance> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("technician_balance", { p_technician: technicianId });
  if (error) throw new Error(`Gagal memuat saldo: ${error.message}`);
  return parseBalance(data);
}

/** Filtered by owner on top of RLS, because admins can read every ledger row. */
export async function getTechnicianLedger(technicianId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("escrow_ledger")
    .select("*")
    .eq("technician_id", technicianId)
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat ledger: ${error.message}`);
  return data;
}

export async function getTechnicianMovements(technicianId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("escrow_movements")
    .select("*, escrow_ledger(order_id, booking_id)")
    .eq("technician_id", technicianId)
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat mutasi: ${error.message}`);
  return data;
}

export async function getTechnicianPayouts(technicianId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("technician_payouts")
    .select("*")
    .eq("technician_id", technicianId)
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat pencairan: ${error.message}`);
  return data;
}

/** Short-lived links to private proof files. A path that cannot be signed simply gets no link. */
export async function getProofUrls(paths: readonly (string | null)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(paths.filter((path): path is string => !!path))];
  const urls = new Map<string, string>();
  if (wanted.length === 0) return urls;

  const supabase = await createClient();
  const { data } = await supabase.storage.from(PAYOUT_BUCKET).createSignedUrls(wanted, 300);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

export type AdminLedgerFilter = EscrowStatus | "needs_refund";

export async function getAdminLedger(filter?: AdminLedgerFilter) {
  const supabase = await createClient();
  let query = supabase
    .from("escrow_ledger")
    .select("*, profiles(full_name), orders(status), service_bookings(status)");
  if (filter === "needs_refund") query = query.eq("needs_refund", true);
  else if (filter) query = query.eq("status", filter);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(LIST_LIMIT);
  if (error) throw new Error(`Gagal memuat ledger: ${error.message}`);
  return data;
}

export type AdminLedgerEntry = Awaited<ReturnType<typeof getAdminLedger>>[number];

/** Only the money columns, for the totals. */
export async function getLedgerAmounts(): Promise<LedgerAmounts[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("escrow_ledger")
    .select("status, total_amount, platform_fee, technician_amount, part_amount, technician_released, refunded_amount, needs_refund")
    .limit(SUMMARY_LIMIT);
  if (error) throw new Error(`Gagal memuat ringkasan escrow: ${error.message}`);
  return data;
}

/** Every technician with their balance, for the payout form. */
export async function getTechnicianBalances() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id, full_name").eq("role", "technician").order("full_name");
  if (error) throw new Error(`Gagal memuat teknisi: ${error.message}`);
  return Promise.all(
    data.map(async (technician) => ({ ...technician, balance: await getTechnicianBalance(technician.id) })),
  );
}

export async function getRecentPayouts() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("technician_payouts")
    // Two foreign keys point at profiles (recipient and admin), so the relation has to be named.
    .select("*, profiles!technician_payouts_technician_id_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`Gagal memuat pencairan: ${error.message}`);
  return data;
}
