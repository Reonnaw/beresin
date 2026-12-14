import { CopyButton } from "@/features/warranty/components/copy-button";
import { publicExplorerUrl, type PublicWarranty } from "@/features/warranty/lib/public-warranty";
import { actionLinkStyles } from "@/components/ui/text-link";
import { Badge, type BadgeTone } from "@/components/ui/badge";

const dateTimeFormat = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "medium", timeZone: "Asia/Jakarta" });

const NETWORK_LABELS: Record<string, string> = {
  "polygon-amoy": "Polygon Amoy (jaringan uji)",
  polygon: "Polygon",
  mock: "Simulasi (tidak ditulis ke blockchain)",
};

function statusOf(warranty: PublicWarranty): { label: string; tone: BadgeTone } {
  switch (warranty.blockchainStatus) {
    case "confirmed":
      return warranty.blockchainNetwork === "mock"
        ? { label: "Tercatat (simulasi)", tone: "neutral" }
        : { label: "Terkonfirmasi On-Chain", tone: "success" };
    case "failed":
      return { label: "Pencatatan gagal", tone: "danger" };
    default:
      return { label: "Dalam Antrean", tone: "neutral" };
  }
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-4">
      <dt className="shrink-0 text-sm text-muted sm:w-48">{label}</dt>
      <dd className="min-w-0 flex-1 text-sm">{children}</dd>
    </div>
  );
}

function Hash({ value, label }: { value: string; label: string }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 break-all rounded-sm bg-surface-muted px-1.5 py-1 text-xs">{value}</code>
      <CopyButton value={value} label={label} />
    </span>
  );
}

/** The fingerprint of the evidence and, once it is written, where on the chain anyone can check it. */
export function BlockchainPanel({ warranty }: { warranty: PublicWarranty }) {
  const status = statusOf(warranty);
  const explorer = publicExplorerUrl(warranty);
  const onChain = warranty.blockchainStatus === "confirmed" && warranty.blockchainNetwork !== "mock";

  return (
    <section aria-labelledby="chain-title" className="flex flex-col gap-4 rounded-md border border-border bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="chain-title" className="text-xl font-bold">
          Tercatat di Blockchain
        </h2>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <dl className="flex flex-col gap-3">
        <Row label="Sidik jari bukti (SHA-256)">
          <Hash value={warranty.proofHash} label="hash bukti" />
        </Row>
        {warranty.txHash && (
          <Row label="Hash transaksi">
            <Hash value={warranty.txHash} label="hash transaksi" />
          </Row>
        )}
        {warranty.blockNumber !== null && <Row label="Nomor blok"><span className="tabular-nums">{warranty.blockNumber.toLocaleString("id-ID")}</span></Row>}
        {warranty.blockTimestamp && (
          <Row label="Waktu blok">
            <span className="tabular-nums">{dateTimeFormat.format(new Date(warranty.blockTimestamp))} WIB</span>
          </Row>
        )}
        <Row label="Jaringan">{NETWORK_LABELS[warranty.blockchainNetwork] ?? warranty.blockchainNetwork}</Row>
      </dl>

      {explorer && (
        <a href={explorer} target="_blank" rel="noopener noreferrer" className={actionLinkStyles}>
          Lihat transaksi di Polygonscan (tab baru) ↗
        </a>
      )}
      {onChain && (
        <p className="text-sm text-muted">
          Cara memeriksa: buka transaksi di Polygonscan. Isi kolom &quot;Input Data&quot; harus sama dengan sidik jari bukti di atas. Dengan begitu bukti
          pekerjaan terbukti tidak diubah sejak dicatat.
        </p>
      )}
      {warranty.blockchainNetwork === "mock" && warranty.blockchainStatus === "confirmed" && (
        <p className="text-sm text-muted">Pencatatan ini simulasi untuk pengembangan dan tidak ada di blockchain.</p>
      )}
      {warranty.blockchainStatus !== "confirmed" && warranty.blockchainStatus !== "failed" && (
        <p className="text-sm text-muted">Sidik jari bukti sedang menunggu dicatat. Muat ulang halaman ini beberapa saat lagi.</p>
      )}
    </section>
  );
}
