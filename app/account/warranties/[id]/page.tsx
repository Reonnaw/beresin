import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { focusRing } from "@/components/ui/button";
import { LoadingText } from "@/components/ui/loading-text";
import { WarrantyDetail } from "@/features/warranty/components/warranty-detail";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Kartu garansi" };

export default function WarrantyPage(props: PageProps<"/account/warranties/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8">
      <Link href="/account" className={cn("self-start text-sm text-muted hover:text-foreground", focusRing)}>
        ← Kembali ke akun
      </Link>
      <h1 className="text-3xl font-extrabold sm:text-4xl">Kartu garansi</h1>
      <Suspense fallback={<LoadingText>Memuat kartu garansi…</LoadingText>}>
        <WarrantyDetail params={props.params} />
      </Suspense>
    </main>
  );
}
