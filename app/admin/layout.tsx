import { Suspense } from "react";

import { MainNav, NavLinks } from "@/components/layout/main-nav";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";

const ADMIN_NAV = [
  { href: "/admin", label: "Antrean" },
  { href: "/admin/orders", label: "Pesanan" },
  { href: "/admin/bookings", label: "Servis" },
  { href: "/admin/escrow", label: "Escrow" },
  { href: "/admin/claims", label: "Klaim" },
  { href: "/admin/parts", label: "Stok" },
  { href: "/admin/reviews", label: "Ulasan" },
] as const;

/** Navigation only. Layouts do not re-render between pages, so every admin page checks the role itself. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-border bg-surface-muted">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-2">
          <Suspense fallback={<NavLinks pathname={null} items={ADMIN_NAV} label="Navigasi admin" />}>
            <MainNav items={ADMIN_NAV} label="Navigasi admin" />
          </Suspense>
          {/* The header has no room for this on phones. */}
          <form action={signOut} className="sm:hidden">
            <Button type="submit" variant="ghost" size="sm">
              Keluar
            </Button>
          </form>
        </div>
      </div>
      {children}
    </div>
  );
}
