import type { CSSProperties } from "react";

import type { ScrollMode } from "@/lib/scroll-progress";

/** Staggers an .intro or .stagger element: step n starts after step n - 1. */
export function motionStep(step: number): CSSProperties {
  return { "--i": step } as CSSProperties;
}

/** Opts an element into <ScrollProgress>, which writes its --p; `span` tunes enter mode (share of a screen). */
export function scrollMotion(mode: ScrollMode = "enter", span?: number) {
  // ScrollProgress can write --p before React hydrates a streamed section, so that style is expected.
  return { "data-scroll": mode, "data-span": span, suppressHydrationWarning: true };
}
