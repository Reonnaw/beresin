"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_ITEMS } from "@/components/layout/nav-items";
import { focusRing } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type NavLinksProps = {
  items?: readonly { href: string; label: string }[];
  label?: string;
};

/** Pathname is request data, so layouts render <NavLinks pathname={null} /> until it resolves. */
export function MainNav(props: NavLinksProps) {
  return <NavLinks pathname={usePathname()} {...props} />;
}

export function NavLinks({
  pathname,
  items = NAV_ITEMS,
  label: navLabel = "Navigasi utama",
}: NavLinksProps & { pathname: string | null }) {
  // The longest match wins, so /admin is not also lit on /admin/orders.
  const current = items
    .filter(({ href }) => pathname === href || pathname?.startsWith(`${href}/`))
    .toSorted((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label={navLabel} className="flex min-w-0 items-center gap-1 overflow-x-auto">
      {items.map(({ href, label }) => {
        const active = href === current;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 whitespace-nowrap border-b-2 px-3 py-4 text-sm font-medium",
              active ? "border-accent text-foreground" : "border-transparent text-muted hover:text-foreground",
              focusRing,
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
