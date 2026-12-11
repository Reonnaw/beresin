"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button, buttonStyles } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { type AuthFormState, updatePassword } from "@/features/auth/actions";
import { PasswordInput } from "@/features/auth/components/password-input";
import { MIN_PASSWORD_LENGTH } from "@/features/auth/lib/validation";

type ResetPasswordFormProps = {
  email: string;
  /** Dashboard to continue to afterwards. */
  homePath: string;
};

export function ResetPasswordForm({ email, homePath }: ResetPasswordFormProps) {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(updatePassword, {});

  if (state.message) {
    return (
      <div className="flex flex-col items-start gap-6">
        <p role="status">{state.message}</p>
        <Link href={homePath} className={buttonStyles()}>
          Buka akun
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <p className="text-sm break-words text-muted">Untuk akun {email}</p>
      <Field
        id="password"
        label="Kata sandi baru"
        hint={`Minimal ${MIN_PASSWORD_LENGTH} karakter.`}
        error={state.fieldErrors?.password}
      >
        <PasswordInput
          autoComplete="new-password"
          aria-invalid={state.fieldErrors?.password ? true : undefined}
          aria-describedby="password-message"
        />
      </Field>
      <p className="text-sm text-danger empty:hidden" aria-live="polite">
        {state.error}
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Menyimpan…" : "Simpan kata sandi"}
      </Button>
    </form>
  );
}
