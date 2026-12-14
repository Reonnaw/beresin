import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { focusRing } from "@/components/ui/button";
import { LoadingText } from "@/components/ui/loading-text";
import { TechnicianTicket } from "@/features/warranty/components/technician-ticket";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Tiket · Teknisi" };

export default function TechnicianTicketPage(props: PageProps<"/technician/tickets/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8">
      <Link href="/technician" className={cn("self-start text-sm text-muted hover:text-foreground", focusRing)}>
        ← Kembali ke dashboard
      </Link>
      <Suspense fallback={<LoadingText>Memuat tiket…</LoadingText>}>
        <TechnicianTicket params={props.params} />
      </Suspense>
    </main>
  );
}
