"use client";

import { Button } from "@/components/ui/button";
import { useWorkbenchStore } from "@/stores/workbench-store";

export function ExplodeControl() {
  const explode = useWorkbenchStore((s) => s.explode);
  const setExplode = useWorkbenchStore((s) => s.setExplode);
  const reset = useWorkbenchStore((s) => s.reset);
  const showLabels = useWorkbenchStore((s) => s.showLabels);
  const toggleLabels = useWorkbenchStore((s) => s.toggleLabels);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <label htmlFor="explode" className="text-sm font-semibold">
          Exploded view
        </label>
        <output htmlFor="explode" className="text-sm text-accent-secondary tabular-nums">
          {Math.round(explode * 100)}%
        </output>
      </div>
      <input
        id="explode"
        type="range"
        min={0}
        max={100}
        value={Math.round(explode * 100)}
        onChange={(event) => setExplode(Number(event.target.value) / 100)}
        aria-describedby="explode-hint"
        className="w-full accent-accent"
      />
      <p id="explode-hint" className="text-xs text-muted">
        Geser ke kanan untuk membuka casing dan melihat isi laptop.
      </p>
      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={showLabels} onChange={toggleLabels} className="size-4 accent-accent" />
        Tampilkan nama bagian
      </label>
      <Button variant="secondary" size="sm" onClick={reset} className="self-start">
        Rakit ulang
      </Button>
    </section>
  );
}
