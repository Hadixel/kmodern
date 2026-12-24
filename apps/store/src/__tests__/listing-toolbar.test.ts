import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MobileFilterBar } from "@/catalogue/components/mobile-filter-bar";
import { listingPulse } from "@/catalogue/components/listing-pulse";
import { ProductListing } from "@/catalogue/components/product-listing";
import type { CatalogueProduct } from "@/catalogue/lib/gateway-catalogue";
import type { CategorySummary } from "@/types";

const cats = [
  { id: "r1", name: "فر", slug: "oven", parentId: null },
  { id: "r2", name: "هود", slug: "hood", parentId: null },
] as CategorySummary[];

const filters = {
  categories: cats,
  action: "/products",
  activeSlug: "hood",
  query: "هود",
  sort: "price-asc" as const,
};

const product = (over: Partial<CatalogueProduct> & Pick<CatalogueProduct, "id">): CatalogueProduct => ({
  slug: "hood-a",
  name: "هود دیواری",
  brand: "خانه مدرن",
  model: "HM-1",
  category: { id: "r2", name: "هود", slug: "hood" },
  price: 12_000_000,
  maxPrice: 12_000_000,
  available: true,
  image: "/products/hood/black/1.jpg",
  variantCount: 1,
  dots: [],
  discount: null,
  ...over,
});

const occurrences = (markup: string, needle: string) => markup.split(needle).length - 1;

describe("the mobile filter bar", () => {
  it("keeps the previous filter and sort design with sort choices and the filter drawer", () => {
    const pulse = listingPulse(filters);
    const markup = renderToStaticMarkup(
      createElement(MobileFilterBar, {
        categories: cats,
        activeSlug: "hood",
        action: "/products",
        sort: "price-asc",
        query: "هود",
        sorts: pulse.sorts,
      }),
    );

    expect(markup).toContain('aria-label="فیلتر و مرتب‌سازی"');
    for (const sort of pulse.sorts) {
      expect(markup).toContain(`href="${sort.href.replace(/&/g, "&amp;")}"`);
    }
  });
});

describe("the listing page", () => {
  const products = [
    product({ id: "p1", slug: "hood-a" }),
    product({ id: "p2", slug: "hood-b", name: "هود مکانی", model: "HM-2" }),
  ];

  const render = (over: { products?: CatalogueProduct[]; query?: string } = {}) =>
    renderToStaticMarkup(
      createElement(ProductListing, {
        products: over.products ?? products,
        categories: cats,
        activeSlug: "hood",
        title: "هود",
        action: "/category/hood",
        query: over.query ?? "هود",
        sort: "price-asc",
      }),
    );

  it("shows no result-count label in the controls", () => {
    const markup = render();

    expect(markup).not.toMatch(/[۰-۹\d]+\s*محصول/);
  });

  it("lets a shopper remove an active filter on desktop", () => {
    const markup = render();
    const pulse = listingPulse({ ...filters, action: "/category/hood" });

    for (const chip of pulse.chips) {
      expect(occurrences(markup, `aria-label="حذف فیلتر ${chip.label}"`)).toBe(1);
    }
  });

  it("keeps every Product and the sort links' category and query", () => {
    const markup = render();
    const pulse = listingPulse({ ...filters, action: "/category/hood" });

    expect(markup).toContain("هود دیواری");
    expect(markup).toContain("هود مکانی");
    for (const sort of pulse.sorts) {
      expect(markup).toContain(`href="${sort.href.replace(/&/g, "&amp;")}"`);
    }
    expect(pulse.sorts.every((sort) => sort.href.startsWith("/category/hood"))).toBe(true);
  });

  it("keeps the empty state when a filter matches nothing", () => {
    const markup = render({ products: [] });

    expect(markup).toContain("محصولی پیدا نشد");
  });
});
