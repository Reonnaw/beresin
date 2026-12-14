import type { Metadata } from "next";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { PublicWarrantyView } from "@/features/warranty/components/public-warranty-view";

// A warranty link is an access key held by the owner and whoever they show it to: it stays out of search results.
export const metadata: Metadata = {
  title: "Verifikasi garansi",
  robots: { index: false, follow: false },
};

/** Open to everyone, no login: proxy.ts only refreshes a session and never redirects. */
export default function PublicWarrantyPage(props: PageProps<"/garansi/[uuid]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-8">
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted">Verifikasi keaslian</p>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Kartu garansi digital</h1>
      </div>
      <Suspense fallback={<LoadingText>Memeriksa garansi…</LoadingText>}>
        <PublicWarrantyView params={props.params} />
      </Suspense>
    </main>
  );
}
