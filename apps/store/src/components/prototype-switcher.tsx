"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@kmodern/ui";

/**
 * PROTOTYPE ONLY. Floating bottom bar that flips between UI variants via `?variant=`.
 * Hidden in production builds so a stray prototype merge cannot ship it.
 */
export type PrototypeVariantOption = { key: string; name: string };

export function PrototypeSwitcher({
  variants,
  current,
}: {
  variants: PrototypeVariantOption[];
  current: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const index = Math.max(
    0,
    variants.findIndex((v) => v.key === current),
  );

  const go = (delta: number) => {
    const next = variants[(index + delta + variants.length) % variants.length];
    const params = new URLSearchParams(searchParams.toString());
    params.set("variant", next.key);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      go(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (process.env.NODE_ENV === "production") return null;

  const active = variants[index];

  return (
    <div
      dir="ltr"
      className="fixed bottom-4 left-1/2 z-[999] flex -translate-x-1/2 items-center gap-1 rounded-pill bg-ink/95 p-1.5 text-white shadow-[0_16px_48px_rgba(0,0,0,0.45)] ring-1 ring-white/15 backdrop-blur"
    >
      <button
        type="button"
        aria-label="Previous variant"
        onClick={() => go(-1)}
        className={btnClass}
      >
        <Chevron flipped />
      </button>
      <span className="min-w-[15rem] px-3 text-center text-xs font-semibold leading-5">
        <span className="font-mono">{active.key}</span>
        <span className="mx-1.5 text-white/40">·</span>
        <span>{active.name}</span>
        <span className="ms-2 text-[10px] font-normal text-white/45">
          {index + 1}/{variants.length}
        </span>
      </span>
      <button
        type="button"
        aria-label="Next variant"
        onClick={() => go(1)}
        className={btnClass}
      >
        <Chevron />
      </button>
      <span className="ms-1 me-1 hidden text-[10px] text-white/45 sm:inline">
        ← → keys
      </span>
    </div>
  );
}

const btnClass =
  "flex size-8 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 active:bg-white/30";

function Chevron({ flipped = false }: { flipped?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn(flipped && "rotate-180")}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
