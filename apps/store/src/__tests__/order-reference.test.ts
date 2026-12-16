import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OrderRow } from "@/orders/components/order-row";
import { formatOrderReference } from "@/orders/lib/order-reference";
import { OrderBackLink } from "@/orders/components/order-back-link";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

describe("customer-facing order references", () => {
  it("shows the Jalali year and a four-digit sequence without changing the canonical number", () => {
    expect(formatOrderReference("1405-000010")).toBe("۱۴۰۵-۰۰۱۰");
  });

  it("keeps all significant digits when the order sequence exceeds four digits", () => {
    expect(formatOrderReference("1405-123456")).toBe("۱۴۰۵-۱۲۳۴۵۶");
  });

  it("keeps the canonical number in order links while showing the compact reference", () => {
    const markup = renderToStaticMarkup(
      createElement(OrderRow, {
        order: {
          orderNumber: "1405-000010",
          placedAt: "2026-03-21T12:00:00.000Z",
          itemCount: 1,
          total: 250000,
          statusKey: "progress",
        },
      }),
    );

    expect(markup).toContain('href="/order/1405-000010"');
    expect(markup).toContain("سفارش ۱۴۰۵-۰۰۱۰");
    expect(markup).toContain('d="m15 18-6-6 6-6"');
  });

  it("offers a clear order-history back action that still works without JavaScript", () => {
    const markup = renderToStaticMarkup(createElement(OrderBackLink));

    expect(markup).toContain('href="/orders"');
    expect(markup).toContain("بازگشت به سفارش‌ها");
  });

  it("points the back action toward the previous screen in RTL", () => {
    const markup = renderToStaticMarkup(createElement(OrderBackLink));

    expect(markup).toContain('d="m9 18 6-6-6-6"');
    expect(markup).not.toContain('d="m15 18-6-6 6-6"');
  });
});
