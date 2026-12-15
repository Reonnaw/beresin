"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { inlineLinkStyles } from "@/components/ui/text-link";
import { type AuthFormState, signIn, signInWithGoogle, signUp } from "@/features/auth/actions";
import { PasswordInput } from "@/features/auth/components/password-input";
import type { AuthField } from "@/features/auth/lib/validation";
import { cn } from "@/lib/cn";

type AuthFormProps = {
  mode: "login" | "register";
  next: string;
  initialError?: string;
};

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" disabled={pending}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-4">
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8Z" />
        <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
        <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
      </svg>
      {pending ? "Mengalihkan ke Google…" : "Masuk dengan Google"}
    </Button>
  );
}

export function AuthForm({ mode, next, initialError }: AuthFormProps) {
  const isRegister = mode === "register";
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    isRegister ? signUp : signIn,
    { error: initialError },
  );
  const switchHref = `${isRegister ? "/login" : "/register"}?next=${encodeURIComponent(next)}`;
  const fieldErrors = state.fieldErrors ?? {};

  /** aria props for a control; they point at the message Field renders for `id`. */
  const invalidProps = (id: AuthField, hasHint = false) => ({
    "aria-invalid": fieldErrors[id] ? true : undefined,
    "aria-describedby": fieldErrors[id] || hasHint ? `${id}-message` : undefined,
  });

  return (
    <div className="flex flex-col gap-4">
      {/* A form of its own: Google needs no email or password, and forms cannot nest. */}
      <form action={signInWithGoogle} className="flex flex-col">
        <input type="hidden" name="next" value={next} />
        <GoogleButton />
      </form>
      <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        atau pakai email
      </p>
      {/* noValidate: the server validates, so messages stay in Indonesian instead of the browser's language. */}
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
          <PasswordInput
            autoComplete={isRegister ? "new-password" : "current-password"}
            {...invalidProps("password", isRegister)}
          />
        </Field>

        {!isRegister && (
          <Link href="/forgot-password" className={cn(inlineLinkStyles, "self-start text-sm")}>
            Lupa kata sandi?
          </Link>
        )}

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
    </div>
  );
}
