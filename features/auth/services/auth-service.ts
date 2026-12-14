import "server-only";

import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/domain";

export type CurrentUser = { id: string; email: string } & Pick<Profile, "full_name" | "phone" | "role">;

/** Deduped per render pass, so the header, the page and requireUser share one round trip. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  // getUser re-validates the token with Supabase Auth; never trust getSession on the server.
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, phone, role")
    .eq("id", data.user.id)
    .maybeSingle();
  // Without a readable profile the account keeps working with the least privileged role.
  if (error) console.error(`Profil tidak dimuat: ${error.message}`);
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    ...(profile ?? { full_name: null, phone: null, role: "customer" }),
  };
});

/** Sends guests to login and brings them back to `returnTo` afterwards. */
export async function requireUser(returnTo: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return user;
}

/** For the technician dashboard. Everyone else gets a 404, so it does not announce itself. */
export async function requireTechnician(returnTo: string): Promise<CurrentUser> {
  const user = await requireUser(returnTo);
  if (user.role !== "technician") notFound();
  return user;
}

/** For every admin page and action. Customers get a 404, so the admin area does not announce itself. */
export async function requireAdmin(returnTo: string): Promise<CurrentUser> {
  const user = await requireUser(returnTo);
  if (user.role !== "admin") notFound();
  return user;
}
