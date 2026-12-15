"use server";

import { refresh } from "next/cache";

import { getCurrentUser } from "@/features/auth/services/auth-service";
import { isReviewAction, parseClaimPaths, validateComplaint, validateReviewNotes, type ReviewAction } from "@/features/warranty/lib/claim-input";
import { parseJakartaDateTime } from "@/features/service/lib/schedule";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export type ClaimFormState = { error?: string; saved?: string };

const FAILED = "Perubahan gagal disimpan. Coba lagi.";

/** The database writes P0001 / 42501 messages for the person; anything else stays generic. */
function messageFor(error: { code?: string; message: string }): string {
  return error.code === "P0001" || error.code === "42501" ? error.message : FAILED;
}

/**
 * The warranty's customer files a claim. The photos or videos were already uploaded to the claim-evidence bucket from the
 * browser, under this warranty's folder; this sends their paths and the description. The database checks that the caller
 * owns the warranty, that it is still active and not already claimed, and that every file exists. Filing turns the
 * warranty "claimed" and notifies the technician and the admins in the same transaction.
 */
export async function submitClaim(_: ClaimFormState, formData: FormData): Promise<ClaimFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Silakan masuk terlebih dahulu." };

  const warrantyId = formData.get("warrantyId");
  if (!isUuid(warrantyId)) return { error: "Data tidak valid." };

  const description = String(formData.get("description") ?? "");
  const descriptionError = validateComplaint(description);
  if (descriptionError) return { error: descriptionError };
  const paths = parseClaimPaths(formData.get("paths"), warrantyId);
  if ("error" in paths) return paths;

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_warranty_claim", {
    p_warranty: warrantyId,
    p_description: description.trim(),
    p_evidence: paths,
  });
  if (error) return { error: messageFor(error) };
  refresh();
  return { saved: "Klaim terkirim. Teknisi akan meninjaunya." };
}

const REVIEW_DONE: Record<ReviewAction, string> = {
  review: "Klaim ditandai sedang ditinjau.",
  approve_rework: "Klaim disetujui. Tiket servis ulang gratis sudah dibuat.",
  reject: "Klaim ditolak. Garansi kembali aktif.",
};

/**
 * The warranty's technician or an admin decides a claim. Approving opens a free repeat service ticket for the customer
 * (no quote, so no payment); rejecting needs a reason and returns the warranty to "active". The database enforces who
 * may do it and that the claim is still open.
 */
export async function reviewClaim(_: ClaimFormState, formData: FormData): Promise<ClaimFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Silakan masuk terlebih dahulu." };
  if (user.role !== "technician" && user.role !== "admin") return { error: "Kamu tidak bisa menangani klaim." };

  const claimId = formData.get("claimId");
  const action = formData.get("action");
  if (!isUuid(claimId) || !isReviewAction(action)) return { error: "Data tidak valid." };

  const notes = String(formData.get("notes") ?? "");
  const notesError = validateReviewNotes(action, notes);
  if (notesError) return { error: notesError };

  // The repeat date is optional and only meaningful when approving; empty means "tomorrow".
  let scheduledAt: string | null = null;
  const rawDate = String(formData.get("scheduledAt") ?? "").trim();
  if (action === "approve_rework" && rawDate !== "") {
    const date = parseJakartaDateTime(rawDate);
    if (!date) return { error: "Jadwal servis ulang tidak valid." };
    if (date.getTime() <= Date.now()) return { error: "Jadwal servis ulang harus di masa depan." };
    scheduledAt = date.toISOString();
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_warranty_claim", {
    p_claim: claimId,
    p_action: action,
    p_notes: notes.trim() === "" ? null : notes.trim(),
    p_scheduled_at: scheduledAt,
  });
  if (error) return { error: messageFor(error) };
  refresh();
  return { saved: REVIEW_DONE[action] };
}

/** Marks every unread notification of the signed-in user as read (row level security keeps it to their own). */
export async function markNotificationsRead(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  refresh();
}
