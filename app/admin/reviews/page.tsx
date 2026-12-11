import type { Metadata } from "next";

import { AdminPage } from "@/features/admin/components/admin-page";
import { ReviewList } from "@/features/admin/components/review-list";

export const metadata: Metadata = { title: "Ulasan · Admin" };

export default function AdminReviewsPage() {
  return (
    <AdminPage title="Ulasan" loading="Memuat ulasan…">
      <ReviewList />
    </AdminPage>
  );
}
