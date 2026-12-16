"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@kmodern/ui";
import type { NavNode } from "@/lib/nav";
import MobileMenu from "@/components/mobile-menu";
import MobileSearchButton from "@/search/components/mobile-search-button";
import AccountButton from "@/account/components/account-button";
import { CartButton } from "@/cart/components/cart-button";

function HomeIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3.5 10.2 12 3l8.5 7.2" />
      <path d="M5.5 9v10.5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  );
}

const ITEM =
  "flex size-11 items-center justify-center rounded-full transition-colors";

function tone(active: boolean): string {
  return cn(
    ITEM,
    active
      ? "bg-flame-50 text-flame-700"
      : "text-ink hover:bg-flame-50 hover:text-flame-700",
  );
}

/*
 * The phone navigation, drawn as a floating capsule rather than a full-width
 * bar: the same five destinations a shopper moves between, held a little off
 * the screen edges. Its ink ledge (`globals.css`, `.mobile-bottom-nav::before`)
 * fills the footprint the page reserves at the viewport edge, so the capsule
 * never floats over a white sliver at the end of a dark page. The logo stays in
 * the header above and scrolls away with the page; only this rail is fixed.
 */
export function MobileBottomNav({
  tree,
  loggedIn,
}: {
  tree: NavNode[];
  loggedIn: boolean;
}) {
  const pathname = usePathname() ?? "";
  const isHome = pathname === "/";
  const isCategories =
    pathname === "/products" ||
    pathname.startsWith("/category") ||
    pathname.startsWith("/collection");
  const isCart = pathname === "/cart" || pathname.startsWith("/cart/");
  const isAccount =
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname === "/orders" ||
    pathname.startsWith("/orders/");

  return (
    <nav
      aria-label="ناوبری موبایل"
      className="mobile-bottom-nav"
    >
      <div className="mx-auto flex h-16 max-w-md items-center justify-around rounded-pill border border-flame-100/90 bg-canvas/95 px-2 shadow-[0_12px_40px_rgba(17,17,17,0.18)] backdrop-blur-xl">
        <Link
          href="/"
          aria-label="خانه"
          aria-current={isHome ? "page" : undefined}
          className={tone(isHome)}
        >
          <HomeIcon />
        </Link>

        <MobileMenu tree={tree} icon="grid" triggerClassName={tone(isCategories)} />

        <MobileSearchButton className={tone(false)} />

        <CartButton className={tone(isCart)} />

        <AccountButton loggedIn={loggedIn} className={tone(isAccount)} />
      </div>
    </nav>
  );
}
