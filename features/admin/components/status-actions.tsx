"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import type { AdminFormState } from "@/features/admin/actions";

type StatusActionsProps = {
  id: string;
  /** What the buttons act on, for screen readers: "pesanan 1A2B3C4D". */
  subject: string;
  action: (state: AdminFormState, formData: FormData) => Promise<AdminFormState>;
  options: { status: string; label: string }[];
};

/** One button per allowed next status. Cancelling cannot be undone, so it asks once more in place. */
export function StatusActions({ id, subject, action, options }: StatusActionsProps) {
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(action, {});
  const [confirming, setConfirming] = useState(false);

  return (
    <form action={formAction} className="flex flex-col gap-1.5">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        {confirming ? (
          <>
            <Button type="submit" name="status" value="cancelled" size="sm" disabled={pending} autoFocus>
              Ya, batalkan<span className="sr-only"> {subject}</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
              Tidak jadi
            </Button>
          </>
        ) : (
          options.map(({ status, label }) =>
            status === "cancelled" ? (
              <Button key={status} variant="ghost" size="sm" disabled={pending} onClick={() => setConfirming(true)}>
                {label}
                <span className="sr-only"> {subject}</span>
              </Button>
            ) : (
              <Button key={status} type="submit" name="status" value={status} variant="secondary" size="sm" disabled={pending}>
                {label}
                <span className="sr-only"> {subject}</span>
              </Button>
            ),
          )
        )}
      </div>
      <p className="text-sm text-danger empty:hidden" aria-live="polite">
        {state.error}
      </p>
    </form>
  );
}
