"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { Button, focusRing } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { inlineLinkStyles } from "@/components/ui/text-link";
import { type AuthFormState, signIn, signUp } from "@/features/auth/actions";
import type { AuthField } from "@/features/auth/lib/validation";
import { cn } from "@/lib/cn";

type AuthFormProps = {
  mode: "login" | "register";
  next: string;
  initialError?: string;
};

export function AuthForm({ mode, next, initialError }: AuthFormProps) {
  const isRegister = mode === "register";
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    isRegister ? signUp : signIn,
    { error: initialError },
  );
  const [passwordVisible, setPasswordVisible] = useState(false);
  const switchHref = `${isRegister ? "/login" : "/register"}?next=${encodeURIComponent(next)}`;
  const fieldErrors = state.fieldErrors ?? {};

  /** aria props for a control; they point at the message Field renders for `id`. */
  const invalidProps = (id: AuthField, hasHint = false) => ({
    "aria-invalid": fieldErrors[id] ? true : undefined,
    "aria-describedby": fieldErrors[id] || hasHint ? `${id}-message` : undefined,
  });

  return (
    // noValidate: the server validates, so messages stay in Indonesian instead of the browser's language.
    <form action={formAction} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      {isRegister && (
        <Field id="fullName" label="Nama lengkap" error={fieldErrors.fullName}>
          <input
            id="fullName"
            name="fullName"
            autoComplete="name"
            required
            defaultValue={state.values?.fullName}
            className={inputStyles}
            {...invalidProps("fullName")}
          />
        </Field>
      )}
      <Field id="email" label="Email" error={fieldErrors.email}>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.values?.email}
          className={inputStyles}
          {...invalidProps("email")}
        />
      </Field>
      <Field
        id="password"
        label="Kata sandi"
        hint={isRegister ? "Minimal 8 karakter." : undefined}
        error={fieldErrors.password}
      >
        <div className="relative">
          <input
            id="password"
            name="password"
            type={passwordVisible ? "text" : "password"}
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
            className={cn(inputStyles, "pe-28")}
            {...invalidProps("password", isRegister)}
          />
          <button
            type="button"
            aria-controls="password"
            aria-pressed={passwordVisible}
            onClick={() => setPasswordVisible((visible) => !visible)}
            className={cn("absolute inset-y-0 end-0 rounded-sm px-3 text-sm font-medium text-muted hover:text-foreground", focusRing)}
          >
            {passwordVisible ? "Sembunyikan" : "Lihat"}
          </button>
        </div>
      </Field>

      <div aria-live="polite">
        {state.error && <p className="text-sm text-danger">{state.error}</p>}
        {state.message && <p className="text-sm text-success">{state.message}</p>}
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Memproses…" : isRegister ? "Daftar" : "Masuk"}
      </Button>
      <p className="text-sm text-muted">
        {isRegister ? "Sudah punya akun? " : "Belum punya akun? "}
        <Link href={switchHref} className={inlineLinkStyles}>
          {isRegister ? "Masuk" : "Daftar"}
        </Link>
      </p>
    </form>
  );
}
