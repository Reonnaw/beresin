import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { scrollMotion } from "@/components/ui/motion";
import { requireUser } from "@/features/auth/services/auth-service";
import { getDiagnosticIssues } from "@/features/diagnostic/services/diagnostic-service";
import { BookingCard } from "@/features/service/components/booking-card";
import { RefreshWhilePending } from "@/features/payments/components/refresh-while-pending";
import { readFindingIssueIds } from "@/features/service/lib/diagnosis-snapshot";
import { getMyBookings } from "@/features/service/services/booking-service";
import { getReworkCodes } from "@/features/warranty/services/claim-service";
import { getWarrantyIdsByBooking } from "@/features/warranty/services/warranty-service";
import { firstParam } from "@/lib/search-params";

export async function BookingList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser("/service/track");
  const [params, bookings, issues] = await Promise.all([
    searchParams,
    getMyBookings(user.id),
    getDiagnosticIssues(),
  ]);
  const [warrantyIds, reworkCodes] = await Promise.all([
    getWarrantyIdsByBooking(bookings.filter((b) => b.status === "completed").map((b) => b.id)),
    getReworkCodes(bookings.map((b) => b.id)),
  ]);
  const justBooked = firstParam(params.booking);
  const returnedFromPayment =
    firstParam(params.payment) === "finish" && bookings.some((b) => b.id === justBooked && b.status === "confirmed");

  if (bookings.length === 0) {
    return (
      <EmptyState
        action={
          <Link href="/service/book" className={buttonStyles({ variant: "secondary" })}>
            Booking servis
          </Link>
        }
      >
        Belum ada tiket servis.
      </EmptyState>
    );
  }

  const issuesById = new Map(issues.map((issue) => [issue.id, issue]));

  return (
    <div className="flex flex-col gap-4">
      {returnedFromPayment && (
        <>
          <RefreshWhilePending />
          <p role="status" className="rounded-sm border border-border bg-surface-muted p-3 text-sm text-muted">
            Kami sedang memverifikasi pembayaranmu. Halaman ini diperbarui otomatis begitu Midtrans mengonfirmasi.
          </p>
        </>
      )}
      {!returnedFromPayment && firstParam(params.payment) !== "finish" && bookings.some((b) => b.id === justBooked) && (
        <p role="status" className="rounded-sm border border-success/30 bg-success/10 p-3 text-sm text-success">
          Booking berhasil dibuat. Teknisi akan mengonfirmasi jadwal kamu.
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {bookings.map((booking) => (
          <li key={booking.id} {...scrollMotion("enter", 0.3)} className="rise">
            <BookingCard
              booking={booking}
              highlighted={booking.id === justBooked}
              warrantyId={warrantyIds.get(booking.id)}
              reworkCode={reworkCodes.get(booking.id)}
              findings={readFindingIssueIds(booking.diagnosis).flatMap((id) => issuesById.get(id) ?? [])}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
