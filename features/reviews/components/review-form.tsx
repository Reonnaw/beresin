"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { type ReviewFormState, saveReview } from "@/features/reviews/actions";
import { StarIcon } from "@/features/reviews/components/rating-stars";
import { MAX_COMMENT_LENGTH, MAX_RATING } from "@/features/reviews/lib/rating";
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
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold">{review ? "Ubah rating kamu" : "Rating kamu"}</legend>
        <div className="flex gap-1">
          {Array.from({ length: MAX_RATING }, (_, index) => {
            const value = index + 1;
            return (
              <label
                key={value}
                className="cursor-pointer rounded-sm p-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
              >
                <input
                  type="radio"
                  name="rating"
                  value={value}
                  checked={rating === value}
                  onChange={() => setRating(value)}
                  required
                  className="sr-only"
                />
                <StarIcon filled={value <= rating} className="size-7" />
                <span className="sr-only">{value} bintang</span>
              </label>
            );
          })}
        </div>
      </fieldset>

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
