import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Card } from "@/components/ui/card";
import { Eyebrow } from "@/components/ui/eyebrow";
import { LoadingText } from "@/components/ui/loading-text";
import { AuthForm } from "@/features/auth/components/auth-form";
import { getCurrentUser } from "@/features/auth/services/auth-service";
import { safeAuthNextPath } from "@/lib/safe-redirect";
import { firstParam } from "@/lib/search-params";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const COPY = {
  login: { title: "Masuk", description: "Masuk untuk checkout, booking servis, dan melacak tiket." },
  register: { title: "Buat akun", description: "Satu akun untuk pesanan spare part dan tiket servis." },
} as const;

/** Reads searchParams and the session, so it renders behind Suspense. Signed-in users never see the form. */
async function AuthFormWithParams({ mode, searchParams }: { mode: "login" | "register"; searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeAuthNextPath(firstParam(params.next));

  const user = await getCurrentUser();
  if (user) redirect(next);

  const initialError =
    firstParam(params.error) === "confirmation" ? "Link konfirmasi tidak valid atau kedaluwarsa." : undefined;
  return <AuthForm mode={mode} next={next} initialError={initialError} />;
}

/** Shared shell for /login and /register. */
export function AuthPage({ mode, searchParams }: { mode: "login" | "register"; searchParams: SearchParams }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12">
      <Card className="flex flex-col gap-6 p-6">
        <div className="flex flex-col gap-1.5">
          <Eyebrow>Akun Beresin</Eyebrow>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{COPY[mode].title}</h1>
          <p className="text-sm text-muted">{COPY[mode].description}</p>
        </div>
        <Suspense fallback={<LoadingText>Memuat formulir…</LoadingText>}>
          <AuthFormWithParams mode={mode} searchParams={searchParams} />
        </Suspense>
      </Card>
    </main>
  );
}
