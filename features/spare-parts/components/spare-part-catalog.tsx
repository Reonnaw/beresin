import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { scrollMotion } from "@/components/ui/motion";
import { actionLinkStyles } from "@/components/ui/text-link";
import { CatalogFilters } from "@/features/spare-parts/components/catalog-filters";
import { SparePartCard } from "@/features/spare-parts/components/spare-part-card";
import { getSpareParts } from "@/features/spare-parts/services/spare-part-service";
import { parseModuleType } from "@/lib/search-params";

export async function SparePartCatalog({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const moduleType = parseModuleType(params.module);
  const parts = await getSpareParts(moduleType);

  return (
    <>
      <CatalogFilters active={moduleType} />
      <p className="text-xs text-muted tabular-nums" aria-live="polite">
        {parts.length} spare part
      </p>
      {parts.length === 0 ? (
        <EmptyState
          action={
            <Link href="/spare-parts" className={actionLinkStyles}>
              Lihat semua spare part
            </Link>
          }
        >
          Tidak ada spare part untuk filter ini.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {parts.map((part, index) => (
            <li key={part.id} {...scrollMotion("enter", 0.3)} className="rise flex">
              <SparePartCard part={part} aboveFold={index < 4} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
