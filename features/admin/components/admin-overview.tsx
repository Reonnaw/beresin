import Link from "next/link";

import { actionLinkStyles } from "@/components/ui/text-link";
import { RevenueChart } from "@/features/admin/components/revenue-chart";
import { dailyRevenue } from "@/features/admin/lib/revenue";
import { getAdminBookings, getAdminOrders, getAdminParts, getPayments } from "@/features/admin/services/admin-service";
import { requireAdmin } from "@/features/auth/services/auth-service";
import { LOW_STOCK } from "@/features/spare-parts/components/stock-badge";
import { formatDateTime, formatRupiah } from "@/lib/format";

const REVENUE_DAYS = 14;
const PREVIEW = 5;

type QueueProps = {
  title: string;
  items: { id: string; title: string; detail: string }[];
  empty: string;
  href: string;
};

/** One pile of work: how many are waiting, the first few, and where to handle them. */
function Queue({ title, items, empty, href }: QueueProps) {
  return (
    <section className="flex flex-col gap-4 border-t-2 border-foreground pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <span className="font-display text-4xl font-extrabold tabular-nums">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3 text-sm">
            {items.slice(0, PREVIEW).map(({ id, title, detail }) => (
              <li key={id}>
                <p className="font-medium">{title}</p>
                <p className="text-muted tabular-nums">{detail}</p>
              </li>
            ))}
          </ul>
          <Link href={href} className={actionLinkStyles}>
            {items.length > PREVIEW ? `Buka semua (${items.length})` : "Buka daftarnya"}
          </Link>
        </>
      )}
    </section>
  );
}

/** Opens with what needs an admin's hands today; money comes after the work. */
export async function AdminOverview() {
  await requireAdmin("/admin");
  const now = new Date();
  const [paid, pendingBookings, parts, payments] = await Promise.all([
    getAdminOrders(["paid", "dibayar_escrow"]),
    getAdminBookings("pending"),
    getAdminParts(),
    getPayments(now, REVENUE_DAYS),
  ]);
  const lowStock = parts.filter((part) => part.is_active && part.stock <= LOW_STOCK);

  return (
    <div className="flex flex-col gap-14">
      <div className="grid gap-x-10 gap-y-12 md:grid-cols-3">
        {/* The lists arrive newest first; work starts with whoever has waited longest. */}
        <Queue
          title="Siap dikirim"
          href="/admin/orders?status=dibayar_escrow"
          empty="Semua pesanan yang dibayar sudah dikirim."
          items={paid.toReversed().map((order) => ({
            id: order.id,
            title: order.profiles.full_name ?? "Tanpa nama",
            detail: `${order.order_items.reduce((sum, item) => sum + item.quantity, 0)} barang, ${formatRupiah(order.total_amount)}`,
          }))}
        />
        <Queue
          title="Jadwal perlu dikonfirmasi"
          href="/admin/bookings?status=pending"
          empty="Tidak ada booking yang menunggu jawaban."
          items={pendingBookings.toReversed().map((booking) => ({
            id: booking.id,
            title: booking.profiles.full_name ?? "Tanpa nama",
            detail: `${formatDateTime(booking.scheduled_at)} WIB`,
          }))}
        />
        <Queue
          title="Stok menipis"
          href="/admin/parts"
          empty={`Semua part punya stok di atas ${LOW_STOCK}.`}
          items={lowStock.map((part) => ({
            id: part.id,
            title: part.name,
            detail: part.stock === 0 ? "Habis" : `Sisa ${part.stock}`,
          }))}
        />
      </div>
      <RevenueChart days={dailyRevenue(payments, now, REVENUE_DAYS)} />
    </div>
  );
}
