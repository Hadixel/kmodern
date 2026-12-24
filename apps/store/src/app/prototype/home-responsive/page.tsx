import type { Metadata } from "next";
import { PrototypeSwitcher } from "@/components/prototype-switcher";
import { VariantAFluid } from "@/home/prototype/variant-a-fluid";
import { VariantBScale } from "@/home/prototype/variant-b-scale";
import { VariantCZones } from "@/home/prototype/variant-c-zones";

/**
 * PROTOTYPE ONLY - throwaway route, not linked from the storefront.
 *
 * Question: the home page is capped at max-w-[1600px] with a fixed root font-size, so when
 * the page is made much wider (a big monitor, or 1920px at 20% browser zoom = ~9600 CSS px)
 * the hero goes edge to edge while the content shrinks to a narrow strip in the middle.
 * What should the page do instead?
 *
 * Three variants, switchable via `?variant=A|B|C` on this route and with the floating bar:
 *   A "Fluid fill"         - drop the cap, fluid gutters, grids and type scale with width.
 *   B "Proportional scale" - keep the exact 1600 composition, scale it as one unit from 1920px up.
 *   C "Zone shell"         - wide screens get a category rail + feed + deals column.
 *
 * Sample data is hardcoded in `home/prototype/fixtures.ts` so the page renders without the
 * gateway. Wipe this route, its variant files and the switcher once a winner is folded in.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "پروتوتایپ - صفحه اصلی واکنش‌گرا",
  robots: { index: false, follow: false },
};

const variants = [
  { key: "A", name: "Fluid fill", render: VariantAFluid },
  { key: "B", name: "Proportional scale", render: VariantBScale },
  { key: "C", name: "Zone shell", render: VariantCZones },
] as const;

type VariantKey = (typeof variants)[number]["key"];

export default async function PrototypeHomeResponsivePage({
  searchParams,
}: {
  searchParams: Promise<{ variant?: string }>;
}) {
  const { variant } = await searchParams;
  const requested = (variant ?? "A").toUpperCase();
  const active = variants.find((v) => v.key === requested) ?? variants[0];
  const Current = active.render;

  return (
    <>
      <Current />
      {process.env.NODE_ENV !== "production" && (
        <PrototypeSwitcher
          variants={variants.map(({ key, name }) => ({ key: key as VariantKey, name }))}
          current={active.key}
        />
      )}
    </>
  );
}
