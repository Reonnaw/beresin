"use client";

import { useSyncExternalStore } from "react";

const EVENTS = ["pointerdown", "pointermove", "touchstart", "wheel", "scroll", "keydown"] as const;

let interacted = false;

function subscribe(notify: () => void) {
  const controller = new AbortController();
  const mark = () => {
    interacted = true;
    controller.abort();
    notify();
  };
  for (const event of EVENTS) window.addEventListener(event, mark, { passive: true, signal: controller.signal });
  return () => controller.abort();
}

// hasBeenActive covers visitors who came here through a link inside the site: that click was the interaction.
const getSnapshot = () => interacted || (navigator.userActivation?.hasBeenActive ?? false);

/** False until the visitor first moves, touches, scrolls or types. For work too heavy to do on page load. */
export function useInteracted(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
