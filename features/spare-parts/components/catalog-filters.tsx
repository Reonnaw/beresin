import { FilterChip } from "@/components/ui/filter-chip";
import { MODULE_LABELS, MODULE_TYPES } from "@/lib/constants/modules";
import type { ModuleType } from "@/types/domain";

function catalogHref(module?: ModuleType) {
  return module ? `/spare-parts?module=${module}` : "/spare-parts";
}

export function CatalogFilters({ active }: { active?: ModuleType }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Modul">
      <FilterChip href={catalogHref()} active={!active}>
        Semua
      </FilterChip>
      {MODULE_TYPES.map((type) => (
        <FilterChip key={type} href={catalogHref(type)} active={active === type}>
          {MODULE_LABELS[type]}
        </FilterChip>
      ))}
    </div>
  );
}
