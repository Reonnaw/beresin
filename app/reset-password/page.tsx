import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoadingText } from "@/components/ui/loading-text";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { getCurrentUser } from "@/features/auth/services/auth-service";
import { homePathFor } from "@/lib/constants/roles";

export const metadata: Metadata = { title: "Kata sandi baru" };

/** The link in the email signs the user in first, so no session means the link did not work. */
async function SignedInForm() {
  const user = await getCurrentUser();
  if (!user) redirect("/forgot-password?error=link");
  return <ResetPasswordForm email={user.email} homePath={homePathFor(user.role)} />;
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Kata sandi baru" headline="Buat kata sandi baru, lalu lanjut lagi.">
      <Suspense fallback={<LoadingText>Memeriksa link…</LoadingText>}>
        <SignedInForm />
      </Suspense>
    </AuthShell>
  );
}
