"use client";

import { useActionState, useId } from "react";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { reviewClaim, type ClaimFormState } from "@/features/warranty/claim-actions";
import { MAX_REVIEW_NOTES_LENGTH, MIN_REJECTION_LENGTH } from "@/features/warranty/lib/claim-input";
import type { WarrantyClaimStatus } from "@/types/domain";

/**
 * The reviewer's controls for one open claim. Which button was pressed travels as the form's `action`; the database
 * decides who may press it. A rejection needs a reason, because the customer is owed one.
 */
export function ClaimReviewForm({ claimId, status }: { claimId: string; status: WarrantyClaimStatus }) {
  const id = useId();
  const [state, formAction, pending] = useActionState<ClaimFormState, FormData>(reviewClaim, {});

  return (
    <form action={formAction} className="flex flex-col gap-3 border-t border-border pt-4">
      <input type="hidden" name="claimId" value={claimId} />
      <Field
        id={`${id}-notes`}
        label="Catatan untuk pelanggan"
        hint={`Wajib saat menolak (minimal ${MIN_REJECTION_LENGTH} karakter), opsional saat menyetujui.`}
      >
        <textarea id={`${id}-notes`} name="notes" rows={3} maxLength={MAX_REVIEW_NOTES_LENGTH + 200} className={inputStyles} aria-describedby={`${id}-notes-message`} />
      </Field>
      <Field id={`${id}-date`} label="Jadwal servis ulang (opsional)" hint="Kosongkan untuk besok. Waktu WIB.">
        <input id={`${id}-date`} name="scheduledAt" type="datetime-local" className={`${inputStyles} tabular-nums sm:max-w-xs`} aria-describedby={`${id}-date-message`} />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" name="action" value="approve_rework" disabled={pending}>
          Setujui servis ulang
        </Button>
        <Button type="submit" name="action" value="reject" variant="secondary" disabled={pending}>
          Tolak klaim
        </Button>
        {status === "submitted" && (
          <Button type="submit" name="action" value="review" variant="ghost" disabled={pending}>
            Tandai sedang ditinjau
          </Button>
        )}
      </div>
      <p role="alert" className="text-sm text-danger empty:hidden">
        {state.error}
      </p>
      <p role="status" className="text-sm text-success empty:hidden">
        {state.saved}
      </p>
    </form>
  );
}
