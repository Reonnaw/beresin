"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { signInErrorMessage, signUpErrorMessage } from "@/features/auth/lib/auth-errors";
import { type FieldErrors, validateLogin, validateRegister } from "@/features/auth/lib/validation";
import { safeAuthNextPath } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/server";

export type AuthFormState = {
  error?: string;
  message?: string;
  fieldErrors?: FieldErrors;
  /** Echoed back because React resets the form after every action. Passwords are never echoed. */
  values?: { fullName?: string; email?: string };
};

function readForm(formData: FormData) {
  return {
    fullName: String(formData.get("fullName") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
    next: safeAuthNextPath(formData.get("next")),
  };
}

/** Origin for the confirmation link; the Origin header is missing on some same-origin requests. */
async function requestOrigin(): Promise<string | undefined> {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  if (origin) return origin;

  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  if (!host) return undefined;
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocol}://${host}`;
}

export async function signIn(_: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const { email, password, next } = readForm(formData);
  const values = { email };

  const fieldErrors = validateLogin({ email, password });
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: signInErrorMessage(error), values };

  redirect(next);
}

export async function signUp(_: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const { fullName, email, password, next } = readForm(formData);
  const values = { fullName, email };

  const fieldErrors = validateRegister({ fullName, email, password });
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const origin = await requestOrigin();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // The handle_new_user trigger copies full_name into public.profiles.
      data: { full_name: fullName },
      emailRedirectTo: origin ? `${origin}/auth/callback?next=${encodeURIComponent(next)}` : undefined,
    },
  });
  if (error) return { error: signUpErrorMessage(error), values };

  // No session means the project requires email confirmation first. For an address that is already
  // registered Supabase also answers without an error, so this message must not reveal which case it is.
  if (!data.session) {
    return {
      message: "Pendaftaran diproses. Cek email kamu untuk link konfirmasi. Jika email ini sudah terdaftar, silakan masuk.",
    };
  }
  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
