import Link from "next/link";

import { scrollMotion } from "@/components/ui/motion";
import { actionLinkStyles } from "@/components/ui/text-link";
import { SectionHeading } from "@/features/home/components/section-heading";
import { SparePartCard } from "@/features/spare-parts/components/spare-part-card";
import { getTopRatedParts } from "@/features/spare-parts/services/spare-part-service";

/** Parts buyers rated best, then the ones that sell most; hidden when the catalog cannot load. */
export async function RecommendedPartsSection() {
  const parts = await getTopRatedParts();
  if (!parts?.length) return null;

  return (
    <section aria-labelledby="recommended-title" className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-5 py-20 sm:py-28">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
        <SectionHeading id="recommended-title" title="Part pilihan pembeli." />
        <p className="max-w-sm text-muted">
          Diurutkan dari rating pembeli, lalu dari yang paling sering dibeli. Semuanya ada stoknya hari ini.
        </p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {parts.map((part) => (
          <li key={part.id} {...scrollMotion("enter", 0.3)} className="rise flex">
            <SparePartCard part={part} headingLevel="h3" />
          </li>
        ))}
      </ul>
      <Link href="/spare-parts" className={`${actionLinkStyles} self-start`}>
        Lihat semua spare part →
      </Link>
    </section>
  );
}
