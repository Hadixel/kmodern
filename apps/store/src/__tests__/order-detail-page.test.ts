// The order detail page as a shopper sees it.
//
// The page is the one place where the canonical order number, the compact reference and the
// gateway lookup meet: the URL and the lookup must keep the complete number, while every heading
// and instruction a shopper reads (and repeats to support) should carry the short form. Rendering
// the real page against a stubbed order read pins all three at once.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { orderFixture, readMyOrderByNumberMock } = vi.hoisted(() => ({
  readMyOrderByNumberMock: vi.fn(),
  orderFixture: {
    id: "ord_1",
    orderNumber: "1405-000010",
    placedAt: "2026-03-21T12:00:00.000Z",
    fulfillmentLabel: "در حال آماده‌سازی",
    paymentLabel: "در انتظار پرداخت",
    paymentMethod: "CARD_TO_CARD",
    paymentMethodLabel: "کارت به کارت",
    subtotalFormatted: "۲۵۰٬۰۰۰ تومان",
    discountAmount: 0,
    discountAmountFormatted: "۰ تومان",
    deliveryFeeLabel: "رایگان",
    totalFormatted: "۲۵۰٬۰۰۰ تومان",
    shippingAddress: {
      province: "تهران",
      city: "تهران",
      addressLine: "خیابان ولیعصر، پلاک ۱",
      recipientName: "سارا محمدی",
      recipientPhone: "۰۹۱۲۰۰۰۰۰۰۰",
      postalCode: "1234567890",
    },
    fulfillmentStatus: "PROCESSING",
    paymentStatus: "AWAITING",
    items: [
      {
        productName: "هود مورب",
        colorName: "مشکی",
        quantity: 1,
        lineTotalFormatted: "۲۵۰٬۰۰۰ تومان",
        image: null,
      },
    ],
    events: [],
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("next/image", () => ({
  default: ({ alt = "", src }: { alt?: string; src: string }) =>
    createElement("img", { alt, src }),
}));

vi.mock("@/components/shimmer-image", () => ({
  ShimmerImage: ({ alt = "" }: { alt?: string }) => createElement("img", { alt }),
}));

vi.mock("@/orders/components/pay-button", () => ({
  default: () => createElement("button", { type: "button" }, "پرداخت آنلاین"),
}));

vi.mock("@/lib/settings", () => ({
  getSetting: async () => null,
}));

vi.mock("@/account/lib/customer-session", () => ({
  currentCustomer: async () => ({ id: "cus_1" }),
}));

vi.mock("@/orders/lib/my-orders", () => ({
  readMyOrderByNumber: readMyOrderByNumberMock,
}));

async function renderOrderPage(orderNumber: string) {
  const { default: OrderPage } = await import("@/app/order/[orderNumber]/page");
  const element = await OrderPage({
    params: Promise.resolve({ orderNumber }),
    searchParams: Promise.resolve({}),
  });
  return renderToStaticMarkup(element);
}

describe("the order detail page", () => {
  beforeEach(() => {
    readMyOrderByNumberMock.mockReset();
    readMyOrderByNumberMock.mockResolvedValue({ kind: "ok", order: orderFixture });
  });

  it("looks the order up by its complete canonical number", async () => {
    await renderOrderPage("1405-000010");

    expect(readMyOrderByNumberMock).toHaveBeenCalledWith("1405-000010");
  });

  it("shows the compact reference in the heading and the receipt instructions", async () => {
    const markup = await renderOrderPage("1405-000010");

    expect(markup).toContain("سفارش ۱۴۰۵-۰۰۱۰");
    expect(markup).toContain("شماره سفارش (");
    expect(markup.match(/۱۴۰۵-۰۰۱۰/g)).toHaveLength(2);
  });

  it("never prints the padded canonical sequence at a shopper", async () => {
    const markup = await renderOrderPage("1405-000010");

    expect(markup).not.toContain("۱۴۰۵-۰۰۰۰۱۰");
    expect(markup).not.toContain("1405-000010");
  });

  it("keeps the compact reference readable for a long canonical number", async () => {
    readMyOrderByNumberMock.mockResolvedValue({
      kind: "ok",
      order: { ...orderFixture, orderNumber: "1405-123456" },
    });

    const markup = await renderOrderPage("1405-123456");

    expect(markup).toContain("سفارش ۱۴۰۵-۱۲۳۴۵۶");
    expect(readMyOrderByNumberMock).toHaveBeenCalledWith("1405-123456");
  });
});
