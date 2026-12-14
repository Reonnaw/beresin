import Link from "next/link";

import { Card } from "@/components/ui/card";
import { actionLinkStyles } from "@/components/ui/text-link";
import { PayButton } from "@/features/payments/components/pay-button";
import { BookingStatusBadge } from "@/features/service/components/booking-status-badge";
import { BookingStatusSteps } from "@/features/service/components/booking-status-steps";
import { ProofReview } from "@/features/warranty/components/proof-review";
import { cn } from "@/lib/cn";
import { MODULE_LABELS } from "@/lib/constants/modules";
import { SERVICE_TYPE_LABELS } from "@/lib/constants/service";
import { formatDateTime, formatRupiah, formatShortId } from "@/lib/format";
import type { DiagnosticIssue, ServiceBooking } from "@/types/domain";

type BookingCardProps = {
  booking: ServiceBooking;
  findings: DiagnosticIssue[];
  highlighted: boolean;
  /** Set once the customer confirmed the work and the warranty was issued. */
  warrantyId?: string;
  /** Code of the warranty whose approved claim opened this ticket: a free repeat service. */
  reworkCode?: string;
};

export function BookingCard({ booking, findings, highlighted, warrantyId, reworkCode }: BookingCardProps) {
  // Same rules as create_payment_transaction: confirmed, a technician, and a quote.
  const quoted = (booking.estimated_cost ?? 0) > 0;
  const payable = booking.status === "confirmed" && quoted && booking.technician_id !== null;
  const waitingForTechnician = booking.status === "confirmed" && quoted && booking.technician_id === null;

  return (
    <Card
      id={`booking-${booking.id}`}
      className={cn("flex flex-col gap-4 p-5", highlighted && "outline-2 outline-offset-2 outline-accent")}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <p className="text-xs text-muted tabular-nums">Tiket #{formatShortId(booking.id)}</p>
          <h2 className="font-bold tracking-tight">{SERVICE_TYPE_LABELS[booking.service_type]}</h2>
          {reworkCode && <p className="text-xs font-semibold text-success">Servis ulang garansi {reworkCode} · gratis</p>}
        </div>
        <BookingStatusBadge status={booking.status} />
      </div>

      <BookingStatusSteps status={booking.status} />

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted">Jadwal</dt>
        <dd className="tabular-nums">{formatDateTime(booking.scheduled_at)} WIB</dd>
        {booking.address && (
          <>
            <dt className="text-muted">Alamat</dt>
            <dd className="whitespace-pre-line">{booking.address}</dd>
          </>
        )}
        <dt className="text-muted">Estimasi biaya</dt>
        <dd className="tabular-nums">
          {reworkCode ? "Gratis (garansi)" : booking.estimated_cost === null ? "Menunggu pemeriksaan" : `≤ ${formatRupiah(booking.estimated_cost)}`}
        </dd>
        <dt className="text-muted">Kerusakan</dt>
        <dd>
          {findings.length === 0 ? (
            <span className="text-muted">Pemeriksaan menyeluruh</span>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {findings.map((issue) => (
                <li key={issue.id}>
                  <span className="text-xs text-danger tabular-nums">{MODULE_LABELS[issue.module_type]}</span>{" "}
                  {issue.title}
                </li>
              ))}
            </ul>
          )}
        </dd>
      </dl>

      {payable && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <div>
            <p className="text-sm text-muted">Dibayar di muka, ditahan aman di escrow</p>
            <p className="text-xl font-semibold tabular-nums">{formatRupiah(booking.estimated_cost ?? 0)}</p>
            <p className="max-w-sm text-xs text-muted">
              Sebesar estimasi tertinggi. Dana baru diteruskan ke teknisi setelah servis berjalan dan selesai.
            </p>
          </div>
          <PayButton kind="booking" targetId={booking.id} />
        </div>
      )}
      {waitingForTechnician && (
        <p className="border-t border-border pt-4 text-sm text-muted">
          Tiket sudah dikonfirmasi. Tombol bayar muncul setelah teknisi ditugaskan.
        </p>
      )}
      {booking.status === "menunggu_konfirmasi" && <ProofReview kind="booking" targetId={booking.id} canConfirm workerLabel="Teknisi" />}
      {booking.status === "completed" && warrantyId && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-sm text-muted">Pekerjaan dikonfirmasi. Garansi jasa 30 hari sudah berlaku.</p>
          <Link href={`/account/warranties/${warrantyId}`} className={actionLinkStyles}>
            Lihat kartu garansi
          </Link>
        </div>
      )}
      {booking.status === "dibayar_escrow" && (
        <p className="border-t border-border pt-4 text-sm text-muted">
          Pembayaran diterima dan ditahan aman di escrow. Teknisi mulai mengerjakan sesuai jadwal.
        </p>
      )}
    </Card>
  );
}
