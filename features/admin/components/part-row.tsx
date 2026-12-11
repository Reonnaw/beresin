"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { inputStyles } from "@/components/ui/field";
import { type AdminFormState, updatePart } from "@/features/admin/actions";
import { cn } from "@/lib/cn";
import type { SparePart } from "@/types/domain";

type EditablePart = Pick<SparePart, "id" | "name" | "sku" | "price" | "stock" | "is_active">;

/** One part as an inline form: price, stock and whether the catalog shows it. */
export function PartRow({ part }: { part: EditablePart }) {
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(updatePart, {});

  return (
    <form
      // Remounts after a save, so the inputs take the stored values as their new defaults.
      key={`${part.price}-${part.stock}-${part.is_active}`}
      action={formAction}
      className="grid grid-cols-2 items-end gap-x-4 gap-y-3 py-4 md:grid-cols-[minmax(0,1fr)_9rem_6rem_6rem_7rem]"
    >
      <input type="hidden" name="id" value={part.id} />
      <input type="hidden" name="stockBefore" value={part.stock} />
      <div className="col-span-2 flex flex-col gap-0.5 self-center md:col-span-1">
        <span className={cn("font-semibold", !part.is_active && "text-muted")}>{part.name}</span>
        <span className="text-xs text-muted tabular-nums">{part.sku}</span>
      </div>
      <label className="flex flex-col gap-1 text-xs text-muted">
        Harga (Rp)
        <input
          name="price"
          inputMode="numeric"
          pattern="[0-9]+"
          required
          defaultValue={part.price}
          aria-label={`Harga ${part.name}`}
          className={cn(inputStyles, "text-foreground tabular-nums")}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted">
        Stok
        <input
          name="stock"
          inputMode="numeric"
          pattern="[0-9]+"
          required
          defaultValue={part.stock}
          aria-label={`Stok ${part.name}`}
          className={cn(inputStyles, "text-foreground tabular-nums")}
        />
      </label>
      <label className="flex h-10 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={part.is_active} className="size-4 accent-accent" />
        Dijual
      </label>
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Menyimpan…" : "Simpan"}
        <span className="sr-only"> {part.name}</span>
      </Button>
      <p className="col-span-full text-sm empty:hidden" aria-live="polite">
        {state.error ? (
          <span className="text-danger">{state.error}</span>
        ) : (
          state.saved && <span className="text-success">Tersimpan.</span>
        )}
      </p>
    </form>
  );
}
