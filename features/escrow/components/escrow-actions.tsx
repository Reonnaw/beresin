"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { inputStyles } from "@/components/ui/field";
import { type EscrowFormState, refundEscrow, releaseEscrow } from "@/features/escrow/actions";
import type { EscrowActionsAllowed } from "@/features/escrow/lib/escrow-rules";

type EscrowActionsProps = {
  ledgerId: string;
  /** For screen readers: "dana tiket 1A2B3C4D". */
  subject: string;
  allowed: EscrowActionsAllowed;
  /** The technician's share that is still held; a partial release has to stay below it. */
  remaining: number;
};

/** Release and refund buttons for one ledger row. Refund asks once more, because it cancels the order or ticket. */
export function EscrowActions({ ledgerId, subject, allowed, remaining }: EscrowActionsProps) {
  const [releaseState, releaseAction, releasing] = useActionState<EscrowFormState, FormData>(releaseEscrow, {});
  const [refundState, refundAction, refunding] = useActionState<EscrowFormState, FormData>(refundEscrow, {});
  const [confirmingRefund, setConfirmingRefund] = useState(false);
  const busy = releasing || refunding;

  const message = refundState.error ?? releaseState.error;
  const saved = refundState.saved ?? releaseState.saved;

  return (
    <div className="flex flex-col items-start gap-2">
      {allowed.full && (
        <form action={releaseAction}>
          <input type="hidden" name="id" value={ledgerId} />
          <input type="hidden" name="mode" value="full" />
          <Button type="submit" variant="secondary" size="sm" disabled={busy}>
            Rilis penuh<span className="sr-only"> {subject}</span>
          </Button>
        </form>
      )}

      {allowed.partial && (
        <form action={releaseAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={ledgerId} />
          <input type="hidden" name="mode" value="partial" />
          <label htmlFor={`partial-${ledgerId}`} className="sr-only">
            Jumlah rilis sebagian untuk {subject}
          </label>
          <input
            id={`partial-${ledgerId}`}
            name="amount"
            type="number"
            inputMode="numeric"
            min={1}
            max={remaining - 1}
            step={1}
            required
            placeholder="Rp"
            className={`${inputStyles} h-8 w-28 py-0`}
          />
          <Button type="submit" variant="secondary" size="sm" disabled={busy}>
            Rilis sebagian<span className="sr-only"> {subject}</span>
          </Button>
        </form>
      )}

      {allowed.refund && (
        <form action={refundAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={ledgerId} />
          {confirmingRefund ? (
            <>
              <Button type="submit" size="sm" disabled={busy} autoFocus>
                Ya, refund<span className="sr-only"> {subject}</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmingRefund(false)}>
                Tidak jadi
              </Button>
            </>
          ) : (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirmingRefund(true)}>
              Refund<span className="sr-only"> {subject}</span>
            </Button>
          )}
        </form>
      )}

      {allowed.hint && <p className="max-w-56 text-sm text-muted">{allowed.hint}</p>}
      <p className="max-w-56 text-sm text-danger empty:hidden" aria-live="polite">
        {message}
      </p>
      <p className="max-w-56 text-sm text-success empty:hidden" aria-live="polite">
        {message ? null : saved}
      </p>
    </div>
  );
}
