import type { Metadata } from "next";

import { AdminPage } from "@/features/admin/components/admin-page";
import { AdminOverview } from "@/features/admin/components/admin-overview";

export const metadata: Metadata = { title: "Antrean · Admin" };

export default function AdminHomePage() {
  return (
    <AdminPage title="Antrean" loading="Memuat antrean…">
      <AdminOverview />
    </AdminPage>
  );
}
