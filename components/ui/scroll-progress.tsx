"use client";

import { useEffect } from "react";

import { type ScrollMode, scrollProgress } from "@/lib/scroll-progress";

/** Share of the remaining distance covered per frame, so progress glides instead of jumping with each wheel tick. */
const EASE = 0.16;

/**
 * Writes scroll progress as `--p` (0 to 1) onto every `[data-scroll="enter|cover|leave|pin"]`
 * element, with an optional `data-span` for enter, and the smoothed scroll speed as `--v` on <html>.
 * CSS classes in globals.css turn those into motion. It only runs while something is still easing,
 * and never for reduced-motion users, whose elements keep the CSS fallback: fully in place.
 */
export function ScrollProgress() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const root = document.documentElement;
    const eased = new WeakMap<HTMLElement, number>();
    let frame = 0;
    let lastY = window.scrollY;
    let velocity = 0;

    const tick = () => {
      frame = 0;
      const viewport = window.innerHeight;
      const atPageEnd = window.scrollY + viewport >= document.documentElement.scrollHeight - 2;
      velocity += (window.scrollY - lastY - velocity) * 0.2;
      lastY = window.scrollY;
      if (Math.abs(velocity) < 0.05) velocity = 0;
      root.style.setProperty("--v", velocity.toFixed(2));
      let moving = velocity !== 0;

      for (const el of document.querySelectorAll<HTMLElement>("[data-scroll]")) {
        const rect = el.getBoundingClientRect();
        const target = scrollProgress(
          el.dataset.scroll as ScrollMode,
          rect.top,
          rect.height,
          viewport,
          Number(el.dataset.span) || undefined,
          atPageEnd,
        );
        const previous = eased.get(el);
        // New elements jump straight to their position: nothing should animate in on page load.
        let next = previous === undefined ? target : previous + (target - previous) * EASE;
        if (Math.abs(target - next) < 0.001) next = target;
        else moving = true;
        if (next !== previous) {
          eased.set(el, next);
          el.style.setProperty("--p", next.toFixed(4));
        }
      }

      if (moving) frame = requestAnimationFrame(tick);
    };

    const request = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    request();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    // Client navigation and streamed Suspense content add elements without scrolling.
    const observer = new MutationObserver(request);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      observer.disconnect();
    };
  }, []);

  return null;
}
