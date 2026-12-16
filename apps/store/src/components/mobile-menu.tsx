"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { Drawer } from "@heroui/react";
import { cn } from "@kmodern/ui";
import type { NavNode } from "@/lib/nav";
import MobileMenuNavigation from "@/components/mobile-menu-navigation";

/*
 * Mobile drawer — HeroUI Drawer. The trigger is part of the Drawer root so
 * React Aria receives a real pressable child (rather than a detached button).
 * Content nests inside the Backdrop (ModalOverlay > Modal) for focus and
 * dismissal behavior.
 */
export default function MobileMenu({
  tree,
  triggerClassName,
  icon = "menu",
}: {
  tree: NavNode[];
  /** Extra classes for the trigger, so the mobile bottom bar can size it to its row. */
  triggerClassName?: string;
  /** `grid` renders the categories mark the bottom bar uses; `menu` keeps the hamburger. */
  icon?: "menu" | "grid";
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  return (
    <Drawer isOpen={open} onOpenChange={setOpen}>
      <Drawer.Trigger
        aria-label={open ? "بستن منو" : "منو"}
        className={cn(
          "flex size-9 items-center justify-center rounded-card text-ink transition-colors hover:bg-flame-50 hover:text-flame-700 lg:hidden",
          triggerClassName,
        )}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          {open ? (
            <path d="M4 4l10 10M14 4L4 14" />
          ) : icon === "grid" ? (
            <>
              <rect x="2.5" y="2.5" width="5" height="5" rx="1.2" />
              <rect x="10.5" y="2.5" width="5" height="5" rx="1.2" />
              <rect x="2.5" y="10.5" width="5" height="5" rx="1.2" />
              <rect x="10.5" y="10.5" width="5" height="5" rx="1.2" />
            </>
          ) : (
            <>
              <path d="M2.5 4.5h13" />
              <path d="M2.5 9h13" />
              <path d="M2.5 13.5h13" />
            </>
          )}
        </svg>
      </Drawer.Trigger>
      <Drawer.Backdrop>
        <Drawer.Content placement="left">
          <Drawer.Dialog>
            <Drawer.Header className="mb-4 flex-row items-center justify-between border-b border-plaster pb-3">
              <Drawer.Heading className="font-black text-ink">منو</Drawer.Heading>
              <Drawer.CloseTrigger aria-label="بستن">✕</Drawer.CloseTrigger>
            </Drawer.Header>
            <Drawer.Body>
              <MobileMenuNavigation
                tree={tree}
                pathname={pathname}
                onNavigate={() => setOpen(false)}
              />
            </Drawer.Body>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
