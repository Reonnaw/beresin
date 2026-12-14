import type { Metadata } from "next";

import { AdminPage } from "@/features/admin/components/admin-page";
import { AdminEscrow } from "@/features/escrow/components/admin-escrow";

export const metadata: Metadata = { title: "Escrow · Admin" };

export default function AdminEscrowPage(props: PageProps<"/admin/escrow">) {
  return (
    <AdminPage title="Escrow" loading="Memuat escrow…">
      <AdminEscrow searchParams={props.searchParams} />
    </AdminPage>
  );
}
