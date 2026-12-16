import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { currentCustomer, getSetting, readMyOrderByNumber } = vi.hoisted(() => ({
  currentCustomer: vi.fn(),
  getSetting: vi.fn(),
  readMyOrderByNumber: vi.fn(),
}));

vi.mock("@/account/lib/customer-session", () => ({ currentCustomer }));
vi.mock("@/lib/settings", () => ({ getSetting }));
vi.mock("@/orders/lib/my-orders", () => ({ readMyOrderByNumber }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href, ...rest }, children),
}));
vi.mock("next/image", () => ({
  default: ({ alt = "", src }: { alt?: string; src: string }) =>
    React.createElement("img", { alt, src }),
}));
vi.mock("@/checkout/components/transfer-account-details", () => ({
  TransferAccountDetails: ({ cardNumber, iban }: { cardNumber: string; iban: string }) =>
    React.createElement("div", {
      "data-account-details": "true",
      "data-card-number": cardNumber,
      "data-iban": iban,
    }),
}));

import OrderPage from "@/app/order/[orderNumber]/page";

const awaitingCardTransferOrder = {
  id: "order-1",
  orderNumber: "1405-0001",
  placedAt: "2026-06-02T10:00:00.000Z",
  fulfillmentLabel: "در حال پردازش",
  paymentLabel: "در انتظار پرداخت",
  paymentMethod: "CARD_TO_CARD",
  paymentMethodLabel: "کارت به کارت",
  subtotalFormatted: "۱۰ میلیون تومان",
  discountAmount: 0,
  discountAmountFormatted: "۰ تومان",
  deliveryFeeLabel: "رایگان",
  totalFormatted: "۱۰ میلیون تومان",
  shippingAddress: {
    province: "تهران",
    city: "تهران",
    addressLine: "خیابان نمونه",
    recipientName: "مشتری",
    recipientPhone: "09120000000",
    postalCode: "1234567890",
  },
  fulfillmentStatus: "PROCESSING",
  paymentStatus: "AWAITING",
  items: [],
  events: [],
};

async function renderAwaitingCardTransferOrder() {
  currentCustomer.mockResolvedValue({ id: "customer-1" });
  getSetting.mockResolvedValue(null);
  readMyOrderByNumber.mockResolvedValue({ kind: "ok", order: awaitingCardTransferOrder });

  const page = await OrderPage({
    params: Promise.resolve({ orderNumber: "1405-0001" }),
    searchParams: Promise.resolve({}),
  });
  return renderToStaticMarkup(page);
}

describe("card-transfer order payment details", () => {
  afterEach(() => vi.clearAllMocks());

  it("emphasizes support receipt submission without suggesting file upload", async () => {
    const html = await renderAwaitingCardTransferOrder();

    expect(html).toMatch(/<strong[^>]*>تصویر فیش واریز یا شماره پیگیری را به همراه شماره سفارش/);
    expect(html).toContain("برای پشتیبانی ارسال کنید.");
    expect(html).not.toContain("آپلود");
    expect(html).not.toContain("بارگذاری فایل");
  });

  it("shows the configured card and IBAN through the shared account-details component", async () => {
    const html = await renderAwaitingCardTransferOrder();

    expect(html).toContain('data-account-details="true"');
    expect(html).toContain('data-card-number="6063731100802066"');
    expect(html).toContain('data-iban="IR570600561170009820151001"');
  });
});
