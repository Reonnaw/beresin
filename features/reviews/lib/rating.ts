export const MAX_RATING = 5;
export const MAX_COMMENT_LENGTH = 1000;

export type RatingSummary = {
  count: number;
  /** Mean rounded to one decimal, 0 when there are no reviews. */
  average: number;
  /** Reviews per star, index 0 = one star. */
  counts: number[];
};

export function summarizeRatings(ratings: readonly number[]): RatingSummary {
  const counts = Array.from({ length: MAX_RATING }, () => 0);
  for (const rating of ratings) counts[rating - 1] = (counts[rating - 1] ?? 0) + 1;
  const total = ratings.reduce((sum, rating) => sum + rating, 0);
  return {
    count: ratings.length,
    average: ratings.length ? Math.round((total / ratings.length) * 10) / 10 : 0,
    counts,
  };
}

export type ReviewInput = { rating: number; comment: string | null };

/** Form input is untrusted: a whole star count and a bounded, optional comment. */
export function parseReviewInput(
  rating: unknown,
  comment: unknown,
): ReviewInput | { error: string } {
  const stars = Number(rating);
  if (!Number.isInteger(stars) || stars < 1 || stars > MAX_RATING) {
    return { error: "Pilih rating 1 sampai 5 bintang." };
  }
  const text = typeof comment === "string" ? comment.trim() : "";
  if (text.length > MAX_COMMENT_LENGTH) {
    return { error: `Ulasan maksimal ${MAX_COMMENT_LENGTH} karakter.` };
  }
  return { rating: stars, comment: text || null };
}
