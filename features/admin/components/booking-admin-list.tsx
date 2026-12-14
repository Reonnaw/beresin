import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip } from "@/components/ui/filter-chip";
import { updateBookingStatus } from "@/features/admin/actions";
import { CustomerContact } from "@/features/admin/components/customer-contact";
import { StatusActions } from "@/features/admin/components/status-actions";
import { TechnicianAssign } from "@/features/admin/components/technician-assign";
import { BOOKING_FLOW } from "@/features/admin/lib/status-flow";
import { type AdminBooking, getAdminBookings, getTechnicians } from "@/features/admin/services/admin-service";
import { requireAdmin } from "@/features/auth/services/auth-service";
import { getDiagnosticIssues } from "@/features/diagnostic/services/diagnostic-service";
import { BookingStatusBadge } from "@/features/service/components/booking-status-badge";
import { WorkProofForm } from "@/features/warranty/components/work-proof-form";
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
  dibayar_escrow: "",
  in_progress: "Mulai kerjakan",
  menunggu_konfirmasi: "",
  completed: "",
  cancelled: "Batalkan",
} as const satisfies Record<BookingStatus, string>;

type Technician = Awaited<ReturnType<typeof getTechnicians>>[number];

function BookingRow({
  booking,
  findings,
  technicians,
}: {
  booking: AdminBooking;
  findings: string[];
  technicians: Technician[];
}) {
  // Once payment starts the technician is fixed: the escrow split already names them.
  const canAssign = booking.status === "pending" || booking.status === "confirmed";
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
        <p className="text-muted tabular-nums">Tiket {formatShortId(booking.id)}</p>
        <p>{findings.length > 0 ? findings.join(", ") : "Pemeriksaan menyeluruh"}</p>
        {booking.estimated_cost !== null && (
          <p className="text-muted tabular-nums">Estimasi sampai {formatRupiah(booking.estimated_cost)}</p>
        )}
        {booking.notes && <p className="whitespace-pre-line text-muted">Catatan: {booking.notes}</p>}
        {!canAssign && (
          <p className="text-muted">Teknisi: {booking.technician?.full_name ?? "belum ditugaskan"}</p>
        )}
      </div>
      <div className="flex flex-col items-start gap-2">
        <BookingStatusBadge status={booking.status} />
        {canAssign && (
          <TechnicianAssign
            bookingId={booking.id}
            subject={`tiket ${formatShortId(booking.id)}`}
            current={booking.technician_id}
            technicians={technicians}
          />
        )}
        {booking.status === "dibayar_escrow" && (
          <p className="text-sm text-muted">Dana ditahan di escrow. Pembatalan lewat refund di halaman Escrow.</p>
        )}
        {options.length > 0 && (
          <StatusActions
            id={booking.id}
            subject={`tiket ${formatShortId(booking.id)}`}
            action={updateBookingStatus}
            options={options}
          />
        )}
      </div>
      {(booking.status === "in_progress" || booking.status === "menunggu_konfirmasi") && (
        <details className="md:col-span-3">
          <summary className="cursor-pointer text-sm font-semibold">
            {booking.status === "in_progress" ? "Unggah bukti kerja" : "Bukti kerja terkirim, menunggu konfirmasi pelanggan"}
          </summary>
          <div className="pt-4">
            <WorkProofForm kind="booking" targetId={booking.id} resubmitting={booking.status === "menunggu_konfirmasi"} />
          </div>
        </details>
      )}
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
  const [bookings, issues, technicians] = await Promise.all([
    getAdminBookings(status),
    getDiagnosticIssues(),
    getTechnicians(),
  ]);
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
              technicians={technicians}
            />
          ))}
        </ul>
      )}
    </>
  );
}
