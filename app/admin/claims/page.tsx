import type { Metadata } from "next";

import { AdminPage } from "@/features/admin/components/admin-page";
import { AdminClaims } from "@/features/warranty/components/admin-claims";

export const metadata: Metadata = { title: "Klaim garansi · Admin" };

export default function AdminClaimsPage() {
  return (
    <AdminPage title="Klaim garansi" loading="Memuat klaim garansi…">
      <AdminClaims />
    </AdminPage>
  );
}
