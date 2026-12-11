import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { SiteReview } from "@/types/domain";

export const SITE_REVIEWS_TAG = "site-reviews";

/**
 * Visible reviews, newest first, cached so the homepage stays static. Null when they cannot be loaded.
 * shortcut: the average covers the newest 1000 (PostgREST's row limit); aggregate in SQL past that.
 */
export async function getSiteReviews(): Promise<
  Pick<SiteReview, "id" | "author_name" | "rating" | "comment">[] | null
> {
  "use cache";
  cacheTag(SITE_REVIEWS_TAG);
  // Short, so a failed load is not kept for long either.
  cacheLife("minutes");

  const { data, error } = await createPublicClient()
    .from("site_reviews")
    .select("id, author_name, rating, comment")
    .order("created_at", { ascending: false });
  if (error) console.error(`Ulasan website tidak dimuat: ${error.message}`);
  return data;
}

/** The user's own review, hidden or not. "unavailable" when it cannot be loaded, so the account page still works. */
export async function getMySiteReview(userId: string): Promise<SiteReview | null | "unavailable"> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("site_reviews").select("*").eq("user_id", userId).maybeSingle();
  if (!error) return data;
  console.error(`Ulasan website tidak dimuat: ${error.message}`);
  return "unavailable";
}
