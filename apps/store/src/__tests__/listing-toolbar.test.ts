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
  name: "هود مورب",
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

describe("the mobile listing toolbar", () => {
  it("carries the filter control and every sort choice exactly once, with nothing hidden", () => {
    const pulse = listingPulse(filters);
    const markup = renderToStaticMarkup(
      createElement(MobileFilterBar, {
        categories: cats,
        activeSlug: "hood",
        sorts: pulse.sorts,
        chips: pulse.chips,
      }),
    );

    expect(occurrences(markup, 'aria-label="فیلتر و مرتب‌سازی محصولات"')).toBe(1);
    expect(occurrences(markup, 'aria-label="فیلتر و دسته‌بندی"')).toBe(1);
    for (const sort of pulse.sorts) {
      expect(occurrences(markup, sort.label)).toBe(1);
      expect(markup).toContain(`href="${sort.href.replace(/&/g, "&amp;")}"`);
    }
    expect(markup).not.toContain('tabindex="-1"');
  });

  it("keeps the active filter chips visible in the toolbar, each one removable", () => {
    const pulse = listingPulse(filters);
    const markup = renderToStaticMarkup(
      createElement(MobileFilterBar, {
        categories: cats,
        activeSlug: "hood",
        sorts: pulse.sorts,
        chips: pulse.chips,
      }),
    );

    const categoryChip = pulse.chips.find((chip) => chip.key === "category")!;
    const queryChip = pulse.chips.find((chip) => chip.key === "query")!;

    expect(markup).toContain('aria-label="فیلترهای فعال"');
    for (const chip of [categoryChip, queryChip]) {
      expect(markup).toContain(chip.label);
      expect(markup).toContain(`aria-label="حذف فیلتر ${chip.label}"`);
      expect(markup).toContain(`href="${chip.href.replace(/&/g, "&amp;")}"`);
    }
  });
});

describe("the listing page", () => {
  const products = [
    product({ id: "p1", slug: "hood-a", name: "هود مورب" }),
    product({ id: "p2", slug: "hood-b", name: "هود مخفی", model: "HM-2" }),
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

  it("shows no result-count label in the mobile or desktop controls", () => {
    const markup = render();

    /* The count is the only place the listing printed a digit beside the word
       محصول; «همه محصولات» is a destination, not a count. */
    expect(markup).not.toMatch(/[۰-۹\d]+\s*محصول/);
  });

  it("lets a shopper remove an active filter on desktop as well as mobile", () => {
    const markup = render();
    const pulse = listingPulse({ ...filters, action: "/category/hood" });

    for (const chip of pulse.chips) {
      /* One pill in the mobile toolbar and one in the desktop bar; each names
         the filter it removes. */
      expect(
        markup.match(new RegExp(`aria-label="حذف فیلتر ${chip.label}"`, "g")),
      ).toHaveLength(2);
    }
  });

  it("keeps every Product and the sort links' category and query", () => {
    const markup = render();
    const pulse = listingPulse({ ...filters, action: "/category/hood" });

    expect(markup).toContain('aria-label="نتایج جستجو"');
    expect(markup).toContain("هود مورب");
    expect(markup).toContain("هود مخفی");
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
