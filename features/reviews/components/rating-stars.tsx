import { MAX_RATING } from "@/features/reviews/lib/rating";
import { cn } from "@/lib/cn";

const STAR_PATH =
  "M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.9z";

export function StarIcon({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className={cn(filled ? "fill-accent" : "fill-border", className)}>
      <path d={STAR_PATH} />
    </svg>
  );
}

export function formatRating(value: number): string {
  return value.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Read-only row of stars, rounded to the nearest whole star. */
export function RatingStars({ value, className = "size-4" }: { value: number; className?: string }) {
  const filled = Math.round(value);
  return (
    <span role="img" aria-label={`Rating ${formatRating(value)} dari ${MAX_RATING}`} className="flex gap-0.5">
      {Array.from({ length: MAX_RATING }, (_, index) => (
        <StarIcon key={index} filled={index < filled} className={className} />
      ))}
    </span>
  );
}
