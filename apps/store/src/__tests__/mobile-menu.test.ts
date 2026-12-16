import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import MobileMenuNavigation from "@/components/mobile-menu-navigation";
import type { NavNode } from "@/lib/nav";

const tree: NavNode[] = [
  {
    id: "kitchen",
    label: "لوازم آشپزخانه",
    href: "/category/kitchen",
    newTab: false,
    display: "DROPDOWN",
    children: [
      {
        id: "fridges",
        label: "یخچال",
        href: "/category/fridges",
        newTab: false,
        display: "DROPDOWN",
        children: [],
        promos: [],
      },
    ],
    promos: [],
  },
  {
    id: "washing",
    label: "ماشین لباسشویی",
    href: "/category/washing",
    newTab: false,
    display: "DROPDOWN",
    children: [],
    promos: [],
  },
];

describe("mobile category navigation", () => {
  it("keeps child categories grouped with their parent and preserves every destination", () => {
    const markup = renderToStaticMarkup(
      createElement(MobileMenuNavigation, {
        tree,
        pathname: "/category/fridges",
        onNavigate: () => undefined,
      }),
    );

    expect(markup).toContain('aria-label="دسته‌بندی‌های اصلی"');
    expect(markup).toContain('role="group" aria-label="پیوندهای سریع"');
    expect(markup).toMatch(
      /aria-label="زیرشاخه‌های لوازم آشپزخانه"[\s\S]*href="\/category\/fridges"/,
    );
    expect(markup).toContain('href="/products">همه محصولات</a>');
    expect(markup).toContain('href="/category/kitchen">لوازم آشپزخانه</a>');
    expect(markup).toContain('href="/category/washing">ماشین لباسشویی</a>');
    expect(markup).toContain('href="/blog">وبلاگ</a>');
    expect(markup).toContain('href="/account">حساب من</a>');
    expect(markup).toContain('aria-current="page"');
  });
});
