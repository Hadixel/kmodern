"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { Button, Input } from "@heroui/react";
import { useRouter } from "next/navigation";
import { submitListing } from "@/search/lib/search-nav";
import SearchSuggestions from "@/search/components/search-suggestions";

/*
 * Mobile search — the phone's search task, full screen: it leaves the page
 * (and the bottom bar's stacking context, which a fixed, blurred rail
 * creates) through a portal to <body>, so it covers everything, and it
 * takes the whole viewport rather than floating over the page. The shared
 * suggestion panel supplies live results / recent / hot / banner. The input
 * is focused on open; Escape, the close control, a tap on the empty surface
 * and any navigation dismiss it.
 */
export default function MobileSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQ("");
      return;
    }

    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  /* Taps land on the surface's own background, never on its contents, so the
     dismissal keeps the panel's controls ("پاک کردن", clear recent) alive. */
  const dismissOnEmptyTap = (event: MouseEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex h-dvh flex-col overflow-hidden bg-canvas px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden"
      onClick={dismissOnEmptyTap}
      role="dialog"
      aria-modal="true"
      aria-label="جستجو"
    >
      <div className="flex items-center gap-2">
        <Input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && q.trim()) {
              submitListing(router, q);
              onClose();
            }
          }}
          type="search"
          placeholder="جستجو در همه کالاها"
          aria-label="جستجو در همه کالاها"
          className="h-11 min-w-0 flex-1 appearance-none rounded-card border border-flame-200/70 bg-plaster/70 text-sm text-ink shadow-none outline-none focus:rounded-card focus:border-flame-500 focus:bg-canvas focus:ring-2 focus:ring-flame-500/30"
        />
        <Button isIconOnly variant="ghost" aria-label="بستن" onPress={onClose} className="shrink-0">
          ✕
        </Button>
      </div>
      <div
        role="region"
        aria-label="نتایج جستجو"
        className="mt-5 min-h-0 flex-1 overflow-y-auto pb-8"
        onClick={dismissOnEmptyTap}
      >
        <SearchSuggestions query={q} onNavigate={onClose} />
      </div>
    </div>,
    document.body,
  );
}
