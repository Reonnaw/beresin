import type { Metadata } from "next";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { AccountDashboard } from "@/features/account/components/account-dashboard";

export const metadata: Metadata = { title: "Akun Saya" };

export default function AccountPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-5 py-10">
      <Suspense fallback={<LoadingText>Memuat pesanan dan tiketmu…</LoadingText>}>
        <AccountDashboard />
      </Suspense>
    </main>
  );
}
