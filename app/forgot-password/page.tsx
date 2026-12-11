import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/features/auth/components/auth-shell";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { firstParam } from "@/lib/search-params";

export const metadata: Metadata = { title: "Lupa kata sandi" };

async function FormWithLinkError({ searchParams }: Pick<PageProps<"/forgot-password">, "searchParams">) {
  const linkFailed = firstParam((await searchParams).error) === "link";
  return (
    <ForgotPasswordForm
      initialError={
        linkFailed
          ? "Link tadi sudah dipakai, kedaluwarsa, atau dibuka di browser lain. Minta link baru dari browser ini."
          : undefined
      }
    />
  );
}

export default function ForgotPasswordPage(props: PageProps<"/forgot-password">) {
  return (
    <AuthShell title="Lupa kata sandi" headline="Buat kata sandi baru, lalu lanjut lagi.">
      <Suspense fallback={<ForgotPasswordForm />}>
        <FormWithLinkError searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}
