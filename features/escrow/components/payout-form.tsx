"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { type EscrowFormState, recordPayout } from "@/features/escrow/actions";
import { formatRupiah } from "@/lib/format";

type PayoutFormProps = {
  technicians: { id: string; name: string; available: number }[];
};

/** Records a transfer the admin has already made to a technician, with the proof of that transfer. */
export function PayoutForm({ technicians }: PayoutFormProps) {
  const [state, formAction, pending] = useActionState<EscrowFormState, FormData>(recordPayout, {});

  if (technicians.length === 0) {
    return <p className="text-sm text-muted">Belum ada akun teknisi. Ubah role pengguna menjadi technician di Supabase.</p>;
  }

  return (
    <form action={formAction} className="flex max-w-xl flex-col gap-4">
      <Field id="payout-technician" label="Teknisi penerima">
        <select id="payout-technician" name="technicianId" required defaultValue="" className={inputStyles}>
          <option value="" disabled>
            Pilih teknisi
          </option>
          {technicians.map((technician) => (
            <option key={technician.id} value={technician.id}>
              {technician.name} (tersedia {formatRupiah(technician.available)})
            </option>
          ))}
        </select>
      </Field>
      <Field id="payout-amount" label="Jumlah ditransfer (Rp)" hint="Tidak boleh melebihi saldo tersedia teknisi.">
        <input
          id="payout-amount"
          name="amount"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          required
          aria-describedby="payout-amount-message"
          className={inputStyles}
        />
      </Field>
      <Field id="payout-proof" label="Bukti transfer" hint="JPG, PNG, WebP, atau PDF. Maksimal 5 MB.">
        <input
          id="payout-proof"
          name="proof"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          required
          aria-describedby="payout-proof-message"
          className={`${inputStyles} file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-semibold`}
        />
      </Field>
      <Field id="payout-note" label="Catatan (opsional)">
        <input id="payout-note" name="note" maxLength={500} className={inputStyles} />
      </Field>

      <p className="text-sm text-danger empty:hidden" aria-live="polite">
        {state.error}
      </p>
      <p className="text-sm text-success empty:hidden" aria-live="polite">
        {state.error ? null : state.saved}
      </p>
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Menyimpan…" : "Catat pencairan"}
      </Button>
    </form>
  );
}
