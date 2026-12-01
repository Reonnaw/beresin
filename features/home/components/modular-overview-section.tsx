import Link from "next/link";

import { focusRing } from "@/components/ui/button";
import { scrollMotion } from "@/components/ui/motion";
import { actionLinkStyles } from "@/components/ui/text-link";
import { SectionHeading } from "@/features/home/components/section-heading";
import { HOME_MODULES } from "@/features/home/data/home-content";
import { cn } from "@/lib/cn";
import { MODULE_TYPES } from "@/lib/constants/modules";

/**
 * Every swappable module with its spec, typical failure and where to go next. The heading stays
 * pinned beside the list on wide screens while each row draws its rule and slides in.
 */
export function ModularOverviewSection() {
  return (
    <section
      aria-labelledby="modules-title"
      className="mx-auto grid w-full max-w-7xl gap-8 px-5 py-20 sm:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16"
    >
      <div className="flex h-fit flex-col gap-4 lg:sticky lg:top-24">
        <SectionHeading id="modules-title" title="Tiap bagian bisa dilepas, dicek, dan diganti satu per satu." />
        <p className="max-w-md text-muted">
          Delapan modul, masing-masing dengan spare part sendiri. Yang rusak cukup diganti bagiannya, bukan laptopnya.
        </p>
      </div>
      <ul className="flex flex-col">
        {MODULE_TYPES.map((type) => {
          const part = HOME_MODULES[type];
          return (
            <li key={type} {...scrollMotion("enter", 0.35)} className="relative">
              <span aria-hidden className="draw absolute inset-x-0 top-0 h-px bg-border" />
              <div className="slide-in grid gap-2 py-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:gap-6">
                <h3 className="text-2xl font-bold sm:text-3xl">{part.name}</h3>
                <div className="flex flex-col gap-1 text-sm">
                  <p className="tabular-nums">{part.spec}</p>
                  <p className="text-muted">{part.failure}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2">
                    <Link href={`/spare-parts?module=${type}`} className={actionLinkStyles}>
                      Spare part
                    </Link>
                    <Link
                      href={`/workbench?module=${type}`}
                      className={cn(
                        "text-sm font-semibold text-muted underline-offset-4 hover:text-foreground hover:underline",
                        focusRing,
                      )}
                    >
                      Cek di 3D
                    </Link>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
