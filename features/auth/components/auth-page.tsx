import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { motionStep } from "@/components/ui/motion";
import { inlineLinkStyles } from "@/components/ui/text-link";
import { AuthForm } from "@/features/auth/components/auth-form";
import { getCurrentUser } from "@/features/auth/services/auth-service";
import { homePathFor } from "@/lib/constants/roles";
import { safeAuthNextPath } from "@/lib/safe-redirect";
import { firstParam } from "@/lib/search-params";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const COPY = {
  login: {
    title: "Masuk",
    headline: "Lanjut dari pesanan atau tiket terakhirmu.",
  },
  register: {
    title: "Buat akun",
    headline: "Satu akun untuk part dan servis laptopmu.",
  },
} as const;

/** What the account is for, so nobody signs up for something that works without one. */
const ACCOUNT_USES = [
  { name: "Pesanan", detail: "Pantau dari dibayar sampai part dikirim." },
  { name: "Tiket servis", detail: "Jadwal teknisi dan progres pengerjaan." },
] as const;

/** Reads searchParams and the session, so it renders behind Suspense. Signed-in users never see the form. */
async function AuthFormWithParams({ mode, searchParams }: { mode: "login" | "register"; searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeAuthNextPath(firstParam(params.next));

  const user = await getCurrentUser();
  if (user) redirect(next === "/" ? homePathFor(user.role) : next);

  const initialError =
    firstParam(params.error) === "confirmation" ? "Link konfirmasi tidak valid atau kedaluwarsa." : undefined;
  return <AuthForm mode={mode} next={next} initialError={initialError} />;
}

/** Shared shell for /login and /register: the form first on phones, beside the account's uses from lg. */
export function AuthPage({ mode, searchParams }: { mode: "login" | "register"; searchParams: SearchParams }) {
  return (
    <main className="grid w-full flex-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section className="order-last flex flex-col justify-between gap-12 bg-foreground px-5 py-10 text-background sm:px-10 lg:order-none lg:py-16 xl:px-20">
        <p className="intro max-w-xl font-display text-4xl leading-none font-extrabold tracking-tight text-balance sm:text-6xl">
          {COPY[mode].headline}
        </p>
        <dl className="intro grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]" style={motionStep(1)}>
          {ACCOUNT_USES.map(({ name, detail }) => (
            <div key={name} className="contents">
              <dt className="font-semibold">{name}</dt>
              <dd className="opacity-80 max-sm:-mt-2">{detail}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:py-16 xl:px-20">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <h1 className="text-3xl font-bold sm:text-4xl">{COPY[mode].title}</h1>
          <Suspense fallback={<LoadingText>Memuat formulir…</LoadingText>}>
            <AuthFormWithParams mode={mode} searchParams={searchParams} />
          </Suspense>
          <p className="text-sm text-muted">
            Diagnosis 3D bisa dipakai tanpa akun.{" "}
            <Link href="/workbench" className={inlineLinkStyles}>
              Buka workbench
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
