import { formatRating, RatingStars } from "@/features/reviews/components/rating-stars";
import { summarizeRatings } from "@/features/reviews/lib/rating";
import type { PartReview } from "@/types/domain";

/** Compact "stars, average, count" line for cards and the product title. */
export function RatingLine({ reviews }: { reviews: Pick<PartReview, "rating">[] }) {
  const { average, count } = summarizeRatings(reviews.map((review) => review.rating));
  if (count === 0) return <p className="text-xs text-muted">Belum ada ulasan</p>;

  return (
    <p className="flex items-center gap-1.5 text-xs text-muted tabular-nums">
      <RatingStars value={average} className="size-3.5" />
      <span className="font-semibold text-foreground">{formatRating(average)}</span>
      <span>({count} ulasan)</span>
    </p>
  );
}
