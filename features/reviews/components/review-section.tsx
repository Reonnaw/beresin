import Link from "next/link";

import { Card } from "@/components/ui/card";
import { inlineLinkStyles } from "@/components/ui/text-link";
import { type CurrentUser, getCurrentUser } from "@/features/auth/services/auth-service";
import { formatRating, RatingStars } from "@/features/reviews/components/rating-stars";
import { ReviewForm } from "@/features/reviews/components/review-form";
import { summarizeRatings } from "@/features/reviews/lib/rating";
import { getPartReviews, hasPurchased } from "@/features/reviews/services/review-service";
import { formatDateTime } from "@/lib/format";
import type { PartReview, SparePart } from "@/types/domain";

type PartRef = Pick<SparePart, "id" | "sku">;

type ComposerProps = { part: PartRef; user: CurrentUser | null; reviews: PartReview[] };

async function ReviewComposer({ part, user, reviews }: ComposerProps) {
  if (!user) {
    const next = encodeURIComponent(`/spare-parts/${part.sku}`);
    return (
      <p className="text-sm text-muted">
        <Link href={`/login?next=${next}`} className={inlineLinkStyles}>
          Masuk
        </Link>{" "}
        untuk menulis ulasan setelah membeli part ini.
      </p>
    );
  }

  const own = reviews.find((review) => review.user_id === user.id);
  if (!own && !(await hasPurchased(part.id))) {
    return <p className="text-sm text-muted">Ulasan dibuka setelah kamu memesan part ini.</p>;
  }
  // Keyed by the saved version so the form picks up the new defaults after a save.
  return <ReviewForm key={own?.updated_at} sparePartId={part.id} review={own} />;
}

export async function ReviewSection({ part }: { part: PartRef }) {
  const [reviews, user] = await Promise.all([getPartReviews(part.id), getCurrentUser()]);
  if (!reviews) {
    return (
      <p id="ulasan" className="border-t border-border pt-8 text-sm text-muted">
        Ulasan sedang tidak bisa dimuat. Coba muat ulang halaman sebentar lagi.
      </p>
    );
  }
  const summary = summarizeRatings(reviews.map((review) => review.rating));

  return (
    <section id="ulasan" aria-labelledby="reviews-title" className="flex scroll-mt-20 flex-col gap-6 border-t border-border pt-8">
      <h2 id="reviews-title" className="text-xl font-bold tracking-tight sm:text-2xl">
        Rating dan ulasan
      </h2>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex items-end gap-3">
            <p className="font-display text-5xl font-extrabold leading-none tabular-nums">
              {summary.count ? formatRating(summary.average) : "–"}
            </p>
            <div className="flex flex-col gap-1">
              <RatingStars value={summary.average} />
              <p className="text-xs text-muted tabular-nums">{summary.count} ulasan</p>
            </div>
          </div>
          <ul className="flex flex-col gap-1.5" aria-label="Sebaran rating">
            {summary.counts
              .map((count, index) => ({ stars: index + 1, count }))
              .reverse()
              .map(({ stars, count }) => (
                <li key={stars} className="grid grid-cols-[3rem_1fr_2rem] items-center gap-2 text-xs text-muted tabular-nums">
                  <span>{stars} bintang</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                    <span
                      className="block h-full rounded-full bg-accent"
                      style={{ width: `${summary.count ? (count / summary.count) * 100 : 0}%` }}
                    />
                  </span>
                  <span className="text-right">{count}</span>
                </li>
              ))}
          </ul>
        </Card>

        <Card className="p-5">
          <ReviewComposer part={part} user={user} reviews={reviews} />
        </Card>
      </div>

      {reviews.length === 0 ? (
        <p className="text-sm text-muted">Belum ada ulasan untuk part ini.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {reviews.map((review) => (
            <li key={review.id} className="flex flex-col gap-1.5 py-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm font-semibold">{review.author_name}</span>
                <RatingStars value={review.rating} className="size-3.5" />
                <time dateTime={review.created_at} className="text-xs text-muted tabular-nums">
                  {formatDateTime(review.created_at)}
                </time>
              </div>
              {review.comment && <p className="max-w-2xl whitespace-pre-line text-sm text-muted">{review.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
