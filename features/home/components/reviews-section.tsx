import Link from "next/link";

import { actionLinkStyles } from "@/components/ui/text-link";
import { SectionHeading } from "@/features/home/components/section-heading";
import { formatRating, RatingStars } from "@/features/reviews/components/rating-stars";
import { summarizeRatings } from "@/features/reviews/lib/rating";
import { getSiteReviews } from "@/features/reviews/services/site-review-service";

const SHOWN = 5;

/** Reviews customers wrote on their account page: the newest one large, the next few beside it. */
export async function ReviewsSection() {
  const reviews = await getSiteReviews();
  if (!reviews) return null;

  const [latest, ...rest] = reviews.slice(0, SHOWN);
  const { average, count } = summarizeRatings(reviews.map((review) => review.rating));

  return (
    <section aria-labelledby="reviews-title" className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-5 py-20 sm:py-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeading id="reviews-title" title="Kata mereka yang sudah memakai beresin." />
        {count > 0 && (
          <p className="flex items-center gap-2 text-muted tabular-nums">
            <RatingStars value={average} />
            {formatRating(average)} dari {count} ulasan
          </p>
        )}
      </div>

      {latest ? (
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-20">
          <figure className="flex flex-col gap-6">
            <blockquote className="font-display text-2xl leading-snug font-bold text-pretty break-words whitespace-pre-line sm:text-4xl">
              “{latest.comment}”
            </blockquote>
            <figcaption className="flex items-center gap-3">
              <span className="font-semibold">{latest.author_name}</span>
              <RatingStars value={latest.rating} className="size-4" />
            </figcaption>
          </figure>
          {rest.length > 0 && (
            <ul className="flex flex-col divide-y divide-border border-y border-border">
              {rest.map((review) => (
                <li key={review.id}>
                  <figure className="flex flex-col gap-2 py-5">
                    <blockquote className="line-clamp-4 break-words">{review.comment}</blockquote>
                    <figcaption className="flex items-center gap-3 text-sm text-muted">
                      {review.author_name}
                      <RatingStars value={review.rating} className="size-3.5" />
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="max-w-xl text-lg text-muted">
          Belum ada yang menulis. Kalau kamu sudah mencoba diagnosis, belanja, atau servis di sini, ceritamu jadi yang
          pertama tampil.
        </p>
      )}

      <Link href="/account#ulasan-web" className={`${actionLinkStyles} self-start`}>
        Tulis ulasanmu
      </Link>
    </section>
  );
}
