import { isUuid } from "@/lib/uuid";

const MAX_NOTE_LENGTH = 500;
// Same ceiling as an integer column; no single payout comes close.
const MAX_AMOUNT = 2_000_000_000;

export type PayoutInput = { technicianId: string; amount: number; note: string | null };

/** The text fields of the payout form. The proof file is checked separately, from its bytes. */
export function parsePayoutInput(formData: FormData): PayoutInput | { error: string } {
  const technicianId = formData.get("technicianId");
  if (!isUuid(technicianId)) return { error: "Pilih teknisi penerima." };

  const rawAmount = String(formData.get("amount") ?? "").trim();
  if (!/^\d{1,10}$/.test(rawAmount)) return { error: "Jumlah harus berupa angka rupiah bulat, tanpa titik atau koma." };
  const amount = Number(rawAmount);
  if (amount < 1 || amount > MAX_AMOUNT) return { error: "Jumlah pencairan tidak valid." };

  const note = String(formData.get("note") ?? "").trim();
  if (note.length > MAX_NOTE_LENGTH) return { error: `Catatan maksimal ${MAX_NOTE_LENGTH} karakter.` };

  return { technicianId, amount, note: note || null };
}
