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

  it("keeps one entry per href, with the configured label winning", async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith(`${BASE}/settings/public`)) {
        return Promise.resolve(
          stubResponse({ storeName: "خانه مدرن آزمایشی", storeContact: "" }),
        );
      }
      if (url.startsWith(`${BASE}/storefront/footer`)) {
        return Promise.resolve(
          stubResponse({
            name: "پاورقی",
            links: [
              { href: "/cart", label: "سبد خرید من" },
              { href: "/about", label: "درباره ما" },
            ],
            categories: [],
          }),
        );
      }
      throw new Error(`Unexpected gateway request: ${url}`);
    });

    const markup = renderToStaticMarkup(await SiteFooter());

    /* One list entry per address: the configured label is kept, the hard-coded shortcut fills
       only the addresses the operator did not configure. */
    expect(markup.match(/href="\/cart"/g)).toHaveLength(1);
    expect(markup).toContain("سبد خرید من");
    expect(markup).not.toContain(">سبد خرید<");
    expect(markup).toContain('href="/about"');
    expect(markup).toContain('href="/account"');
  });

  it("embeds the eNAMAD trust seal with the official snippet untouched", async () => {
    const markup = renderToStaticMarkup(await SiteFooter());
    const seal = markup.match(/<a\b[^>]*trustseal\.enamad\.ir[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";

    expect(seal).toContain('href="https://trustseal.enamad.ir/?id=537962&amp;Code=vu8jzDfLS21NM43Aayxr1AtOYnx49DlS"');
    expect(seal).toMatch(/\breferrerpolicy="origin"/i);
    expect(seal).toContain('target="_blank"');
    expect(seal).not.toContain("noreferrer");
    expect(seal).toMatch(
      /<img\b[^>]*\bsrc="https:\/\/trustseal\.enamad\.ir\/logo\.aspx\?id=537962&amp;Code=vu8jzDfLS21NM43Aayxr1AtOYnx49DlS"/,
    );
    expect(seal).toMatch(/<img\b[^>]*\breferrerpolicy="origin"/i);
    expect(seal).toMatch(/<img\b[^>]*\balt=""/);
    expect(seal).toMatch(/<img\b[^>]*\bstyle="cursor:pointer"/);
  });
});
