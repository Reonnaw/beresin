"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";

/** Copies a value (a hash) to the clipboard and says so. Falls back to nothing when the browser refuses. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button type="button" variant="secondary" size="sm" onClick={copy} aria-label={`Salin ${label}`}>
      <span aria-live="polite">{copied ? "Tersalin" : "Salin"}</span>
    </Button>
  );
}
