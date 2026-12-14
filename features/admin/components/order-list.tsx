import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip } from "@/components/ui/filter-chip";
import { inlineLinkStyles } from "@/components/ui/text-link";
import { updateOrderStatus } from "@/features/admin/actions";
import { CustomerContact } from "@/features/admin/components/customer-contact";
import { StatusActions } from "@/features/admin/components/status-actions";
import { ORDER_FLOW } from "@/features/admin/lib/status-flow";
import { type AdminOrder, getAdminOrders } from "@/features/admin/services/admin-service";
import { requireAdmin } from "@/features/auth/services/auth-service";
import { OrderStatusBadge } from "@/features/checkout/components/order-status-badge";
import { WorkProofForm } from "@/features/warranty/components/work-proof-form";
import { ORDER_STATUS_LABELS, ORDER_STATUSES } from "@/lib/constants/orders";
import { formatDateTime, formatRupiah, formatShortId } from "@/lib/format";
import { firstParam } from "@/lib/search-params";
import type { OrderStatus } from "@/types/domain";

/** Button text for moving an order into each status. */
const ACTION_LABELS = {
  pending: "",
  dibayar_escrow: "",
  paid: "",
  shipped: "Tandai dikirim",
  menunggu_konfirmasi: "",
  delivered: "",
  cancelled: "Batalkan",
} as const satisfies Record<OrderStatus, string>;

function OrderRow({ order }: { order: AdminOrder }) {
  const options = ORDER_FLOW[order.status].map((status) => ({ status, label: ACTION_LABELS[status] }));
  return (
    <li className="grid gap-x-8 gap-y-3 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_16rem]">
      <div className="flex flex-col gap-1">
        <p className="font-semibold tabular-nums">
          {formatShortId(order.id)} <span className="font-normal text-muted">{formatDateTime(order.created_at)}</span>
        </p>
        <CustomerContact profile={order.profiles} />
        <p className="text-sm whitespace-pre-line text-muted">{order.shipping_address}</p>
      </div>
      <ul className="flex flex-col gap-1 text-sm">
        {order.order_items.map((item) => (
          <li key={item.id}>
            <span className="tabular-nums">{item.quantity} ×</span> {item.spare_parts.name}
          </li>
        ))}
      </ul>
      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold tabular-nums">{formatRupiah(order.total_amount)}</span>
          <OrderStatusBadge status={order.status} />
        </div>
        {order.status === "cancelled" && order.paid_at && (
          <p className="text-sm text-danger">Sudah dibayar, dana perlu dikembalikan.</p>
        )}
        {order.status === "dibayar_escrow" && (
          <p className="text-sm text-muted">
            Dana ditahan di escrow. Refund atau pembatalan lewat{" "}
            <Link href="/admin/escrow" className={inlineLinkStyles}>
              halaman Escrow
            </Link>
            .
          </p>
        )}
        {options.length > 0 && (
          <StatusActions
            id={order.id}
            subject={`pesanan ${formatShortId(order.id)}`}
            action={updateOrderStatus}
            options={options}
          />
        )}
      </div>
      {(order.status === "shipped" || order.status === "menunggu_konfirmasi") && (
        <details className="md:col-span-3">
          <summary className="cursor-pointer text-sm font-semibold">
            {order.status === "shipped" ? "Unggah bukti pengiriman dan pemasangan" : "Bukti terkirim, menunggu konfirmasi pelanggan"}
          </summary>
          <div className="pt-4">
            <WorkProofForm kind="order" targetId={order.id} resubmitting={order.status === "menunggu_konfirmasi"} />
          </div>
        </details>
      )}
    </li>
  );
}

export async function OrderList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("/admin/orders");
  const requested = firstParam((await searchParams).status);
  const status = ORDER_STATUSES.find((value) => value === requested);
  const orders = await getAdminOrders(status);

  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Status pesanan">
        <FilterChip href="/admin/orders" active={!status}>
          Semua
        </FilterChip>
        {ORDER_STATUSES.map((value) => (
          <FilterChip key={value} href={`/admin/orders?status=${value}`} active={status === value}>
            {ORDER_STATUS_LABELS[value]}
          </FilterChip>
        ))}
      </div>
      {orders.length === 0 ? (
        <EmptyState>
          {status
            ? `Tidak ada pesanan dengan status "${ORDER_STATUS_LABELS[status].toLowerCase()}".`
            : "Belum ada pesanan. Pesanan baru muncul di sini begitu pelanggan checkout."}
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-border border-y border-border">
          {orders.map((order) => (
            <OrderRow key={order.id} order={order} />
          ))}
        </ul>
      )}
    </>
  );
}
