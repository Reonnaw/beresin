import Link from "next/link";

import { Button, buttonStyles } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";
import { getCurrentUser } from "@/features/auth/services/auth-service";
import { homePathFor } from "@/lib/constants/roles";

/** Reads the session, so the header renders it behind Suspense. */
export async function UserMenu() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        {/* Phones keep only the primary action; the login page links to registration. */}
        <Link href="/register" className={buttonStyles({ variant: "secondary", size: "sm", className: "max-sm:hidden" })}>
          Daftar
        </Link>
        <Link href="/login" className={buttonStyles({ size: "sm" })}>
          Masuk
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link href={homePathFor(user.role)} className={buttonStyles({ size: "sm" })}>
        {user.role === "admin" ? "Admin" : "Akun saya"}
      </Link>
      {/* Phones sign out from the dashboard, where there is room for it. */}
      <form action={signOut} className="max-sm:hidden">
        <Button type="submit" variant="ghost" size="sm">
          Keluar
        </Button>
      </form>
    </div>
  );
}
