import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { actionLinkStyles } from "@/components/ui/text-link";
import Link from "next/link";

import { signOut } from "@/features/auth/actions";
import { requireTechnician } from "@/features/auth/services/auth-service";
import { EscrowStatusBadge } from "@/features/escrow/components/escrow-status-badge";
import {
  getProofUrls,
  getTechnicianBalance,
  getTechnicianLedger,
  getTechnicianMovements,
  getTechnicianPayouts,
} from "@/features/escrow/services/escrow-service";
import { BookingStatusBadge } from "@/features/service/components/booking-status-badge";
import { ClaimQueue } from "@/features/warranty/components/claim-queue";
import { NotificationList } from "@/features/warranty/components/notification-list";
import { WarrantyList } from "@/features/warranty/components/warranty-list";
import { getTechnicianTickets, getTechnicianWarranties } from "@/features/warranty/services/warranty-service";
import { cn } from "@/lib/cn";
import { focusRing } from "@/components/ui/button";
import { SERVICE_TYPE_LABELS } from "@/lib/constants/service";
import { ESCROW_MOVEMENT_LABELS } from "@/lib/constants/escrow";
import { formatDateTime, formatRupiah, formatShortId } from "@/lib/format";

function BalanceFigure({ title, amount, note }: { title: string; amount: number; note: string }) {
  return (
    <section className="flex flex-col gap-2 border-t-2 border-foreground pt-4">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="font-display text-3xl font-extrabold tabular-nums sm:text-4xl">{formatRupiah(amount)}</p>
      <p className="text-sm text-muted">{note}</p>
    </section>
  );
}

/** What the technician is owed: still in escrow, released and ready to be paid out, and already paid. */
export async function TechnicianDashboard() {
  const user = await requireTechnician("/technician");
  const [balance, ledger, movements, payouts, tickets, warranties] = await Promise.all([
    getTechnicianBalance(user.id),
    getTechnicianLedger(user.id),
    getTechnicianMovements(user.id),
    getTechnicianPayouts(user.id),
    getTechnicianTickets(user.id),
    getTechnicianWarranties(user.id),
  ]);
  const proofUrls = await getProofUrls(payouts.map((payout) => payout.proof_url));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-extrabold text-balance sm:text-5xl">Halo, {user.full_name?.split(" ")[0] ?? "teknisi"}</h1>
          <p className="max-w-xl text-muted">
            Dana servis ditahan di escrow sampai pekerjaan berjalan. Admin merilisnya ke saldo tersedia, lalu mencairkannya ke rekeningmu.
          </p>
        </div>
        <form action={signOut} className="sm:hidden">
          <Button type="submit" variant="ghost" size="sm">
            Keluar
          </Button>
        </form>
      </div>

      <NotificationList userId={user.id} />

      <div className="grid gap-x-10 gap-y-8 md:grid-cols-3">
        <BalanceFigure title="Tertahan" amount={balance.held} note="Masih di escrow, belum bisa dicairkan." />
        <BalanceFigure title="Tersedia" amount={balance.available} note="Sudah dirilis admin, menunggu dicairkan." />
        <BalanceFigure title="Sudah dicairkan" amount={balance.paidOut} note="Sudah ditransfer ke rekeningmu." />
      </div>

      <section aria-labelledby="tickets-title" className="flex flex-col gap-2">
        <h2 id="tickets-title" className="text-2xl font-bold">
          Tiket saya
        </h2>
        {tickets.length === 0 ? (
          <EmptyState>Belum ada tiket yang ditugaskan padamu.</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="relative flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
                <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                  <Link
                    href={`/technician/tickets/${ticket.id}`}
                    className={cn("font-semibold tabular-nums after:absolute after:inset-0 hover:underline", focusRing)}
                  >
                    Tiket {formatShortId(ticket.id)}
                  </Link>
                  <span className="text-sm text-muted tabular-nums">
                    {SERVICE_TYPE_LABELS[ticket.service_type]} · {formatDateTime(ticket.scheduled_at)} WIB
                  </span>
                </div>
                <BookingStatusBadge status={ticket.status} />
                {ticket.status === "in_progress" && <span className="text-sm text-muted">Unggah bukti kerja</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="warranties-title" className="flex flex-col gap-2">
        <h2 id="warranties-title" className="text-2xl font-bold">
          Garansi pekerjaanmu
        </h2>
        <WarrantyList warranties={warranties} empty="Garansi muncul di sini setelah pelanggan mengonfirmasi pekerjaanmu." />
      </section>

      <section aria-labelledby="claims-title" className="flex flex-col gap-2">
        <h2 id="claims-title" className="text-2xl font-bold">
          Klaim garansi
        </h2>
        <ClaimQueue role="technician" />
      </section>

      <section aria-labelledby="movements-title" className="flex flex-col gap-2">
        <h2 id="movements-title" className="text-2xl font-bold">
          Riwayat mutasi
        </h2>
        {movements.length === 0 ? (
          <EmptyState>Belum ada mutasi. Dana muncul di sini begitu pelanggan membayar tiket yang ditugaskan padamu.</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-border border-y border-border text-sm">
            {movements.map((movement) => (
              <li key={movement.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
                <div className="flex flex-col">
                  <span className="font-medium">{ESCROW_MOVEMENT_LABELS[movement.kind]}</span>
                  <span className="text-muted tabular-nums">
                    {movement.escrow_ledger?.booking_id ? `Tiket ${formatShortId(movement.escrow_ledger.booking_id)} · ` : ""}
                    {formatDateTime(movement.created_at)} WIB
                  </span>
                </div>
                <span className={movement.kind === "refund" ? "font-semibold text-danger tabular-nums" : "font-semibold tabular-nums"}>
                  {movement.kind === "refund" ? "−" : ""}
                  {formatRupiah(movement.technician_amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="ledger-title" className="flex flex-col gap-2">
        <h2 id="ledger-title" className="text-2xl font-bold">
          Dana per tiket
        </h2>
        {ledger.length === 0 ? (
          <EmptyState>Belum ada dana untukmu.</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            {ledger.map((entry) => (
              <li key={entry.id} className="grid gap-x-8 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="flex flex-col gap-0.5">
                  <p className="font-semibold tabular-nums">
                    Tiket {entry.booking_id ? formatShortId(entry.booking_id) : "-"}
                  </p>
                  <p className="text-sm text-muted tabular-nums">
                    Bagianmu {formatRupiah(entry.technician_amount)}, sudah dirilis {formatRupiah(entry.technician_released)}
                  </p>
                  {entry.needs_refund && (
                    <p className="text-sm text-danger">Dibatalkan, dana dikembalikan ke pelanggan. Tidak masuk saldomu.</p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <EscrowStatusBadge status={entry.status} />
                  <span className="text-sm text-muted tabular-nums">{formatDateTime(entry.created_at)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="payouts-title" className="flex flex-col gap-2">
        <h2 id="payouts-title" className="text-2xl font-bold">
          Pencairan
        </h2>
        {payouts.length === 0 ? (
          <EmptyState>Belum ada pencairan. Admin mentransfer manual setelah dana tersedia.</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-border border-y border-border text-sm">
            {payouts.map((payout) => {
              const proof = payout.proof_url ? proofUrls.get(payout.proof_url) : undefined;
              return (
                <li key={payout.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
                  <div className="flex flex-col">
                    <span className="font-semibold tabular-nums">{formatRupiah(payout.amount)}</span>
                    <span className="text-muted tabular-nums">
                      {formatDateTime(payout.processed_at ?? payout.created_at)} WIB
                      {payout.note ? ` · ${payout.note}` : ""}
                    </span>
                  </div>
                  {proof && (
                    <a href={proof} target="_blank" rel="noopener noreferrer" className={actionLinkStyles}>
                      Lihat bukti transfer
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
