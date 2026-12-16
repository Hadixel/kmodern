import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SiteFooter } from "@/components/site-footer";

const BASE = "http://gateway.test:3102";

function stubResponse(body: unknown) {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

describe("the Storefront footer", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_URL = BASE;
    fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith(`${BASE}/settings/public`)) {
        return Promise.resolve(
          stubResponse({
            storeName: "خانه مدرن آزمایشی",
            storeContact: "واتساپ https://wa.me/989121234567",
          }),
        );
      }
      if (url.startsWith(`${BASE}/storefront/footer`)) {
        return Promise.resolve(
          stubResponse({
            name: "پاورقی",
            links: [{ href: "/about", label: "درباره ما" }],
            categories: [{ href: "/category/yeksay", label: "یخسال" }],
          }),
        );
      }
      throw new Error(`Unexpected gateway request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.NEXT_PUBLIC_API_URL;
  });

  it("keeps configured footer links and shopper shortcuts together, with categories in their own group", async () => {
    const markup = renderToStaticMarkup(await SiteFooter());
    const quickLinks =
      markup.match(
        /<section[^>]*aria-labelledby="footer-quick-links"[^>]*>([\s\S]*?)<\/section>/,
      )?.[1] ?? "";
    const categories =
      markup.match(
        /<section[^>]*aria-labelledby="footer-categories"[^>]*>([\s\S]*?)<\/section>/,
      )?.[1] ?? "";
    const navigation =
      markup.match(/<nav[^>]*aria-label="پیوندهای پاورقی"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";

    expect(quickLinks).toContain("پیوندهای سریع");
    expect(quickLinks).toContain('href="/about"');
    expect(quickLinks).toContain('href="/account"');
    expect(quickLinks).toContain('href="/orders"');
    expect(quickLinks).toContain('href="/cart"');
    expect(quickLinks).toContain('href="/blog"');
    expect(categories).toContain("دسته‌بندی‌ها");
    expect(categories).toContain('href="/category/yeksay"');
    expect(navigation.match(/<section\b/g)).toHaveLength(2);
    expect(markup).toContain("خانه مدرن آزمایشی");
    expect(markup).toContain("https://wa.me/989121234567");
    expect(markup).not.toContain("منوی فوتر");
    expect(markup).not.toContain("حساب و خرید");
  });
});
