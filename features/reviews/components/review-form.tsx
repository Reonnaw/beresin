"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { type ReviewFormState, saveReview } from "@/features/reviews/actions";
import { RatingInput } from "@/features/reviews/components/rating-input";
import { MAX_COMMENT_LENGTH } from "@/features/reviews/lib/rating";
import type { PartReview } from "@/types/domain";

type ReviewFormProps = {
  sparePartId: string;
  /** The user's existing review, which the form then edits. */
  review?: Pick<PartReview, "rating" | "comment">;
};

export function ReviewForm({ sparePartId, review }: ReviewFormProps) {
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [state, formAction, pending] = useActionState<ReviewFormState, FormData>(saveReview, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="sparePartId" value={sparePartId} />
      <RatingInput legend={review ? "Ubah rating kamu" : "Rating kamu"} value={rating} onChange={setRating} />

      <Field id="comment" label="Ulasan" hint="Opsional. Ceritakan kualitas part, pemasangan, atau pengiriman.">
        <textarea
          id="comment"
          name="comment"
          rows={4}
          maxLength={MAX_COMMENT_LENGTH}
          defaultValue={review?.comment ?? ""}
          aria-describedby="comment-message"
          className={inputStyles}
        />
      </Field>

      <p className="text-sm" aria-live="polite">
        {state.error ? (
          <span className="text-danger">{state.error}</span>
        ) : (
          state.saved && <span className="text-success">Ulasan tersimpan.</span>
        )}
      </p>
      <Button type="submit" disabled={pending || rating === 0} className="self-start">
        {pending ? "Menyimpan…" : review ? "Simpan perubahan" : "Kirim ulasan"}
      </Button>
    </form>
  );
}
