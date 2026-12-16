"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { navigateOrderBack } from "@/orders/lib/order-navigation";

export function OrderBackLink() {
  const router = useRouter();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    // A modified click opens order history the way the browser intends (new tab, download…);
    // only a plain click takes the history-aware back path.
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    navigateOrderBack(window.history, router);
  }

  return (
    <Link
      href="/orders"
      onClick={handleClick}
      className="inline-flex min-h-11 items-center gap-2 rounded-card border border-fog px-4 text-sm font-bold text-ink transition-colors hover:bg-plaster"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m9 18 6-6-6-6" />
      </svg>
      بازگشت به سفارش‌ها
    </Link>
  );
}
