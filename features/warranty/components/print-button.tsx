"use client";

import { Button } from "@/components/ui/button";

/** Opens the browser's print dialog, which also offers "Save as PDF". globals.css prints only the card. */
export function PrintButton({ label = "Cetak / simpan PDF" }: { label?: string }) {
  return (
    <Button type="button" variant="secondary" size="sm" onClick={() => window.print()}>
      {label}
    </Button>
  );
}
