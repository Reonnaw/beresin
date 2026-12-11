import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip } from "@/components/ui/filter-chip";
import { updateBookingStatus } from "@/features/admin/actions";
import { CustomerContact } from "@/features/admin/components/customer-contact";
import { StatusActions } from "@/features/admin/components/status-actions";
import { BOOKING_FLOW } from "@/features/admin/lib/status-flow";
import { type AdminBooking, getAdminBookings } from "@/features/admin/services/admin-service";
import { requireAdmin } from "@/features/auth/services/auth-service";
import { getDiagnosticIssues } from "@/features/diagnostic/services/diagnostic-service";
import { BookingStatusBadge } from "@/features/service/components/booking-status-badge";
import { readFindingIssueIds } from "@/features/service/lib/diagnosis-snapshot";
import { BOOKING_STATUS_FLOW, BOOKING_STATUS_LABELS, SERVICE_TYPE_LABELS } from "@/lib/constants/service";
import { formatDateTime, formatRupiah, formatShortId } from "@/lib/format";
import { firstParam } from "@/lib/search-params";
import type { BookingStatus } from "@/types/domain";

const STATUSES: readonly BookingStatus[] = [...BOOKING_STATUS_FLOW, "cancelled"];

/** Button text for moving a ticket into each status. */
const ACTION_LABELS = {
  pending: "",
  confirmed: "Konfirmasi jadwal",
  in_progress: "Mulai kerjakan",
  completed: "Selesai",
  cancelled: "Batalkan",
} as const satisfies Record<BookingStatus, string>;

function BookingRow({ booking, findings }: { booking: AdminBooking; findings: string[] }) {
  const options = BOOKING_FLOW[booking.status].map((status) => ({ status, label: ACTION_LABELS[status] }));
  return (
    <li className="grid gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_16rem]">
      <div className="flex flex-col gap-1">
        <p className="font-semibold tabular-nums">{formatDateTime(booking.scheduled_at)} WIB</p>
        <CustomerContact profile={booking.profiles} />
        <p className="text-sm text-muted">
          {SERVICE_TYPE_LABELS[booking.service_type]}
          {booking.address && <span className="block whitespace-pre-line">{booking.address}</span>}
        </p>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <p>
          {booking.laptop_models.name} <span className="text-muted tabular-nums">{formatShortId(booking.id)}</span>
        </p>
        <p>{findings.length > 0 ? findings.join(", ") : "Pemeriksaan menyeluruh"}</p>
        {booking.estimated_cost !== null && (
          <p className="text-muted tabular-nums">Estimasi sampai {formatRupiah(booking.estimated_cost)}</p>
        )}
        {booking.notes && <p className="whitespace-pre-line text-muted">Catatan: {booking.notes}</p>}
      </div>
      <div className="flex flex-col items-start gap-2">
        <BookingStatusBadge status={booking.status} />
        {options.length > 0 && (
          <StatusActions
            id={booking.id}
            subject={`tiket ${formatShortId(booking.id)}`}
            action={updateBookingStatus}
            options={options}
          />
        )}
      </div>
    </li>
  );
}

export async function BookingAdminList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/bookings");
  const requested = firstParam((await searchParams).status);
  const status = STATUSES.find((value) => value === requested);
  const [bookings, issues] = await Promise.all([getAdminBookings(status), getDiagnosticIssues()]);
  const titles = new Map(issues.map((issue) => [issue.id, issue.title]));

  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Status servis">
        <FilterChip href="/admin/bookings" active={!status}>
          Semua
        </FilterChip>
        {STATUSES.map((value) => (
          <FilterChip key={value} href={`/admin/bookings?status=${value}`} active={status === value}>
            {BOOKING_STATUS_LABELS[value]}
          </FilterChip>
        ))}
      </div>
      {bookings.length === 0 ? (
        <EmptyState>
          {status
            ? `Tidak ada tiket dengan status "${BOOKING_STATUS_LABELS[status].toLowerCase()}".`
            : "Belum ada tiket servis. Booking baru muncul di sini untuk dikonfirmasi."}
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-border border-y border-border">
          {bookings.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              findings={readFindingIssueIds(booking.diagnosis).flatMap((id) => titles.get(id) ?? [])}
            />
          ))}
        </ul>
      )}
    </>
  );
}
