import type { CSSProperties } from "react";

import { scrollMotion } from "@/components/ui/motion";
import { HOME_MODULES } from "@/features/home/data/home-content";

const NAMES = Object.values(HOME_MODULES).map((part) => part.name);

/** One row, repeated so it still spans the band at the far end of its slide. */
function TickerRow({ dir }: { dir: 1 | -1 }) {
  return (
    <div className="ticker flex w-max gap-10 whitespace-nowrap" style={{ "--dir": dir } as CSSProperties}>
      {[0, 1, 2].flatMap((copy) =>
        NAMES.map((name) => (
          <span key={`${copy}-${name}`} className="flex items-center gap-10">
            <span className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{name}</span>
            <span className="size-3 rounded-full bg-accent" />
          </span>
        )),
      )}
    </div>
  );
}

/**
 * Inverted band of every module name, two rows sliding opposite ways as it crosses the screen
 * and leaning with scroll speed. Decorative: the module grid right after it lists the same parts.
 */
export function ModuleTicker() {
  return (
    <div
      {...scrollMotion("cover")}
      aria-hidden
      className="grid gap-3 overflow-hidden border-b border-border bg-foreground py-6 text-background"
    >
      <TickerRow dir={-1} />
      <TickerRow dir={1} />
    </div>
  );
}
