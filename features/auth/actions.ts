"use server";

import { redirect } from "next/navigation";

import {
  resetRequestErrorMessage,
  signInErrorMessage,
  signUpErrorMessage,
  updatePasswordErrorMessage,
} from "@/features/auth/lib/auth-errors";
import {
  type FieldErrors,
  validateLogin,
  validateNewPassword,
  validateRegister,
  validateResetRequest,
} from "@/features/auth/lib/validation";
import { getCurrentUser } from "@/features/auth/services/auth-service";
import { homePathFor } from "@/lib/constants/roles";
import { requestOrigin } from "@/lib/request-origin";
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

/** The page the visitor came for, or their dashboard when they just opened the login page. */
async function redirectAfterAuth(next: string): Promise<never> {
  if (next !== "/") redirect(next);
  const user = await getCurrentUser();
  redirect(homePathFor(user?.role ?? "customer"));
}

export async function signIn(_: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const { email, password, next } = readForm(formData);
  const values = { email };

  const fieldErrors = validateLogin({ email, password });
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: signInErrorMessage(error), values };

  return redirectAfterAuth(next);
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
  return redirectAfterAuth(next);
}

/** Emails a one-time link. The answer is the same whether or not the address has an account. */
export async function requestPasswordReset(_: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const { email } = readForm(formData);
  const values = { email };

  const fieldErrors = validateResetRequest(email);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const origin = await requestOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: origin ? `${origin}/auth/callback?next=/reset-password` : undefined,
  });
  if (error) {
    console.error(`Link reset kata sandi tidak terkirim: ${error.code ?? error.status}`);
    const message = resetRequestErrorMessage(error);
    if (message) return { error: message, values };
  }
  return {
    message:
      "Kalau email ini terdaftar, linknya sudah dikirim. Buka di browser ini juga. Belum masuk? Cek folder spam, atau coba lagi satu menit lagi.",
    values,
  };
}

/** Sets a new password for the user the emailed link signed in. */
export async function updatePassword(_: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (!(await getCurrentUser())) redirect("/forgot-password?error=link");

  const { password } = readForm(formData);
  const fieldErrors = validateNewPassword(password);
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: updatePasswordErrorMessage(error) };

  // Whoever knew the old password may still be signed in somewhere else.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "others" });
  if (signOutError) console.error(`Sesi lain gagal dikeluarkan: ${signOutError.code ?? signOutError.status}`);
  return {
    message: signOutError
      ? "Kata sandi sudah diganti."
      : "Kata sandi sudah diganti, dan perangkat lain sudah dikeluarkan dari akunmu.",
  };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/** Sends the visitor to Google. The callback goes through /login, which already lands each role on its own home. */
export async function signInWithGoogle(formData: FormData): Promise<never> {
  const next = safeAuthNextPath(formData.get("next"));
  const failed = `/login?error=oauth&next=${encodeURIComponent(next)}`;
  const origin = await requestOrigin();
  if (!origin) redirect(failed);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(`/login?next=${encodeURIComponent(next)}`)}`,
    },
  });
  if (error || !data.url) redirect(failed);
  redirect(data.url);
}
