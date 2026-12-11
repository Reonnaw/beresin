import { EmptyState } from "@/components/ui/empty-state";
import { setSiteReviewHidden } from "@/features/admin/actions";
import { StatusActions } from "@/features/admin/components/status-actions";
import { getAdminSiteReviews } from "@/features/admin/services/admin-service";
import { requireAdmin } from "@/features/auth/services/auth-service";
import { RatingStars } from "@/features/reviews/components/rating-stars";
import { formatDateTime } from "@/lib/format";

export async function ReviewList() {
  await requireAdmin("/admin/reviews");
  const reviews = await getAdminSiteReviews();
  if (reviews.length === 0) {
    return <EmptyState>Belum ada ulasan. Pelanggan menulisnya dari halaman akun mereka.</EmptyState>;
  }

  return (
    <>
      <p className="-mt-3 max-w-2xl text-sm text-muted">
        Ulasan tampil di beranda begitu dikirim. Sembunyikan yang berisi spam atau kata kasar, bukan yang sekadar kritik.
      </p>
      <ul className="flex flex-col divide-y divide-border border-y border-border">
        {reviews.map((review) => (
          <li key={review.id} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3 py-5">
            <div className="flex min-w-0 flex-1 basis-72 flex-col gap-1.5">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="font-semibold">{review.author_name}</span>
                <RatingStars value={review.rating} className="size-3.5" />
                <span className="text-muted tabular-nums">{formatDateTime(review.created_at)}</span>
              </p>
              <p className="max-w-2xl break-words whitespace-pre-line">{review.comment}</p>
              {review.is_hidden && <p className="text-sm text-muted">Disembunyikan dari beranda.</p>}
            </div>
            <StatusActions
              id={review.id}
              subject={`ulasan ${review.author_name}`}
              action={setSiteReviewHidden}
              options={[
                review.is_hidden ? { status: "visible", label: "Tampilkan" } : { status: "hidden", label: "Sembunyikan" },
              ]}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
