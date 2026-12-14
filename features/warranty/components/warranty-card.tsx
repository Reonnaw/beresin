import { Wordmark } from "@/components/layout/wordmark";
import { Card } from "@/components/ui/card";
import { BlockchainBadge } from "@/features/warranty/components/blockchain-badge";
import { WarrantyStatusBadge } from "@/features/warranty/components/warranty-status-badge";
import { explorerTxUrl } from "@/lib/blockchain/explorer";
import { daysLeft, effectiveWarrantyStatus } from "@/lib/blockchain/warranty-dates";
import { formatShortId } from "@/lib/format";
import { createQr } from "@/lib/qr";
import type { Warranty } from "@/types/domain";

const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

type WarrantyCardProps = {
  warranty: Warranty;
  /** Full name when the viewer may see it, otherwise initials. */
  ownerLabel: string;
  /** Initials of the technician ("R. P."), or null for an order. */
  technicianLabel: string | null;
  /** Where the QR code points: {site}/garansi/{warranty id}. */
  verifyUrl: string;
  now: Date;
};

function deviceSummary(warranty: Warranty): string {
  const info = warranty.device_info;
  if (info && typeof info === "object" && !Array.isArray(info) && typeof info.summary === "string") return info.summary;
  return "-";
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

/**
 * The digital warranty card. Prints on its own (see the print rules in globals.css): the `warranty-print` class is what
 * those rules look for. Colours come from tokens, so it follows the theme on screen and is forced light on paper.
 */
export function WarrantyCard({ warranty, ownerLabel, technicianLabel, verifyUrl, now }: WarrantyCardProps) {
  const qr = createQr(verifyUrl);
  const txUrl = warranty.blockchain_status === "confirmed" ? explorerTxUrl(warranty.blockchain_network, warranty.tx_hash) : null;
  const status = effectiveWarrantyStatus(warranty, now);
  const part = new Date(warranty.part_warranty_expires_at);
  const service = warranty.service_warranty_expires_at ? new Date(warranty.service_warranty_expires_at) : null;
  const reference = warranty.booking_id ? `Tiket #${formatShortId(warranty.booking_id)}` : `Pesanan #${formatShortId(warranty.order_id ?? "")}`;

  return (
    <Card className="warranty-print flex flex-col gap-6 p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="flex flex-col gap-1">
          <p className="font-display text-2xl font-bold tracking-tight">
            <Wordmark />
          </p>
          <p className="text-sm text-muted">Kartu Garansi Digital</p>
        </div>
        <div className="flex flex-col items-end gap-1 text-right">
          <p className="text-xs text-muted">Nomor garansi</p>
          <p className="font-display text-xl font-extrabold tabular-nums">{warranty.warranty_code}</p>
          <WarrantyStatusBadge status={status} />
        </div>
      </div>

      <div className="grid gap-8 sm:grid-cols-[minmax(0,1fr)_auto]">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr] sm:content-start">
          <Row label="Pemilik">{ownerLabel}</Row>
          <Row label="Cakupan">{deviceSummary(warranty)}</Row>
          <Row label="Referensi">
            <span className="tabular-nums">{reference}</span>
          </Row>
          {technicianLabel && <Row label="Teknisi">{technicianLabel}</Row>}
          <Row label="Diterbitkan">
            <span className="tabular-nums">{dateFormat.format(new Date(warranty.issued_at))}</span>
          </Row>
          {service && (
            <Row label="Garansi jasa">
              <span className="tabular-nums">
                sampai {dateFormat.format(service)}
                {status === "active" && service.getTime() > now.getTime() && ` (${daysLeft(service, now)} hari lagi)`}
              </span>
            </Row>
          )}
          <Row label="Garansi part">
            <span className="tabular-nums">
              sampai {dateFormat.format(part)}
              {status === "active" && part.getTime() > now.getTime() && ` (${daysLeft(part, now)} hari lagi)`}
            </span>
          </Row>
        </dl>
        <figure className="flex flex-col items-center gap-2">
          <div className="rounded-sm border border-border bg-white p-3">
            <svg viewBox={`0 0 ${qr.size} ${qr.size}`} className="size-36 text-[#14171f]" role="img" aria-label="QR code verifikasi garansi" shapeRendering="crispEdges">
              <path d={qr.path} fill="currentColor" />
            </svg>
          </div>
          <figcaption className="text-xs text-muted">Pindai untuk verifikasi</figcaption>
        </figure>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-4 text-sm">
        <span className="text-muted">Pencatatan blockchain</span>
        <BlockchainBadge status={warranty.blockchain_status} network={warranty.blockchain_network} />
        {txUrl && (
          <a href={txUrl} target="_blank" rel="noopener noreferrer" className="text-xs underline underline-offset-2">
            Lihat transaksi
          </a>
        )}
        <span className="ml-auto max-w-full text-xs break-all text-muted tabular-nums">Hash bukti: {warranty.proof_hash.slice(0, 12)}…{warranty.proof_hash.slice(-8)}</span>
      </div>
    </Card>
  );
}
