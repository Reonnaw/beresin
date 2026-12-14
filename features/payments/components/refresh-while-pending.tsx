"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Coming back from the hosted payment page, the webhook may land a moment after the browser does.
 * Re-reads the server page a few times so the new status shows up without a manual reload.
 */
export function RefreshWhilePending({ times = 10, everyMs = 3000 }: { times?: number; everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      router.refresh();
      if (count >= times) window.clearInterval(timer);
    }, everyMs);
    return () => window.clearInterval(timer);
  }, [router, times, everyMs]);
  return null;
}
