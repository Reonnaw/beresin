import type { ReactNode } from "react";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";

/** Title and streamed body shared by the admin pages. */
export function AdminPage({ title, loading, children }: { title: string; loading: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-5 py-8">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
      <Suspense fallback={<LoadingText>{loading}</LoadingText>}>{children}</Suspense>
    </main>
  );
}
