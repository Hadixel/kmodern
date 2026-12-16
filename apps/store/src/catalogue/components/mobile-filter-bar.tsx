"use client";

import Link from "next/link";
import { useState } from "react";
import { Drawer } from "@heroui/react";

import type { CategorySummary } from "@/types";
import { cn } from "@kmodern/ui";

import type { ListingPulseChip, ListingPulseSort } from "@/catalogue/components/listing-pulse";
import { MobileListingToolbar } from "@/catalogue/components/listing-toolbar";

export function MobileFilterBar({
  categories,
  activeSlug,
  sorts,
  chips,
}: {
  categories: CategorySummary[];
  activeSlug?: string;
  sorts: ListingPulseSort[];
  chips: ListingPulseChip[];
}) {
  const [open, setOpen] = useState(false);
  const roots = categories.filter((category) => !category.parentId);

  return (
    <Drawer isOpen={open} onOpenChange={setOpen}>
      <MobileListingToolbar
        filterControl={
          <Drawer.Trigger
            aria-label="فیلتر و دسته‌بندی"
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-card border border-flame-200/80 bg-flame-50/60 px-3 text-xs font-bold text-flame-700 shadow-2xs transition-colors hover:border-flame-300 hover:bg-flame-50"
          >
            <svg
              width={14}
              height={14}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden
            >
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="8" y1="12" x2="20" y2="12" />
              <line x1="12" y1="17" x2="20" y2="17" />
            </svg>
            <span>فیلتر</span>
          </Drawer.Trigger>
        }
        sorts={sorts}
        chips={chips}
      />

      {/* Filter Drawer Body */}
      <Drawer.Backdrop>
        <Drawer.Content placement="left">
          <Drawer.Dialog>
            <Drawer.Header className="mb-5 flex-row items-center justify-between border-b border-plaster pb-4">
              <Drawer.Heading className="font-display text-lg font-black text-ink">
                فیلتر و دسته‌بندی
              </Drawer.Heading>
              <Drawer.CloseTrigger aria-label="بستن" />
            </Drawer.Header>
            <Drawer.Body>
              <nav className="space-y-4">
                <Link
                  href="/products"
                  aria-current={!activeSlug ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block rounded-card px-3 py-2 text-sm font-bold transition-colors",
                    !activeSlug
                      ? "bg-flame-50 text-flame-700 ring-1 ring-flame-200"
                      : "text-ink hover:bg-flame-50/50 hover:text-flame-700",
                  )}
                >
                  همه محصولات
                </Link>
                {roots.map((root) => {
                  const children = categories.filter(
                    (category) => category.parentId === root.id,
                  );
                  return (
                    <div key={root.id}>
                      <Link
                        href={`/category/${root.slug}`}
                        aria-current={root.slug === activeSlug ? "page" : undefined}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "block rounded-card px-3 py-2 text-sm font-bold transition-colors",
                          root.slug === activeSlug
                            ? "bg-flame-50 text-flame-700 ring-1 ring-flame-200"
                            : "text-ink hover:bg-flame-50/50 hover:text-flame-700",
                        )}
                      >
                        {root.name}
                      </Link>
                      {children.length > 0 && (
                        <div className="mt-1 space-y-0.5 border-r border-flame-200/80 pr-3">
                          {children.map((child) => (
                            <Link
                              key={child.id}
                              href={`/category/${child.slug}`}
                              aria-current={child.slug === activeSlug ? "page" : undefined}
                              onClick={() => setOpen(false)}
                              className={cn(
                                "block rounded-card px-3 py-1.5 text-xs transition-colors",
                                child.slug === activeSlug
                                  ? "bg-flame-50 font-semibold text-flame-700 ring-1 ring-flame-200"
                                  : "text-ash hover:bg-flame-50/50 hover:text-flame-700",
                              )}
                            >
                              {child.name}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </Drawer.Body>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
