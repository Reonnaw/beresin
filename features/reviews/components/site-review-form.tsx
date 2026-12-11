"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { type ReviewFormState, saveSiteReview } from "@/features/reviews/actions";
import { RatingInput } from "@/features/reviews/components/rating-input";
import { MAX_SITE_COMMENT_LENGTH } from "@/features/reviews/lib/rating";
import type { SiteReview } from "@/types/domain";

export function SiteReviewForm({ review }: { review: Pick<SiteReview, "rating" | "comment"> | null }) {
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [state, formAction, pending] = useActionState<ReviewFormState, FormData>(saveSiteReview, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <RatingInput legend="Rating kamu" value={rating} onChange={setRating} />
      <Field id="site-comment" label="Ceritamu" hint="Tampil di beranda bersama nama lengkapmu.">
        <textarea
          // Remounts after a save, because the form reset would bring back the old default.
          key={review?.comment}
          id="site-comment"
          name="comment"
          rows={4}
          required
          maxLength={MAX_SITE_COMMENT_LENGTH}
          defaultValue={review?.comment}
          aria-describedby="site-comment-message"
          className={inputStyles}
        />
      </Field>
      <p className="text-sm empty:hidden" aria-live="polite">
        {state.error ? (
          <span className="text-danger">{state.error}</span>
        ) : (
          state.saved && <span className="text-success">Ulasan tersimpan.</span>
        )}
      </p>
      <Button type="submit" variant="secondary" disabled={pending || rating === 0} className="self-start">
        {pending ? "Menyimpan…" : review ? "Simpan perubahan" : "Kirim ulasan"}
      </Button>
    </form>
  );
}
