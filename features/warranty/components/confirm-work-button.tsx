"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { actionLinkStyles } from "@/components/ui/text-link";
import { confirmWorkProof, type WarrantyFormState } from "@/features/warranty/actions";
import type { WorkKind } from "@/features/warranty/lib/work-proof-input";

/** The customer's one decision: the work is done and as shown. It issues the warranty and releases the escrow. */
export function ConfirmWorkButton({ kind, targetId }: { kind: WorkKind; targetId: string }) {
  const [state, formAction, pending] = useActionState<WarrantyFormState, FormData>(confirmWorkProof, {});

  if (state.warrantyId) {
    return (
      <div className="flex flex-col gap-1" role="status">
        <p className="text-sm text-success">{state.saved}</p>
        <Link href={`/account/warranties/${state.warrantyId}`} className={actionLinkStyles}>
          Lihat kartu garansi
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-start gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="targetId" value={targetId} />
      <Button type="submit" disabled={pending}>
        {pending ? "Memproses…" : "Konfirmasi Selesai & Terbitkan Garansi"}
      </Button>
      <p role="alert" className="text-sm text-danger empty:hidden">
        {state.error}
      </p>
    </form>
  );
}
