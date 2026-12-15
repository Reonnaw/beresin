import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { inlineLinkStyles } from "@/components/ui/text-link";
import { AuthForm } from "@/features/auth/components/auth-form";
import { AuthShell } from "@/features/auth/components/auth-shell";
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

// A Map, so ?error=constructor finds nothing instead of an Object prototype member.
const AUTH_ERRORS = new Map([
  ["confirmation", "Link konfirmasi tidak valid atau kedaluwarsa."],
  ["oauth", "Masuk dengan Google gagal atau dibatalkan. Coba lagi, atau pakai email."],
]);

/** Reads searchParams and the session, so it renders behind Suspense. Signed-in users never see the form. */
async function AuthFormWithParams({ mode, searchParams }: { mode: "login" | "register"; searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeAuthNextPath(firstParam(params.next));

  const user = await getCurrentUser();
  if (user) redirect(next === "/" ? homePathFor(user.role) : next);

  const initialError = AUTH_ERRORS.get(firstParam(params.error) ?? "");
  return <AuthForm mode={mode} next={next} initialError={initialError} />;
}

export function AuthPage({ mode, searchParams }: { mode: "login" | "register"; searchParams: SearchParams }) {
  return (
    <AuthShell {...COPY[mode]}>
      <Suspense fallback={<LoadingText>Memuat formulir…</LoadingText>}>
        <AuthFormWithParams mode={mode} searchParams={searchParams} />
      </Suspense>
      <p className="text-sm text-muted">
        Diagnosis 3D bisa dipakai tanpa akun.{" "}
        <Link href="/workbench" className={inlineLinkStyles}>
          Buka workbench
        </Link>
      </p>
    </AuthShell>
  );
}
