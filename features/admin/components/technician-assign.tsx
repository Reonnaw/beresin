"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { inputStyles } from "@/components/ui/field";
import { type AdminFormState, assignTechnician } from "@/features/admin/actions";

type TechnicianAssignProps = {
  bookingId: string;
  /** For screen readers: "tiket 1A2B3C4D". */
  subject: string;
  current: string | null;
  technicians: { id: string; full_name: string | null }[];
};

/** Picks who handles a ticket. Only offered while it is unpaid; the database also refuses a change after that. */
export function TechnicianAssign({ bookingId, subject, current, technicians }: TechnicianAssignProps) {
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(assignTechnician, {});

  return (
    <form action={formAction} className="flex flex-col gap-1.5">
      <input type="hidden" name="id" value={bookingId} />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`technician-${bookingId}`} className="sr-only">
          Teknisi untuk {subject}
        </label>
        <select
          id={`technician-${bookingId}`}
          name="technicianId"
          defaultValue={current ?? ""}
          className={`${inputStyles} h-8 w-auto max-w-48 py-0`}
        >
          <option value="">Belum ditugaskan</option>
          {technicians.map((technician) => (
            <option key={technician.id} value={technician.id}>
              {technician.full_name ?? "Tanpa nama"}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary" size="sm" disabled={pending}>
          Tugaskan<span className="sr-only"> {subject}</span>
        </Button>
      </div>
      <p className="text-sm text-danger empty:hidden" aria-live="polite">
        {state.error}
      </p>
      <p className="text-sm text-success empty:hidden" aria-live="polite">
        {state.saved ? "Tersimpan." : null}
      </p>
    </form>
  );
}
