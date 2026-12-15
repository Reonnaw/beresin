import Link from "next/link";
import { notFound } from "next/navigation";

import { actionLinkStyles } from "@/components/ui/text-link";
import { requireUser } from "@/features/auth/services/auth-service";
import { PrintButton } from "@/features/warranty/components/print-button";
import { WarrantyCard } from "@/features/warranty/components/warranty-card";
import { getPublicWarrantyInitials, getWarranty } from "@/features/warranty/services/warranty-service";
import { isUuid } from "@/lib/uuid";
import { siteUrl, warrantyUrl } from "@/lib/site-url";

/**
 * One warranty card with its print button. The warranty's customer, its technician and admins can open it (the
 * database decides); everybody else gets a 404.
 */
export async function WarrantyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/account/warranties/${id}`);
  if (!isUuid(id)) notFound();
  const warranty = await getWarranty(id);
  if (!warranty) notFound();

  const [origin, initials] = await Promise.all([siteUrl(), getPublicWarrantyInitials(id)]);
  // The customer's own name for the customer and admins; the technician only gets initials.
  const ownerLabel = warranty.customer?.full_name ?? initials.customer ?? "-";
  const now = new Date();

  return (
    <div className="flex flex-col gap-6">
      <WarrantyCard
        warranty={warranty}
        ownerLabel={user.id === warranty.customer_id || user.role === "admin" ? ownerLabel : (initials.customer ?? "-")}
        technicianLabel={warranty.technician_id ? (initials.technician ?? "-") : null}
        verifyUrl={warrantyUrl(origin, warranty.id)}
        now={now}
      />
      <div className="flex flex-wrap items-center gap-3">
        <PrintButton />
        <Link href={`/garansi/${warranty.id}`} className={actionLinkStyles}>
          Halaman verifikasi publik
        </Link>
        <p className="text-sm text-muted">Pilih &quot;Simpan sebagai PDF&quot; di dialog cetak untuk menyimpan salinan digital.</p>
      </div>
    </div>
  );
}
