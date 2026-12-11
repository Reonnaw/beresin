import { Suspense } from "react";

import { BrandLink } from "@/components/layout/brand-link";
import { MainNav, NavLinks } from "@/components/layout/main-nav";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { UserMenu } from "@/features/auth/components/user-menu";
import { CartLink } from "@/features/cart/components/cart-link";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/85 backdrop-blur-md">
      <div className="flex w-full flex-wrap items-center gap-x-4 px-5 md:gap-x-6">
        <div className="flex h-14 items-center">
          <BrandLink />
        </div>
        {/* Phones get the nav as its own full-width row, so links never squeeze between brand and cart. */}
        <div className="order-last -mx-5 w-[calc(100%+2.5rem)] min-w-0 border-t border-border px-2 md:order-none md:mx-0 md:w-auto md:border-0 md:px-0">
          <Suspense fallback={<NavLinks pathname={null} />}>
            <MainNav />
          </Suspense>
        </div>
        <div className="ml-auto flex h-14 items-center gap-2">
          {/* Phones need the row for cart and account; the footer carries the switcher there. */}
          <div className="hidden md:block">
            <ThemeSwitcher />
          </div>
          <CartLink />
          <Suspense fallback={<span className="h-8 w-16" aria-hidden />}>
            <UserMenu />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
