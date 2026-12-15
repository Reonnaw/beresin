import { PUBLIC_STATUS_LABELS, type PublicWarranty } from "@/features/warranty/lib/public-warranty";
import { daysLeft } from "@/lib/blockchain/warranty-dates";
import { cn } from "@/lib/cn";
import type { WarrantyStatus } from "@/types/domain";

const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

const TONES = {
  active: "border-success/30 bg-success/10 text-success",
  expired: "border-border bg-surface-muted text-muted",
  claimed: "border-accent bg-accent text-accent-foreground",
  void: "border-danger/30 bg-danger/10 text-danger",
} as const satisfies Record<WarrantyStatus, string>;

const EXPLANATIONS = {
  active: "Garansi ini sah dan masih berlaku.",
  expired: "Masa garansi sudah berakhir.",
  claimed: "Pemilik sedang mengajukan klaim atas garansi ini.",
  void: "Garansi ini sudah tidak berlaku.",
} as const satisfies Record<WarrantyStatus, string>;

function Period({ title, expiresAt, now }: { title: string; expiresAt: string; now: Date }) {
  const end = new Date(expiresAt);
  const left = daysLeft(end, now);
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted">{title}</dt>
      <dd className="font-semibold tabular-nums">
        {left > 0 ? `${left} hari lagi` : "Sudah berakhir"}
        <span className="block text-sm font-normal text-muted">sampai {dateFormat.format(end)}</span>
      </dd>
    </div>
  );
}

/** The first thing a visitor reads: is this warranty valid right now, and for how long. */
export function VerificationBanner({ warranty, now }: { warranty: PublicWarranty; now: Date }) {
  return (
    <section aria-labelledby="status-title" className="flex flex-col gap-5 rounded-md border border-border bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="status-title" className="text-sm text-muted">
            Status garansi
          </h2>
          <p className="font-display text-lg font-bold tabular-nums">{warranty.code}</p>
        </div>
        <p className={cn("rounded-sm border px-3 py-1.5 text-sm font-bold tracking-wide", TONES[warranty.status])}>
          {PUBLIC_STATUS_LABELS[warranty.status]}
        </p>
      </div>
      <p className="text-sm text-muted">{EXPLANATIONS[warranty.status]}</p>
      <dl className="grid gap-5 sm:grid-cols-2">
        {warranty.serviceExpiresAt ? (
          <Period title="Garansi jasa servis (30 hari)" expiresAt={warranty.serviceExpiresAt} now={now} />
        ) : (
          <div className="flex flex-col gap-0.5">
            <dt className="text-sm text-muted">Garansi jasa servis</dt>
            <dd className="text-sm text-muted">Tidak ada (hanya pengiriman part)</dd>
          </div>
        )}
        <Period title="Garansi spare part" expiresAt={warranty.partExpiresAt} now={now} />
      </dl>
    </section>
  );
}
