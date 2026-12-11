"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { inlineLinkStyles } from "@/components/ui/text-link";
import { type AuthFormState, requestPasswordReset } from "@/features/auth/actions";

export function ForgotPasswordForm({ initialError }: { initialError?: string }) {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(requestPasswordReset, {
    error: initialError,
  });

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <Field
        id="email"
        label="Email"
        hint="Kami kirim link untuk membuat kata sandi baru."
        error={state.fieldErrors?.email}
      >
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email}
          aria-invalid={state.fieldErrors?.email ? true : undefined}
          aria-describedby="email-message"
          className={inputStyles}
        />
      </Field>

      <div aria-live="polite">
        {state.error && <p className="text-sm text-danger">{state.error}</p>}
        {state.message && <p className="text-sm text-success">{state.message}</p>}
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Mengirim…" : "Kirim link"}
      </Button>
      <p className="text-sm text-muted">
        Sudah ingat?{" "}
        <Link href="/login" className={inlineLinkStyles}>
          Masuk
        </Link>
      </p>
    </form>
  );
}
