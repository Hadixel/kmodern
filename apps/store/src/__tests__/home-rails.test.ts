import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { BlockRendererProps } from "@/content/blocks/types";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));

vi.mock("@/components/shimmer-image", () => ({
  ShimmerImage: ({ alt, src }: { alt: string; src: string }) =>
    React.createElement("img", { alt, src }),
  AppliancePlaceholder: () => React.createElement("div"),
}));

import { ProductSliderBlock } from "@/content/blocks/product-slider";
import { TrustBadgesBlock } from "@/content/blocks/trust-badges";
import { UspRowBlock } from "@/content/blocks/usp-row";

function block(props: object): BlockRendererProps["block"] {
  return { id: "home-rail", type: "uspRow", props } as BlockRendererProps["block"];
}

describe("homepage brand, trust, and product rails", () => {
  it("keeps the manufacturer marquee dense on phones and scrollable without motion", () => {
    const markup = renderToStaticMarkup(
      React.createElement(UspRowBlock, {
        block: block({
          items: [
            { title: "Brand One", image: "/brand-one.svg" },
            { title: "Brand Two", image: "/brand-two.svg" },
          ],
        }),
        payload: {},
      }),
    );

    // Every mark is rendered (the seamless duplicate included), and the mobile
    // gap is the tight one rather than the roomier desktop spacing.
    expect(markup.match(/alt="Brand One"/g)).toHaveLength(2);
    expect(markup).toContain("gap-3 sm:gap-7");
    expect(markup).not.toContain("gap-5 sm:gap-7");
  });

  it("honors reduced motion by stopping the marquee and making it scrollable", () => {
    const markup = renderToStaticMarkup(
      React.createElement(UspRowBlock, {
        block: block({ items: [{ title: "Brand One", image: "/brand-one.svg" }] }),
        payload: {},
      }),
    );

    expect(markup).toContain("@media (prefers-reduced-motion: reduce)");
    expect(markup).toContain(".logo-loop-viewport { overflow-x: auto; }");
    expect(markup).toContain(".logo-loop-track { animation: none !important; transform: none !important; }");
    expect(markup).toContain("animation:logo-loop");
    // The viewport is focusable so a reduced-motion visitor can scroll the rail
    // with the keyboard once the animation is stopped.
    expect(markup).toContain('dir="ltr" tabindex="0"');
    expect(markup).toContain('.logo-loop-track > [aria-hidden="true"] { display: none; }');
  });

  it("aligns trust-badge icons and labels in one shared column grid", () => {
    const markup = renderToStaticMarkup(
      React.createElement(TrustBadgesBlock, {
        block: block({
          items: [
            { icon: "truck", label: "Delivery" },
            { icon: "shield", label: "Warranty" },
            { icon: "headset", label: "Support" },
            { icon: "credit-card", label: "Payment" },
          ],
        }),
        payload: {},
      }),
    );

    // The strip stays a static two/four-column grid; it must never collapse
    // into a scrolling rail.
    expect(markup).toContain("grid-cols-2");
    expect(markup).toContain("md:grid-cols-4");
    expect(markup).not.toContain("section-rail");

    // Each badge is icon column + label column, so icons line up with icons and
    // labels with labels across the grid.
    expect(markup.match(/grid-cols-\[2rem_minmax\(0,1fr\)\]/g)).toHaveLength(4);
    expect(markup.match(/md:grid-cols-\[2\.5rem_minmax\(0,1fr\)\]/g)).toHaveLength(4);
    for (const label of ["Delivery", "Warranty", "Support", "Payment"]) {
      expect(markup).toContain(`>${label}</span>`);
    }
  });

  it("ends the product rail with the existing catalogue card", () => {
    const markup = renderToStaticMarkup(
      React.createElement(ProductSliderBlock, {
        block: block({ title: "Featured", limit: 1 }),
        payload: {
          products: [
            {
              id: "product-1",
              slug: "first-product",
              name: "First product",
              brand: "Example",
              model: "M1",
              category: { id: "category-1", name: "Kitchen", slug: "kitchen" },
              price: 100,
              maxPrice: 100,
              available: true,
              image: null,
              variantCount: 1,
              dots: [],
              discount: null,
            },
          ],
        },
      } as BlockRendererProps),
    );

    const productLink = markup.indexOf('href="/product/first-product"');
    const catalogueLink = markup.indexOf('href="/products"');

    expect(productLink).toBeGreaterThanOrEqual(0);
    expect(catalogueLink).toBeGreaterThan(productLink);
    // The terminal card is the last link in the rail and keeps its existing copy:
    // no Product follows it and the whole rail links to the catalogue once.
    expect(markup.slice(catalogueLink)).toContain("مشاهده همه");
    expect(markup.indexOf('href="/product/', catalogueLink)).toBe(-1);
    expect(markup.match(/href="\/products"/g)).toHaveLength(1);
  });
});
