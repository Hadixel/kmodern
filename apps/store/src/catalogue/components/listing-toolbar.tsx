import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@kmodern/ui";

import type { ListingPulseChip, ListingPulseSort } from "@/catalogue/components/listing-pulse";

/*
 * ListingChips — the active filters, one removable pill each, shared by the
 * mobile toolbar and the desktop control bar so the two cannot drift.
 * The removal destination is the only thing the pill promises, so the pill's
 * accessible name says it removes, not merely that it is a filter.
 */
export function ListingChips({
  chips,
  className,
}: {
  chips: ListingPulseChip[];
  className?: string;
}) {
  if (chips.length === 0) return null;

  return (
    <ul
      aria-label="فیلترهای فعال"
      className={cn("flex flex-wrap items-center gap-1.5", className)}
    >
      {chips.map((chip) => (
        <li key={chip.key}>
          <Link
            href={chip.href}
            aria-label={`حذف فیلتر ${chip.label}`}
            className="inline-flex min-h-8 items-center gap-1 rounded-pill border border-flame-200 bg-flame-50 px-3 text-xs font-semibold text-flame-700 transition-[color,border-color,background-color,transform,scale] hover:border-flame-400 hover:bg-flame-100 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flame-700"
          >
            <span className="text-flame-500" aria-hidden>
              ✕
            </span>
            {chip.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/*
 * ListingSortLinks — the sort choices as links, shared by the mobile toolbar
 * and the desktop control bar so the two cannot drift (they had, down to the
 * mobile copy being the only one that marked the active choice).
 *
 * The caller supplies the type scale and the touch height; the group, the
 * destination and `aria-current` live here once.
 */
export function ListingSortLinks({
  sorts,
  className,
  linkClassName,
}: {
  sorts: ListingPulseSort[];
  className?: string;
  linkClassName?: string;
}) {
  return (
    <div
      role="group"
      aria-label="ترتیب نمایش محصولات"
      className={cn(
        "flex min-w-0 flex-wrap items-center justify-center gap-0.5 rounded-card border border-flame-100 bg-canvas p-0.5",
        className,
      )}
    >
      {sorts.map((s) => (
        <Link
          key={s.value}
          href={s.href}
          aria-current={s.active ? "true" : undefined}
          className={cn(
            "inline-flex min-h-9 items-center justify-center rounded-card px-2.5 text-center font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-flame-700",
            s.active
              ? "bg-flame-50 text-flame-700 ring-1 ring-flame-200"
              : "text-ash hover:bg-flame-50/60 hover:text-flame-700",
            linkClassName,
          )}
        >
          {s.label}
        </Link>
      ))}
    </div>
  );
}

/*
 * MobileListingToolbar — the whole of the listing's filter and sort controls
 * below `lg`, as a single centered row that sticks under the header.
 *
 * It renders no state of its own so the client bar can hand it the Drawer
 * trigger: one compact row (not the previous pair of tiers that swapped on
 * scroll, which printed every sort choice twice), wrapping instead of
 * scrolling when a narrow screen cannot hold the row on one line.
 */
export function MobileListingToolbar({
  filterControl,
  sorts,
  chips,
}: {
  filterControl: ReactNode;
  sorts: ListingPulseSort[];
  chips: ListingPulseChip[];
}) {
  return (
    <section
      aria-label="فیلتر و مرتب‌سازی محصولات"
      className="sticky top-[var(--store-header-offset,57px)] z-30 -mx-3.5 mb-3 border-b border-flame-100 bg-canvas/95 px-3.5 py-2 shadow-2xs backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-1.5">
        {filterControl}
        <ListingSortLinks
          sorts={sorts}
          linkClassName="min-h-11 px-2.5 text-[11px]"
        />
      </div>
      <ListingChips chips={chips} className="mx-auto mt-1.5 max-w-md justify-center" />
    </section>
  );
}

