import Link from "next/link";

import { buttonStyles } from "@/components/ui/button";
import { ClaimForm } from "@/features/warranty/components/claim-form";
import { claimAvailability, CLAIM_STATUS_LABELS, loginUrlFor, type PublicWarranty } from "@/features/warranty/lib/public-warranty";

const dateFormat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

function History({ warranty }: { warranty: PublicWarranty }) {
  if (warranty.claims.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-4">
      <h3 className="text-base font-bold">Riwayat klaim</h3>
      <ul className="flex flex-col divide-y divide-border text-sm">
        {warranty.claims.map((claim, index) => (
          <li key={`${claim.createdAt}-${index}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-2">
            <span className="font-medium">{CLAIM_STATUS_LABELS[claim.status]}</span>
            <span className="text-muted tabular-nums">
              Diajukan {dateFormat.format(new Date(claim.createdAt))}
              {claim.updatedAt !== claim.createdAt && `, diperbarui ${dateFormat.format(new Date(claim.updatedAt))}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * What a visitor can do about a problem with the work: sign in and claim (the button is for the registered owner only),
 * or read why not. `viewerId` is the signed-in user, `ownerId` the warranty's customer when the viewer may read the row.
 */
export function ClaimSection({ warranty, viewerId, ownerId }: { warranty: PublicWarranty; viewerId: string | null; ownerId: string | null }) {
  const availability = claimAvailability(warranty.status, viewerId, ownerId);

  return (
    <section aria-labelledby="claim-title" className="flex flex-col gap-4 rounded-md border border-border bg-surface p-6">
      <h2 id="claim-title" className="text-xl font-bold">
        Klaim garansi
      </h2>

      {availability.kind === "claim" && (
        <details className="group flex flex-col gap-4">
          <summary className={buttonStyles({ variant: "accent", size: "lg", className: "cursor-pointer self-start list-none [&::-webkit-details-marker]:hidden" })}>
            Ajukan Klaim Garansi
          </summary>
          <div className="pt-4">
            <p className="mb-4 text-sm text-muted">
              Klaim yang disetujui membuka tiket servis ulang gratis. Garansi ditandai &quot;dalam klaim&quot; selama klaim diproses.
            </p>
            <ClaimForm warrantyId={warranty.id} />
          </div>
        </details>
      )}
      {availability.kind === "login" && (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted">Pemilik garansi dapat mengajukan klaim jika masalah yang sama muncul lagi selama masa garansi.</p>
          <Link href={loginUrlFor(warranty.id)} className={buttonStyles({ variant: "accent", size: "lg" })}>
            Masuk untuk mengajukan klaim
          </Link>
        </div>
      )}
      {availability.kind === "not-owner" && (
        <p className="text-sm text-muted">Hanya pemilik terdaftar garansi ini yang dapat mengajukan klaim.</p>
      )}
      {availability.kind === "in-claim" && <p className="text-sm text-muted">Garansi ini sedang dalam proses klaim.</p>}
      {availability.kind === "closed" && (
        <p className="text-sm text-muted">
          {availability.reason === "expired" ? "Masa garansi sudah berakhir, klaim baru tidak dapat diajukan." : "Garansi ini sudah tidak berlaku."}
        </p>
      )}

      <History warranty={warranty} />
    </section>
  );
}
