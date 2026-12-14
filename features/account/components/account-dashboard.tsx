import Link from "next/link";

import { Button, buttonStyles, focusRing } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProfileForm } from "@/features/account/components/profile-form";
import { signOut } from "@/features/auth/actions";
import { requireUser } from "@/features/auth/services/auth-service";
import { OrderStatusBadge } from "@/features/checkout/components/order-status-badge";
import { getMyOrders } from "@/features/checkout/services/order-service";
import { SiteReviewForm } from "@/features/reviews/components/site-review-form";
import { getMySiteReview } from "@/features/reviews/services/site-review-service";
import { BookingStatusBadge } from "@/features/service/components/booking-status-badge";
import { getMyBookings } from "@/features/service/services/booking-service";
import { WarrantyList } from "@/features/warranty/components/warranty-list";
import { getMyWarranties } from "@/features/warranty/services/warranty-service";
import { cn } from "@/lib/cn";
import { SERVICE_TYPE_LABELS } from "@/lib/constants/service";
import { formatDateTime, formatRupiah } from "@/lib/format";
import type { OrderWithItems, ServiceBooking } from "@/types/domain";

/** The one thing to do next, as a sentence: an unpaid order first, then the next service visit. */
function nextStep(orders: OrderWithItems[], bookings: ServiceBooking[]): string {
  const unpaid = orders.filter((order) => order.status === "pending").length;
  if (unpaid > 0) return `${unpaid} pesanan menunggu pembayaran.`;

  const payableTickets = bookings.filter(
    (booking) => booking.status === "confirmed" && booking.technician_id !== null && (booking.estimated_cost ?? 0) > 0,
  ).length;
  if (payableTickets > 0) return `${payableTickets} tiket servis siap dibayar.`;

  const toConfirm =
    orders.filter((order) => order.status === "menunggu_konfirmasi").length +
    bookings.filter((booking) => booking.status === "menunggu_konfirmasi").length;
  if (toConfirm > 0) return `${toConfirm} pekerjaan menunggu konfirmasimu.`;

  const visit = bookings
    .filter((booking) => booking.status === "pending" || booking.status === "confirmed" || booking.status === "dibayar_escrow")
    .toSorted((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))[0];
  if (visit) return `Servis berikutnya ${formatDateTime(visit.scheduled_at)} WIB.`;
  return "Tidak ada yang menunggu tindakanmu.";
}

function OrderRow({ order }: { order: OrderWithItems }) {
  const [first, ...rest] = order.order_items;
  return (
    <li className="relative flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
        {/* Stretched link: the whole row opens the order, one tab stop. */}
        <Link
          href={`/account/orders/${order.id}`}
          className={cn("font-semibold after:absolute after:inset-0 hover:underline", focusRing)}
        >
          {first?.spare_parts.name ?? "Pesanan"}
          {rest.length > 0 && ` dan ${rest.length} part lain`}
        </Link>
        <span className="text-sm text-muted tabular-nums">{formatDateTime(order.created_at)}</span>
      </div>
      <OrderStatusBadge status={order.status} />
      <span className="ml-auto font-semibold tabular-nums">{formatRupiah(order.total_amount)}</span>
    </li>
  );
}

function BookingRow({ booking }: { booking: ServiceBooking }) {
  return (
    <li className="relative flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
        <Link
          href={`/service/track#booking-${booking.id}`}
          className={cn("font-semibold after:absolute after:inset-0 hover:underline", focusRing)}
        >
          {SERVICE_TYPE_LABELS[booking.service_type]}
        </Link>
        <span className="text-sm text-muted tabular-nums">{formatDateTime(booking.scheduled_at)} WIB</span>
      </div>
      <BookingStatusBadge status={booking.status} />
    </li>
  );
}

export async function AccountDashboard() {
  const user = await requireUser("/account");
  const [orders, bookings, siteReview, warranties] = await Promise.all([
    getMyOrders(user.id),
    getMyBookings(user.id),
    getMySiteReview(user.id),
    getMyWarranties(user.id),
  ]);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-extrabold text-balance sm:text-5xl">Halo, {user.full_name?.split(" ")[0] ?? "kamu"}</h1>
          <p className="text-muted tabular-nums">{nextStep(orders, bookings)}</p>
        </div>
        {/* The header has no room for this on phones. */}
        <form action={signOut} className="sm:hidden">
          <Button type="submit" variant="ghost" size="sm">
            Keluar
          </Button>
        </form>
      </div>

      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-12">
          <section aria-labelledby="orders-title" className="flex flex-col gap-2">
            <h2 id="orders-title" className="text-2xl font-bold">
              Pesanan
            </h2>
            {orders.length === 0 ? (
              <EmptyState
                action={
                  <Link href="/spare-parts" className={buttonStyles({ variant: "secondary" })}>
                    Cari spare part
                  </Link>
                }
              >
                Part yang kamu pesan muncul di sini, lengkap dengan status bayar dan kirimnya.
              </EmptyState>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {orders.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="bookings-title" className="flex flex-col gap-2">
            <h2 id="bookings-title" className="text-2xl font-bold">
              Tiket servis
            </h2>
            {bookings.length === 0 ? (
              <EmptyState
                action={
                  <Link href="/service/book" className={buttonStyles({ variant: "secondary" })}>
                    Booking servis
                  </Link>
                }
              >
                Belum ada tiket. Booking teknisi kalau kamu tidak mau membongkar sendiri.
              </EmptyState>
            ) : (
              <ul className="flex flex-col divide-y divide-border">
                {bookings.map((booking) => (
                  <BookingRow key={booking.id} booking={booking} />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="warranties-title" className="flex flex-col gap-2">
            <h2 id="warranties-title" className="text-2xl font-bold">
              Garansi
            </h2>
            <WarrantyList
              warranties={warranties}
              empty="Kartu garansi terbit setelah kamu mengonfirmasi pekerjaan servis atau pesanan part yang sudah sampai."
            />
          </section>
        </div>

        <div className="flex flex-col gap-12">
          <section aria-labelledby="profile-title" className="flex flex-col gap-4">
            <h2 id="profile-title" className="text-2xl font-bold">
              Data diri
            </h2>
            <p className="-mt-2 text-sm break-words text-muted">{user.email}</p>
            <ProfileForm profile={user} />
          </section>

          {siteReview !== "unavailable" && (
            <section id="ulasan-web" aria-labelledby="site-review-title" className="flex scroll-mt-20 flex-col gap-4">
              <h2 id="site-review-title" className="text-2xl font-bold">
                Ulasan tentang beresin
              </h2>
              {siteReview?.is_hidden && (
                <p className="-mt-2 text-sm text-muted">Ulasanmu sedang disembunyikan admin, jadi tidak tampil di beranda.</p>
              )}
              <SiteReviewForm review={siteReview} />
            </section>
          )}
        </div>
      </div>
    </>
  );
}
