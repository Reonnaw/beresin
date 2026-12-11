import type { Metadata } from "next";

import { AdminPage } from "@/features/admin/components/admin-page";
import { PartList } from "@/features/admin/components/part-list";

export const metadata: Metadata = { title: "Stok · Admin" };

export default function AdminPartsPage() {
  return (
    <AdminPage title="Stok" loading="Memuat stok…">
      <PartList />
    </AdminPage>
  );
}
