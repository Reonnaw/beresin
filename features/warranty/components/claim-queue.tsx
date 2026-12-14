import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { actionLinkStyles } from "@/components/ui/text-link";
import { CustomerContact } from "@/features/admin/components/customer-contact";
import { ClaimReviewForm } from "@/features/warranty/components/claim-review-form";
import { ClaimStatusBadge } from "@/features/warranty/components/claim-status-badge";
import { MediaGrid } from "@/features/warranty/components/media-grid";
import { getClaimantContacts, getClaimEvidence, getClaims, type ClaimRow } from "@/features/warranty/services/claim-service";
import { formatDateTime, formatShortId } from "@/lib/format";

const OPEN = new Set(["submitted", "reviewing"]);

function summary(claim: ClaimRow): string {
  const info = claim.warranty?.device_info;
  return info && typeof info === "object" && !Array.isArray(info) && typeof (info as { summary?: unknown }).summary === "string"
    ? (info as { summary: string }).summary
    : "Garansi Beresin";
}

/**
 * Warranty claims for staff. An admin sees every claim and the customer's contact; a technician sees the claims on their
 * own work (row level security) and not the customer's profile. Open claims come first, with the reviewer's controls.
 */
export async function ClaimQueue({ role }: { role: "admin" | "technician" }) {
  const claims = await getClaims();
  if (claims.length === 0) return <EmptyState>Belum ada klaim garansi.</EmptyState>;

  const [contacts, evidence] = await Promise.all([
    role === "admin" ? getClaimantContacts([...new Set(claims.map((claim) => claim.claimant_id))]) : Promise.resolve(new Map()),
    getClaimEvidence(claims.flatMap((claim) => claim.evidence_urls)),
  ]);
  const evidenceByPath = new Map(evidence.map((item) => [item.path, item]));
  const ordered = [...claims.filter((claim) => OPEN.has(claim.status)), ...claims.filter((claim) => !OPEN.has(claim.status))];

  return (
    <ul className="flex flex-col gap-4">
      {ordered.map((claim) => {
        const contact = contacts.get(claim.claimant_id);
        const media = claim.evidence_urls.flatMap((path) => evidenceByPath.get(path) ?? []);
        return (
          <li key={claim.id} className="flex flex-col gap-3 rounded-md border border-border bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="font-semibold tabular-nums">
                  {claim.warranty?.warranty_code ?? "Garansi"}
                  {claim.warranty?.booking_id && <span className="font-normal text-muted"> · Tiket {formatShortId(claim.warranty.booking_id)}</span>}
                  {claim.warranty?.order_id && <span className="font-normal text-muted"> · Pesanan {formatShortId(claim.warranty.order_id)}</span>}
                </p>
                <p className="text-sm text-muted">{summary(claim)}</p>
                <p className="text-xs text-muted tabular-nums">Diajukan {formatDateTime(claim.created_at)} WIB</p>
              </div>
              <ClaimStatusBadge status={claim.status} />
            </div>

            {contact && <CustomerContact profile={contact} />}
            <p className="text-sm whitespace-pre-line">{claim.complaint_description}</p>
            <MediaGrid media={media} label="Foto dan video kendala" noun="kendala" />

            {claim.technician_notes && (
              <p className="text-sm text-muted">
                <span className="font-semibold text-foreground">Catatan:</span> {claim.technician_notes}
              </p>
            )}
            {claim.rework_booking_id && (
              <p className="text-sm text-muted tabular-nums">Tiket servis ulang: #{formatShortId(claim.rework_booking_id)}</p>
            )}
            <Link href={`/garansi/${claim.warranty_id}`} className={actionLinkStyles}>
              Buka halaman verifikasi
            </Link>

            {OPEN.has(claim.status) && <ClaimReviewForm claimId={claim.id} status={claim.status} />}
          </li>
        );
      })}
    </ul>
  );
}
