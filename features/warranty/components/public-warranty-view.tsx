import { notFound } from "next/navigation";

import { getCurrentUser } from "@/features/auth/services/auth-service";
import { BlockchainPanel } from "@/features/warranty/components/blockchain-panel";
import { ClaimSection } from "@/features/warranty/components/claim-section";
import { MediaGrid } from "@/features/warranty/components/media-grid";
import { VerificationBanner } from "@/features/warranty/components/verification-banner";
import type { PublicWarranty } from "@/features/warranty/lib/public-warranty";
import { getPublicProofMedia, getPublicWarranty, getReadableWarrantyOwner, type MediaLink } from "@/features/warranty/services/claim-service";
import { MODULE_LABELS } from "@/lib/constants/modules";
import { isUuid } from "@/lib/uuid";

const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="shrink-0 text-sm text-muted sm:w-44">{label}</dt>
      <dd className="min-w-0 flex-1 text-sm">{children}</dd>
    </div>
  );
}

function moduleLabel(module: string): string {
  return (MODULE_LABELS as Record<string, string>)[module] ?? module;
}

type ContentProps = { warranty: PublicWarranty; media: MediaLink[]; viewerId: string | null; ownerId: string | null; now: Date };

/** Everything on the page, from data already read. Kept apart from the fetching so it can be rendered on its own. */
export function PublicWarrantyContent({ warranty, media, viewerId, ownerId, now }: ContentProps) {
  const worked = new Date(warranty.workSubmittedAt ?? warranty.issuedAt);

  return (
    <div className="flex flex-col gap-6">
      <VerificationBanner warranty={warranty} now={now} />

      <section aria-labelledby="device-title" className="flex flex-col gap-4 rounded-md border border-border bg-surface p-6">
        <h2 id="device-title" className="text-xl font-bold">
          Perangkat dan pengerjaan
        </h2>
        <dl className="flex flex-col gap-3">
          <Row label="Pemilik">{warranty.customerInitials ?? "-"}</Row>
          <Row label="Perangkat">{warranty.laptopModel ?? "Tidak tercatat"}</Row>
          <Row label="Pekerjaan">{warranty.deviceSummary ?? "-"}</Row>
          {warranty.modules.length > 0 && <Row label="Modul ditangani">{warranty.modules.map(moduleLabel).join(", ")}</Row>}
          {warranty.parts.length > 0 && (
            <Row label="Spare part diganti">
              <ul className="flex flex-col gap-0.5">
                {warranty.parts.map((part, index) => (
                  <li key={`${part.name}-${index}`}>
                    {part.name} <span className="text-muted tabular-nums">×{part.quantity}{part.warrantyDays !== null && `, garansi ${part.warrantyDays} hari`}</span>
                  </li>
                ))}
              </ul>
            </Row>
          )}
          <Row label="Teknisi penanggung jawab">{warranty.technicianName ?? "Tim Beresin"}</Row>
          <Row label="Bengkel">Beresin (resmi)</Row>
          <Row label="Tanggal pengerjaan">{dateFormat.format(worked)}</Row>
        </dl>
      </section>

      <section aria-labelledby="proof-title" className="flex flex-col gap-4 rounded-md border border-border bg-surface p-6">
        <h2 id="proof-title" className="text-xl font-bold">
          Bukti kerja terverifikasi
        </h2>
        {warranty.actionNotes && <p className="text-sm whitespace-pre-line">{warranty.actionNotes}</p>}
        <MediaGrid media={media} label="Foto dan video serah terima" noun="serah terima" />
        <p className="text-sm text-muted">
          Foto, video, dan catatan ini dikirim teknisi lalu dikonfirmasi pelanggan. Sidik jarinya dicatat pada panel di bawah.
        </p>
      </section>

      <BlockchainPanel warranty={warranty} />
      <ClaimSection warranty={warranty} viewerId={viewerId} ownerId={ownerId} />
    </div>
  );
}

/**
 * The public verification page of one warranty: anyone with the link (the QR code on the card) can check that it is real,
 * still valid, and that the evidence behind it was recorded unchanged. No login. The customer appears as initials only;
 * phone, e-mail and address are not even read here (see get_public_warranty).
 */
export async function PublicWarrantyView({ params }: { params: Promise<{ uuid: string }> }) {
  const { uuid } = await params;
  if (!isUuid(uuid)) notFound();

  const warranty = await getPublicWarranty(uuid);
  if (!warranty) notFound();

  const [user, media] = await Promise.all([getCurrentUser(), getPublicProofMedia(uuid)]);
  // Only people who may read the row (the customer, the technician, admins) can compare ids; a stranger gets null.
  const ownerId = user ? await getReadableWarrantyOwner(uuid) : null;
  return <PublicWarrantyContent warranty={warranty} media={media} viewerId={user?.id ?? null} ownerId={ownerId} now={new Date()} />;
}
