import Link from "next/link";

import { Wordmark } from "@/components/layout/wordmark";
import { focusRing } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export function BrandLink() {
  return (
    <Link href="/" aria-label="Beresin" className={cn("font-display text-xl font-bold sm:text-2xl tracking-tight", focusRing)}>
      <Wordmark />
    </Link>
  );
}
