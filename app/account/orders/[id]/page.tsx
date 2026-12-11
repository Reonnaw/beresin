import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { focusRing } from "@/components/ui/button";
import { LoadingText } from "@/components/ui/loading-text";
import { OrderDetail } from "@/features/checkout/components/order-detail";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Pesanan" };

export default function OrderPage(props: PageProps<"/account/orders/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8">
      <Link href="/account" className={cn("self-start text-sm text-muted hover:text-foreground", focusRing)}>
        ← Kembali ke akun
      </Link>
      <Suspense fallback={<LoadingText>Memuat pesanan…</LoadingText>}>
        <OrderDetail params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
