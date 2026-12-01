/**
 * How an element's scroll progress is measured, from 0 to 1:
 * - enter: its top travels from the viewport's bottom edge up by `span` of a screen, or the page
 *          reaches its end with the element on screen (content near the bottom could never travel that far)
 * - cover: its whole pass, from top touching the bottom edge to bottom leaving the top edge
 * - leave: its top travels from the viewport's top edge up by its own height
 * - pin:   a tall section with a sticky child, from its top reaching the top edge to its bottom reaching the bottom edge
 */
export type ScrollMode = "enter" | "cover" | "leave" | "pin";

export function scrollProgress(
  mode: ScrollMode,
  top: number,
  height: number,
  viewport: number,
  span = 0.45,
  atPageEnd = false,
) {
  if (mode === "enter" && atPageEnd && top < viewport) return 1;
  const raw =
    mode === "cover"
      ? (viewport - top) / (viewport + height)
      : mode === "leave"
        ? -top / Math.max(height, 1)
        : mode === "pin"
          ? -top / Math.max(height - viewport, 1)
          : (viewport - top) / (viewport * span);
  return Math.min(1, Math.max(0, raw));
}
