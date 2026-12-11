import type { Metadata } from "next";

import { AdminPage } from "@/features/admin/components/admin-page";
import { BookingAdminList } from "@/features/admin/components/booking-admin-list";

export const metadata: Metadata = { title: "Servis · Admin" };

export default function AdminBookingsPage(props: PageProps<"/admin/bookings">) {
  return (
    <AdminPage title="Servis" loading="Memuat tiket servis…">
      <BookingAdminList searchParams={props.searchParams} />
    </AdminPage>
  );
}
