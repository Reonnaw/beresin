"use server";

import { refresh } from "next/cache";

import { MAX_PROOF_BYTES, sniffProofType } from "@/features/escrow/lib/proof-file";
import { parsePayoutInput } from "@/features/escrow/lib/payout-input";
import { PAYOUT_BUCKET } from "@/features/escrow/services/escrow-service";
import { requireAdmin } from "@/features/auth/services/auth-service";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export type EscrowFormState = { error?: string; saved?: string };

const FAILED = "Perubahan gagal disimpan. Coba lagi.";
const MAX_NOTE_LENGTH = 500;

/** The database writes P0001 / 42501 messages for the admin; anything else stays generic. */
function messageFor(error: { code?: string; message: string }): string {
  return error.code === "P0001" || error.code === "42501" ? error.message : FAILED;
}

function readNote(formData: FormData): string | null | { error: string } {
  const note = String(formData.get("note") ?? "").trim();
  if (note.length > MAX_NOTE_LENGTH) return { error: `Catatan maksimal ${MAX_NOTE_LENGTH} karakter.` };
  return note || null;
}

export async function releaseEscrow(_: EscrowFormState, formData: FormData): Promise<EscrowFormState> {
  await requireAdmin("/admin/escrow");
  const ledgerId = formData.get("id");
  const mode = formData.get("mode");
  if (!isUuid(ledgerId) || (mode !== "partial" && mode !== "full")) return { error: "Data tidak valid." };

  let amount: number | undefined;
  if (mode === "partial") {
    const raw = String(formData.get("amount") ?? "").trim();
    if (!/^\d{1,10}$/.test(raw) || Number(raw) < 1) return { error: "Isi jumlah rilis dalam rupiah bulat." };
    amount = Number(raw);
  }
  const note = readNote(formData);
  if (typeof note === "object" && note !== null) return note;

  const supabase = await createClient();
  const { error } = await supabase.rpc("release_escrow", {
    p_ledger: ledgerId,
    p_mode: mode,
    p_amount: amount,
    p_note: note ?? undefined,
  });
  if (error) return { error: messageFor(error) };
  refresh();
  return { saved: mode === "full" ? "Dana dirilis penuh." : "Dana dirilis sebagian." };
}

export async function refundEscrow(_: EscrowFormState, formData: FormData): Promise<EscrowFormState> {
  await requireAdmin("/admin/escrow");
  const ledgerId = formData.get("id");
  if (!isUuid(ledgerId)) return { error: "Data tidak valid." };
  const note = readNote(formData);
  if (typeof note === "object" && note !== null) return note;

  const supabase = await createClient();
  const { error } = await supabase.rpc("refund_escrow", { p_ledger: ledgerId, p_note: note ?? undefined });
  if (error) return { error: messageFor(error) };
  refresh();
  return { saved: "Refund dicatat. Kembalikan dananya lewat dashboard Midtrans." };
}

/** Records a transfer the admin already made: the proof is uploaded first, then the payout is booked. */
export async function recordPayout(_: EscrowFormState, formData: FormData): Promise<EscrowFormState> {
  await requireAdmin("/admin/escrow");
  const input = parsePayoutInput(formData);
  if ("error" in input) return input;

  const file = formData.get("proof");
  if (!(file instanceof File) || file.size === 0) return { error: "Unggah bukti transfer (gambar atau PDF)." };
  if (file.size > MAX_PROOF_BYTES) return { error: "Bukti transfer maksimal 5 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffProofType(bytes);
  if (!type) return { error: "Bukti harus berupa JPG, PNG, WebP, atau PDF." };

  const supabase = await createClient();
  // Under the technician's folder, so they can open their own proofs. A random name keeps it unguessable.
  const path = `${input.technicianId}/${crypto.randomUUID()}.${type.ext}`;
  const { error: uploadError } = await supabase.storage
    .from(PAYOUT_BUCKET)
    .upload(path, bytes, { contentType: type.mime, upsert: false });
  if (uploadError) return { error: "Bukti transfer gagal diunggah. Coba lagi." };

  const { error } = await supabase.rpc("record_technician_payout", {
    p_technician: input.technicianId,
    p_amount: input.amount,
    p_proof_url: path,
    p_note: input.note ?? undefined,
  });
  if (error) {
    // The payout was refused (balance changed, wrong recipient): do not leave an orphan file behind.
    await supabase.storage.from(PAYOUT_BUCKET).remove([path]);
    return { error: messageFor(error) };
  }
  refresh();
  return { saved: "Pencairan dicatat." };
}
