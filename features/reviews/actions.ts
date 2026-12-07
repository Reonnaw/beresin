"use server";

import { refresh } from "next/cache";

import { getCurrentUser } from "@/features/auth/services/auth-service";
import { parseReviewInput } from "@/features/reviews/lib/rating";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export type ReviewFormState = { error?: string; saved?: boolean };

/** Creates the user's review of a part, or edits it if they already wrote one. */
export async function saveReview(_: ReviewFormState, formData: FormData): Promise<ReviewFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Sesi berakhir. Silakan masuk lagi." };

  const sparePartId = formData.get("sparePartId");
  if (!isUuid(sparePartId)) return { error: "Spare part tidak valid." };

  const input = parseReviewInput(formData.get("rating"), formData.get("comment"));
  if ("error" in input) return input;

  const supabase = await createClient();
  // Update first: the column grant allows editing rating and comment only, so no upsert.
  const { data: updated, error: updateError } = await supabase
    .from("part_reviews")
    .update(input)
    .eq("spare_part_id", sparePartId)
    .eq("user_id", user.id)
    .select("id");
  if (updateError) return { error: "Ulasan gagal disimpan. Coba lagi." };

  if (updated.length === 0) {
    const { error } = await supabase
      .from("part_reviews")
      .insert({ ...input, spare_part_id: sparePartId, user_id: user.id });
    if (error) {
      // 42501 = RLS refused the insert: no qualifying order for this part.
      return {
        error:
          error.code === "42501"
            ? "Ulasan hanya bisa ditulis oleh pembeli part ini."
            : "Ulasan gagal disimpan. Coba lagi.",
      };
    }
  }

  refresh();
  return { saved: true };
}
