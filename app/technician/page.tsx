import type { Metadata } from "next";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { TechnicianDashboard } from "@/features/escrow/components/technician-dashboard";

export const metadata: Metadata = { title: "Dashboard Teknisi" };

export default function TechnicianPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-5 py-10">
      <Suspense fallback={<LoadingText>Memuat saldo dan mutasi…</LoadingText>}>
        <TechnicianDashboard />
      </Suspense>
    </main>
  );
}
