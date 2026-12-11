import type { Metadata } from "next";

import { AdminPage } from "@/features/admin/components/admin-page";
import { OrderList } from "@/features/admin/components/order-list";

export const metadata: Metadata = { title: "Pesanan · Admin" };

export default function AdminOrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <AdminPage title="Pesanan" loading="Memuat pesanan…">
      <OrderList searchParams={props.searchParams} />
    </AdminPage>
  );
}
