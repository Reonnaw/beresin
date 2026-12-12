"use client";

import { Button } from "@/components/ui/button";
import { useWorkbenchStore } from "@/stores/workbench-store";

const PRESETS = [
  { label: "Tertutup", value: 0 },
  { label: "Setengah", value: 0.5 },
  { label: "Terbuka", value: 1 },
] as const;

export function ExplodeControl() {
  const explode = useWorkbenchStore((s) => s.explode);
  const setExplode = useWorkbenchStore((s) => s.setExplode);
  const reset = useWorkbenchStore((s) => s.reset);
  const showLabels = useWorkbenchStore((s) => s.showLabels);
  const toggleLabels = useWorkbenchStore((s) => s.toggleLabels);

  return (
    <section className="flex flex-col gap-3 rounded-sm border border-border p-4">
      <div className="flex items-baseline justify-between">
        <label htmlFor="explode" className="text-sm font-semibold">
          Buka casing
        </label>
        <output htmlFor="explode" className="text-sm text-accent-secondary tabular-nums">
          {Math.round(explode * 100)}%
        </output>
      </div>
      <div role="group" aria-label="Posisi casing" className="grid grid-cols-3 gap-1.5">
        {PRESETS.map((preset) => (
          <Button
            key={preset.label}
            size="sm"
            variant={explode === preset.value ? "primary" : "secondary"}
            aria-pressed={explode === preset.value}
            onClick={() => setExplode(preset.value)}
          >
            {preset.label}
          </Button>
        ))}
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
        Pilih posisi atau geser pelan-pelan untuk melihat tiap bagian keluar dari casing.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={showLabels} onChange={toggleLabels} className="size-4 accent-accent" />
          Tampilkan nama bagian
        </label>
        <Button variant="ghost" size="sm" onClick={reset}>
          Rakit ulang
        </Button>
      </div>
    </section>
  );
}
