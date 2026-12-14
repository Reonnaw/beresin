import Image from "next/image";

import { ConfirmWorkButton } from "@/features/warranty/components/confirm-work-button";
import type { WorkKind } from "@/features/warranty/lib/work-proof-input";
import { getProofMedia, getWorkProof } from "@/features/warranty/services/warranty-service";
import { formatDateTime } from "@/lib/format";

type ProofReviewProps = {
  kind: WorkKind;
  targetId: string;
  /** The customer sees the confirm button; technicians and admins only look. */
  canConfirm: boolean;
  /** Who did the work, as shown in the heading line ("Rizky P."), or "Admin" for an order. */
  workerLabel?: string;
};

/** The submitted proof: what was done, the photos and videos, and (for the customer) the confirm button. */
export async function ProofReview({ kind, targetId, canConfirm, workerLabel }: ProofReviewProps) {
  const proof = await getWorkProof(kind, targetId);
  if (!proof) return null;
  const media = await getProofMedia(proof.media_urls);

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4">
      <div>
        <h3 className="text-base font-bold">{kind === "booking" ? "Yang dikerjakan teknisi" : "Bukti pengiriman dan pemasangan"}</h3>
        <p className="text-sm text-muted tabular-nums">
          {workerLabel ? `${workerLabel} mengirim bukti pada ` : "Bukti dikirim pada "}
          {formatDateTime(proof.submitted_at)} WIB.
          {canConfirm && !proof.customer_confirmed_at && " Periksa buktinya sebelum mengonfirmasi."}
          {proof.customer_confirmed_at && ` Dikonfirmasi pelanggan ${formatDateTime(proof.customer_confirmed_at)} WIB.`}
        </p>
      </div>
      <p className="text-sm whitespace-pre-line">{proof.action_notes}</p>
      {media.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Bukti foto dan video">
          {media.map((item, index) => (
            <li key={item.path} className="overflow-hidden rounded-sm border border-border bg-surface-muted">
              {item.video ? (
                <video src={item.url} controls preload="metadata" className="aspect-4/3 w-full object-cover" aria-label={`Video bukti ${index + 1}`} />
              ) : (
                <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Buka foto bukti ${index + 1}`}>
                  {/* Signed Storage URLs change every request, so there is nothing for the image optimiser to cache. */}
                  <Image src={item.url} alt={`Foto bukti ${index + 1}`} width={400} height={300} unoptimized className="aspect-4/3 w-full object-cover" />
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      {canConfirm && !proof.customer_confirmed_at && (
        <>
          <p className="text-sm text-muted">
            Dengan konfirmasi, pekerjaan dinyatakan selesai, kartu garansi terbit, dan dana escrow diteruskan ke teknisi.
          </p>
          <ConfirmWorkButton kind={kind} targetId={targetId} />
        </>
      )}
    </div>
  );
}
