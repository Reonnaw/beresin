import type { Metadata } from "next";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { DiagnosticSection } from "@/features/diagnostic/components/diagnostic-section";
import { ExplodeControl } from "@/features/workbench/components/explode-control";
import { ModuleFromUrl } from "@/features/workbench/components/module-from-url";
import { ModuleGuide } from "@/features/workbench/components/module-guide";
import { ModuleList } from "@/features/workbench/components/module-list";
import { WorkbenchCanvas } from "@/features/workbench/components/workbench-canvas";

export const metadata: Metadata = { title: "Workbench" };

export default function WorkbenchPage() {
  return (
    <main className="grid flex-1 lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-[minmax(0,1fr)_360px]">
      <section aria-label="Kanvas 3D laptop modular" className="relative h-[55vh] min-h-[360px] lg:h-full">
        <WorkbenchCanvas />
        <p className="pointer-events-none absolute bottom-3 left-4 text-xs text-muted">
          Seret untuk memutar, scroll untuk zoom, klik bagian untuk detailnya.
        </p>
      </section>
      {/* Search params are request data, so they resolve inside Suspense. */}
      <Suspense>
        <ModuleFromUrl />
      </Suspense>
      <aside className="flex flex-col gap-6 border-t border-border bg-surface p-5 lg:overflow-y-auto lg:border-t-0 lg:border-l">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-bold tracking-tight">Workbench</h1>
          <p className="text-sm text-muted">
            Kenali isi laptopmu sebelum upgrade: buka casingnya, klik tiap bagian, lalu cek gejala kalau ada yang rusak.
          </p>
        </div>
        <ExplodeControl />
        <ModuleGuide />
        <Suspense fallback={<LoadingText>Memuat data diagnostik…</LoadingText>}>
          <DiagnosticSection />
        </Suspense>
        <ModuleList />
      </aside>
    </main>
  );
}
