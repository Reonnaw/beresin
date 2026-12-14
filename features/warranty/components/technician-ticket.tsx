import Link from "next/link";
import { notFound } from "next/navigation";

import { Card } from "@/components/ui/card";
import { actionLinkStyles } from "@/components/ui/text-link";
import { requireTechnician } from "@/features/auth/services/auth-service";
import { getDiagnosticIssues } from "@/features/diagnostic/services/diagnostic-service";
import { BookingStatusBadge } from "@/features/service/components/booking-status-badge";
import { readFindingIssueIds } from "@/features/service/lib/diagnosis-snapshot";
import { ProofReview } from "@/features/warranty/components/proof-review";
import { WorkProofForm } from "@/features/warranty/components/work-proof-form";
import { getWarrantyIdsByBooking, getTechnicianTicket } from "@/features/warranty/services/warranty-service";
import { MODULE_LABELS } from "@/lib/constants/modules";
import { SERVICE_TYPE_LABELS } from "@/lib/constants/service";
import { formatDateTime, formatShortId } from "@/lib/format";

/** One ticket from the technician's side: what was reported, and the proof form while the ticket is being worked on. */
export async function TechnicianTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireTechnician(`/technician/tickets/${id}`);
  const ticket = await getTechnicianTicket(user.id, id);
  if (!ticket) notFound();
  const [issues, warrantyIds] = await Promise.all([getDiagnosticIssues(), getWarrantyIdsByBooking([ticket.id])]);
  const issuesById = new Map(issues.map((issue) => [issue.id, issue]));
  const findings = readFindingIssueIds(ticket.diagnosis).flatMap((issueId) => issuesById.get(issueId) ?? []);
  const warrantyId = warrantyIds.get(ticket.id);

  const working = ticket.status === "in_progress" || ticket.status === "menunggu_konfirmasi";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold tabular-nums sm:text-4xl">Tiket {formatShortId(ticket.id)}</h1>
          <BookingStatusBadge status={ticket.status} />
        </div>
        <p className="max-w-xl text-muted">
          {working
            ? "Sebelum tiket ditutup, unggah bukti bahwa perangkat sudah berfungsi dan tuliskan tindakan yang kamu lakukan. Pelanggan lalu mengonfirmasi; saat itu garansi terbit dan danamu dirilis."
            : ticket.status === "completed"
              ? "Pelanggan sudah mengonfirmasi. Garansi terbit dan dana escrow dirilis ke saldomu."
              : "Bukti kerja bisa diunggah setelah tiket mulai dikerjakan."}
        </p>
      </div>

      <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted">Jadwal</dt>
        <dd className="tabular-nums">{formatDateTime(ticket.scheduled_at)} WIB</dd>
        <dt className="text-muted">Metode</dt>
        <dd>{SERVICE_TYPE_LABELS[ticket.service_type]}</dd>
        {ticket.address && (
          <>
            <dt className="text-muted">Alamat</dt>
            <dd className="whitespace-pre-line">{ticket.address}</dd>
          </>
        )}
        <dt className="text-muted">Kerusakan</dt>
        <dd>
          {findings.length === 0 ? (
            <span className="text-muted">Pemeriksaan menyeluruh</span>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {findings.map((issue) => (
                <li key={issue.id}>
                  <span className="text-xs text-danger tabular-nums">{MODULE_LABELS[issue.module_type]}</span> {issue.title}
                </li>
              ))}
            </ul>
          )}
        </dd>
        {ticket.notes && (
          <>
            <dt className="text-muted">Catatan pelanggan</dt>
            <dd className="whitespace-pre-line">{ticket.notes}</dd>
          </>
        )}
      </dl>

      {warrantyId && (
        <Link href={`/account/warranties/${warrantyId}`} className={actionLinkStyles}>
          Lihat kartu garansi
        </Link>
      )}

      {working && (
        <Card className="flex flex-col gap-4 p-5">
          <h2 className="text-lg font-bold">Bukti kerja</h2>
          <WorkProofForm kind="booking" targetId={ticket.id} resubmitting={ticket.status === "menunggu_konfirmasi"} />
        </Card>
      )}

      <ProofReview kind="booking" targetId={ticket.id} canConfirm={false} />
    </div>
  );
}
