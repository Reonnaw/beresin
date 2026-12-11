"use server";

import { refresh } from "next/cache";

import { parseProfile } from "@/features/account/lib/profile";
import { getCurrentUser } from "@/features/auth/services/auth-service";
import { createClient } from "@/lib/supabase/server";

export type ProfileFormState = { error?: string; saved?: boolean };

export async function updateProfile(_: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const input = parseProfile(formData.get("full_name"), formData.get("phone"));
  if ("error" in input) return input;

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(input).eq("id", user.id);
  if (error) return { error: "Data gagal disimpan. Coba lagi." };
  refresh();
  return { saved: true };
}
