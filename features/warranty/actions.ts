"use server";

import { refresh } from "next/cache";

import { getCurrentUser } from "@/features/auth/services/auth-service";
import { isWorkKind, parseProofPaths, validateNotes } from "@/features/warranty/lib/work-proof-input";
import { anchorWarranty } from "@/lib/blockchain/warranty-anchor";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export type WarrantyFormState = { error?: string; saved?: string; warrantyId?: string };

const FAILED = "Perubahan gagal disimpan. Coba lagi.";

/** The database writes P0001 / 42501 messages for the person; anything else stays generic. */
function messageFor(error: { code?: string; message: string }): string {
  return error.code === "P0001" || error.code === "42501" ? error.message : FAILED;
}

/**
 * Technician (own ticket) or admin (any ticket, and delivery proof for orders). The files were already uploaded to the
 * work-proofs bucket from the browser, under this job's folder; this sends their paths and the notes. The database
 * checks who may submit, that the job is in the right state, and that every file exists.
 */
export async function submitWorkProof(_: WarrantyFormState, formData: FormData): Promise<WarrantyFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Silakan masuk terlebih dahulu." };
  if (user.role !== "technician" && user.role !== "admin") return { error: "Kamu tidak bisa mengunggah bukti kerja." };

  const kind = formData.get("kind");
  const targetId = formData.get("targetId");
  if (!isWorkKind(kind) || !isUuid(targetId)) return { error: "Data tidak valid." };

  const notes = String(formData.get("notes") ?? "");
  const notesError = validateNotes(notes);
  if (notesError) return { error: notesError };
  const paths = parseProofPaths(formData.get("paths"), kind, targetId);
  if ("error" in paths) return paths;

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_work_proof", {
    p_kind: kind,
    p_target: targetId,
    p_media: paths,
    p_notes: notes.trim(),
  });
  if (error) return { error: messageFor(error) };
  refresh();
  return { saved: "Bukti kerja terkirim. Pelanggan diminta mengonfirmasi." };
}

/**
 * The customer's confirmation. One database transaction completes the job, issues the warranty (with its SHA-256
 * proof hash), queues it for the blockchain, and releases the escrow. Anchoring runs right after, outside that
 * transaction: if it fails the warranty is already valid and simply shows "Pencatatan gagal".
 */
export async function confirmWorkProof(_: WarrantyFormState, formData: FormData): Promise<WarrantyFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Silakan masuk terlebih dahulu." };

  const kind = formData.get("kind");
  const targetId = formData.get("targetId");
  if (!isWorkKind(kind) || !isUuid(targetId)) return { error: "Data tidak valid." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("confirm_work_proof", { p_kind: kind, p_target: targetId });
  if (error) return { error: messageFor(error) };

  await anchorWarranty(data);
  refresh();
  return { saved: "Terima kasih. Garansi sudah diterbitkan.", warrantyId: data };
}
