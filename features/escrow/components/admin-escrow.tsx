import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip } from "@/components/ui/filter-chip";
import { actionLinkStyles } from "@/components/ui/text-link";
import { requireAdmin } from "@/features/auth/services/auth-service";
import { EscrowActions } from "@/features/escrow/components/escrow-actions";
import { EscrowStatusBadge } from "@/features/escrow/components/escrow-status-badge";
import { PayoutForm } from "@/features/escrow/components/payout-form";
import { summarizeLedger } from "@/features/escrow/lib/balance";
import { allowedEscrowActions } from "@/features/escrow/lib/escrow-rules";
import {
  type AdminLedgerEntry,
  type AdminLedgerFilter,
  getAdminLedger,
  getLedgerAmounts,
  getProofUrls,
  getRecentPayouts,
  getTechnicianBalances,
} from "@/features/escrow/services/escrow-service";
import { ESCROW_STATUS_LABELS, ESCROW_STATUSES } from "@/lib/constants/escrow";
import { formatDateTime, formatRupiah, formatShortId } from "@/lib/format";
import { firstParam } from "@/lib/search-params";

function Figure({ title, value, note }: { title: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 border-t-2 border-foreground pt-3">
      <p className="text-sm text-muted">{title}</p>
      <p className="font-display text-2xl font-extrabold tabular-nums">{value}</p>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  );
}

function LedgerRow({ entry }: { entry: AdminLedgerEntry }) {
  const parentStatus = entry.orders?.status ?? entry.service_bookings?.status ?? null;
  const reference = entry.order_id ?? entry.booking_id ?? "";
  const subject = `dana ${entry.order_id ? "pesanan" : "tiket"} ${formatShortId(reference)}`;
  const allowed = allowedEscrowActions(entry, parentStatus);

  return (
    <li className="grid gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_16rem]">
      <div className="flex flex-col gap-1">
        <p className="font-semibold tabular-nums">
          {entry.order_id ? "Pesanan" : "Tiket servis"} {formatShortId(reference)}{" "}
          <span className="font-normal text-muted">{formatDateTime(entry.held_at)}</span>
        </p>
        <p className="text-sm text-muted">
          {entry.technician_id ? `Teknisi: ${entry.profiles?.full_name ?? "Tanpa nama"}` : "Tanpa teknisi (spare part)"}
          {parentStatus && ` · status induk: ${parentStatus}`}
        </p>
        {entry.needs_refund && <p className="text-sm text-danger">{entry.note}</p>}
        {!entry.needs_refund && entry.note && <p className="text-sm text-muted">{entry.note}</p>}
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm tabular-nums">
        <dt className="text-muted">Total</dt>
        <dd className="font-semibold">{formatRupiah(entry.total_amount)}</dd>
        <dt className="text-muted">Part</dt>
        <dd>{formatRupiah(entry.part_amount)}</dd>
        <dt className="text-muted">Fee platform</dt>
        <dd>{formatRupiah(entry.platform_fee)}</dd>
        <dt className="text-muted">Bagian teknisi</dt>
        <dd>
          {formatRupiah(entry.technician_amount)}
          {entry.technician_released > 0 && (
            <span className="text-muted"> (dirilis {formatRupiah(entry.technician_released)})</span>
          )}
        </dd>
        {entry.refunded_amount !== null && (
          <>
            <dt className="text-muted">Dikembalikan</dt>
            <dd>{formatRupiah(entry.refunded_amount)}</dd>
          </>
        )}
      </dl>

      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <EscrowStatusBadge status={entry.status} />
        </div>
        <EscrowActions
          ledgerId={entry.id}
          subject={subject}
          allowed={allowed}
          remaining={entry.technician_amount - entry.technician_released}
        />
      </div>
    </li>
  );
}

export async function AdminEscrow({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/escrow");
  const requested = firstParam((await searchParams).status);
  const filter: AdminLedgerFilter | undefined =
    requested === "needs_refund" ? "needs_refund" : ESCROW_STATUSES.find((value) => value === requested);

  const [ledger, amounts, technicians, payouts] = await Promise.all([
    getAdminLedger(filter),
    getLedgerAmounts(),
    getTechnicianBalances(),
    getRecentPayouts(),
  ]);
  const summary = summarizeLedger(amounts);
  const proofUrls = await getProofUrls(payouts.map((payout) => payout.proof_url));

  return (
    <div className="flex flex-col gap-14">
      <section aria-label="Ringkasan escrow" className="grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-5">
        <Figure title="Ditahan" value={formatRupiah(summary.held)} note="Masih di escrow" />
        <Figure
          title="Perlu refund"
          value={formatRupiah(summary.needsRefundTotal)}
          note={`${summary.needsRefundCount} pembayaran`}
        />
        <Figure title="Dirilis ke teknisi" value={formatRupiah(summary.releasedToTechnicians)} />
        <Figure title="Pendapatan toko" value={formatRupiah(summary.shopEarned)} note="Part dan fee, setelah rilis penuh" />
        <Figure title="Dikembalikan" value={formatRupiah(summary.refunded)} />
      </section>

      <section aria-labelledby="ledger-title" className="flex flex-col gap-4">
        <h2 id="ledger-title" className="text-2xl font-bold">
          Ledger escrow
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Status escrow">
          <FilterChip href="/admin/escrow" active={!filter}>
            Semua
          </FilterChip>
          <FilterChip href="/admin/escrow?status=needs_refund" active={filter === "needs_refund"}>
            Perlu refund
          </FilterChip>
          {ESCROW_STATUSES.map((value) => (
            <FilterChip key={value} href={`/admin/escrow?status=${value}`} active={filter === value}>
              {ESCROW_STATUS_LABELS[value]}
            </FilterChip>
          ))}
        </div>
        {ledger.length === 0 ? (
          <EmptyState>
            {filter
              ? "Tidak ada dana dengan status ini."
              : "Belum ada dana di escrow. Pembayaran yang berhasil muncul di sini otomatis."}
          </EmptyState>
        ) : (
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            {ledger.map((entry) => (
              <LedgerRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="payout-title" className="grid gap-x-16 gap-y-10 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 id="payout-title" className="text-2xl font-bold">
            Pencairan ke teknisi
          </h2>
          <p className="max-w-xl text-sm text-muted">
            Transfer dulu ke rekening teknisi, lalu catat di sini beserta bukti transfernya. Jumlahnya langsung mengurangi saldo tersedia.
          </p>
          <PayoutForm
            technicians={technicians.map((technician) => ({
              id: technician.id,
              name: technician.full_name ?? "Tanpa nama",
              available: technician.balance.available,
            }))}
          />
        </div>

        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-bold">Pencairan terakhir</h2>
          {payouts.length === 0 ? (
            <EmptyState>Belum ada pencairan.</EmptyState>
          ) : (
            <ul className="flex flex-col divide-y divide-border border-y border-border text-sm">
              {payouts.map((payout) => {
                const proof = payout.proof_url ? proofUrls.get(payout.proof_url) : undefined;
                return (
                  <li key={payout.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
                    <div className="flex flex-col">
                      <span className="font-semibold tabular-nums">
                        {formatRupiah(payout.amount)} <span className="font-normal">ke {payout.profiles?.full_name ?? "teknisi"}</span>
                      </span>
                      <span className="text-muted tabular-nums">
                        {formatDateTime(payout.processed_at ?? payout.created_at)} WIB
                        {payout.note ? ` · ${payout.note}` : ""}
                      </span>
                    </div>
                    {proof && (
                      <a href={proof} target="_blank" rel="noopener noreferrer" className={actionLinkStyles}>
                        Lihat bukti
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
