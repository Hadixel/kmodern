/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
}));

vi.mock("@/torob/lib/torob-actions", () => ({
  setTorobProductsActive: vi.fn(),
  answerTorobPriceReport: vi.fn(),
}));

function nestedFormCount(html: string): number {
  let depth = 0;
  let nested = 0;
  const tag = /<form\b[^>]*>|<\/form>/g;
  let match: RegExpExecArray | null;
  while ((match = tag.exec(html)) !== null) {
    if (match[0].startsWith("</")) depth -= 1;
    else {
      depth += 1;
      if (depth > 1) nested += 1;
    }
  }
  return nested;
}

const shop = {
  domain: "kmodern.ir",
  name: "کی مدرن",
  shop_status: "active",
  product_summary: {
    calculated_at: "2026-12-16T10:00:00.000Z",
    total: 223,
    available: 200,
    not_available: 20,
    not_accessible: 2,
    not_active: 1,
    deleted: 0,
  },
};

const products = {
  previous: null,
  next: "https://api.torob.com/shop-api/v1/products/?cursor=next-1",
  results: [
    {
      product_id: "895924",
      page_url: "https://kmodern.ir/product/datees-oven-203",
      statuses: ["page_deleted_temporary_content"],
      price: 12_404_150,
      availability: true,
      error_title: "",
      updated_at: "2025-12-31T00:00:00.000Z",
    },
  ],
};

const clicks = {
  count: 1,
  results: [
    {
      product_id: "895924",
      product_url: "https://kmodern.ir/product/datees-oven-203",
      clicked_at: "2026-12-16T10:00:00.000Z",
      new_session: true,
      ip: "127.0.0.1",
      click_type: "organic",
      click_price: 1200,
      product_price: 12_404_150,
      buybox_click_price: 0,
    },
  ],
};

const reports = {
  count: 1,
  unanswered_count: 1,
  results: [
    {
      report_id: 7,
      product_id: "895924",
      product_name: "فر توکار داتیس",
      product_url: "https://kmodern.ir/product/datees-oven-203",
      report_type: "price",
      status: "open",
      is_open: true,
      report_count: 2,
      first_reported_at: "2026-12-15T10:00:00.000Z",
      reported_at: "2026-12-16T10:00:00.000Z",
      price_at_report_time: 12_000_000,
      current_price: 12_404_150,
      user_descriptions: ["قیمت در سایت متفاوت است"],
    },
  ],
};

describe("Torob manager rendering", () => {
  it("renders all four cards without nesting any form inside another", async () => {
    const { TorobManager } = await import("./torob-manager");
    const html = renderToStaticMarkup(
      createElement(TorobManager, {
        shop,
        shopError: null,
        products,
        productsError: null,
        status: undefined,
        productPrevCursor: null,
        productNextCursor: "next-1",
        clicks,
        clicksError: null,
        date: "2026-12-16",
        clickPage: 1,
        reports,
        reportsError: null,
        reportsFilter: "active" as const,
        reportsPage: 1,
      }),
    );

    expect(nestedFormCount(html), "forms nested inside forms in rendered markup").toBe(0);
    expect((html.match(/<form\b/g) ?? []).length).toBeGreaterThanOrEqual(4);
    expect(html).toContain("کی مدرن");
    expect(html).toContain("kmodern.ir");
    expect(html).toContain("895924");
    expect(html).toContain("فر توکار داتیس");
  });

  it("shows each section's error without hiding the other cards", async () => {
    const { TorobManager } = await import("./torob-manager");
    const html = renderToStaticMarkup(
      createElement(TorobManager, {
        shop: null,
        shopError: "توکن API ترب تنظیم نشده است.",
        products,
        productsError: null,
        status: undefined,
        productPrevCursor: null,
        productNextCursor: null,
        clicks: null,
        clicksError: "درگاه در دسترس نیست",
        date: "2026-12-16",
        clickPage: 1,
        reports: null,
        reportsError: null,
        reportsFilter: "active" as const,
        reportsPage: 1,
      }),
    );

    expect(html).toContain("توکن API ترب تنظیم نشده است.");
    expect(html).toContain("درگاه در دسترس نیست");
    expect(html).toContain("895924");
  });
});
