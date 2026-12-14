import Link from "next/link";
import { notFound } from "next/navigation";

import { Card } from "@/components/ui/card";
import { inlineLinkStyles } from "@/components/ui/text-link";
import { requireUser } from "@/features/auth/services/auth-service";
import { ClearCart } from "@/features/checkout/components/clear-cart";
import { OrderStatusBadge } from "@/features/checkout/components/order-status-badge";
import { getOrder } from "@/features/checkout/services/order-service";
import { PayButton } from "@/features/payments/components/pay-button";
import { ProofReview } from "@/features/warranty/components/proof-review";
import { getWarrantyIdByOrder } from "@/features/warranty/services/warranty-service";
import { actionLinkStyles } from "@/components/ui/text-link";
import { RefreshWhilePending } from "@/features/payments/components/refresh-while-pending";
import { formatDateTime, formatRupiah, formatShortId } from "@/lib/format";
import { firstParam } from "@/lib/search-params";
import type { OrderWithItems } from "@/types/domain";

/** What happens next, in one sentence per status. */
function statusMessage(order: OrderWithItems): string {
  switch (order.status) {
    case "pending":
      return "Pesananmu tercatat dan stoknya sudah kami sisihkan. Part dikirim setelah pembayaran diterima.";
    case "dibayar_escrow":
      return "Pembayaran diterima dan ditahan aman di escrow Beresin. Part sedang kami siapkan; dana baru diteruskan setelah pesanan kamu terima.";
    case "paid":
      return "Pembayaran diterima. Part sedang kami siapkan untuk dikirim.";
    case "shipped":
      return "Part sedang dalam perjalanan ke alamatmu.";
    case "menunggu_konfirmasi":
      return "Toko sudah mengirim bukti pengiriman. Periksa buktinya, lalu konfirmasi supaya garansi part terbit dan dana diteruskan.";
    case "delivered":
      return "Part sudah diterima. Kamu bisa menulis ulasan di halaman part-nya.";
    case "cancelled":
      return order.paid_at
        ? "Pesanan dibatalkan setelah dibayar. Admin akan memproses pengembalian dana."
        : "Pesanan ini dibatalkan dan tidak perlu dibayar.";
  }
}

export async function OrderDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const user = await requireUser(`/account/orders/${id}`);
  const [order, query, warrantyId] = await Promise.all([getOrder(id), searchParams, getWarrantyIdByOrder(id)]);
  // Admins can read every order through RLS, but this page is the buyer's.
  if (!order || order.user_id !== user.id) notFound();

  return (
    <div className="flex flex-col gap-8">
      {firstParam(query.new) && <ClearCart />}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold tabular-nums sm:text-4xl">Pesanan {formatShortId(order.id)}</h1>
          <OrderStatusBadge status={order.status} />
        </div>
        <p className="max-w-xl text-muted">{statusMessage(order)}</p>
      </div>

      {order.status === "pending" && (
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm text-muted">Yang harus dibayar</p>
            <p className="text-2xl font-semibold tabular-nums">{formatRupiah(order.total_amount)}</p>
          </div>
          <PayButton kind="order" targetId={order.id} />
        </Card>
      )}
      {order.status === "pending" && firstParam(query.payment) === "finish" && (
        <>
          <RefreshWhilePending />
          <p role="status" className="rounded-sm border border-border bg-surface-muted p-3 text-sm text-muted">
            Kami sedang memverifikasi pembayaranmu. Halaman ini diperbarui otomatis begitu Midtrans mengonfirmasi.
          </p>
        </>
      )}

      {order.status === "menunggu_konfirmasi" && <ProofReview kind="order" targetId={order.id} canConfirm workerLabel="Toko" />}
      {order.status === "delivered" && warrantyId && (
        <Link href={`/account/warranties/${warrantyId}`} className={actionLinkStyles}>
          Lihat kartu garansi part
        </Link>
      )}

      <section aria-labelledby="order-items" className="flex flex-col gap-3">
        <h2 id="order-items" className="text-lg font-bold">
          Isi pesanan
        </h2>
        <ul className="flex flex-col divide-y divide-border border-y border-border text-sm">
          {order.order_items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 py-3">
              <span>
                <Link href={`/spare-parts/${encodeURIComponent(item.spare_parts.sku)}`} className={inlineLinkStyles}>
                  {item.spare_parts.name}
                </Link>{" "}
                <span className="text-muted tabular-nums">×{item.quantity}</span>
              </span>
              <span className="tabular-nums">{formatRupiah(item.unit_price * item.quantity)}</span>
            </li>
          ))}
        </ul>
      </section>

      <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted">Total</dt>
        <dd className="font-semibold tabular-nums">{formatRupiah(order.total_amount)}</dd>
        <dt className="text-muted">Dipesan</dt>
        <dd className="tabular-nums">{formatDateTime(order.created_at)} WIB</dd>
        {order.paid_at && (
          <>
            <dt className="text-muted">Dibayar</dt>
            <dd className="tabular-nums">{formatDateTime(order.paid_at)} WIB</dd>
          </>
        )}
        <dt className="text-muted">Dikirim ke</dt>
        <dd className="whitespace-pre-line">{order.shipping_address}</dd>
      </dl>
    </div>
  );
}
