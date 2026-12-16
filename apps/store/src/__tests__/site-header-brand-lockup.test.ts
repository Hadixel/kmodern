// The phone header's brand lockup: the supplied mark beside the store name.
//
// The small mark alone is not recognisable on a phone, so the phone band pairs it with «خانه مدرن».
// What a shopper can observe is pinned here — a home-linked brand that announces the store name, a
// square mark that is not stretched, the name sitting beside it, and nothing else in the band that
// could crowd the lockup off-centre. The desktop row keeps the mark-only treatment it already had.
//
// Centring and the 320px fit are layout facts: the band holds the lockup as its only content, and the
// declared mark is phone-sized, but the visual result is confirmed in the responsive walkthrough.

import { readFile } from "node:fs/promises";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import { createElement, type AnchorHTMLAttributes, type ImgHTMLAttributes } from "react";
import { renderToPipeableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Hoisted so the `vi.mock` factories below can read it before the module body runs.
const STORE_NAME = vi.hoisted(() => "خانه مدرن");

vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => React.createElement("a", props),
  };
});

vi.mock("next/image", async () => {
  const React = await import("react");
  return {
    default: (props: ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean }) => {
      const imageProps = { ...props };
      delete imageProps.priority;
      return React.createElement("img", imageProps);
    },
  };
});

vi.mock("@/account/lib/customer-session", () => ({
  currentCustomerForChrome: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/lib/nav", () => ({
  getNavMenu: vi.fn().mockResolvedValue({ tree: [] }),
}));
vi.mock("@/lib/settings", () => ({
  getSettingOrDefault: vi.fn().mockResolvedValue(STORE_NAME),
}));
vi.mock("@/account/components/account-button", () => ({ default: () => null }));
vi.mock("@/cart/components/cart-button", () => ({ CartButton: () => null }));
vi.mock("@/components/mobile-menu", () => ({ default: () => null }));
vi.mock("@/search/components/mobile-search-button", () => ({ default: () => null }));
vi.mock("@/search/components/search-bar", () => ({ default: () => null }));
vi.mock("@/components/shimmer-image", () => ({ ShimmerImage: () => null }));
vi.mock("@/components/category-nav-link", () => ({ CategoryNavLink: () => null }));
vi.mock("@/components/mobile-bottom-nav", () => ({ MobileBottomNav: () => null }));

import { SiteHeader } from "@/components/site-header";

async function renderHeader() {
  return new Promise<string>((resolve, reject) => {
    const stream = new PassThrough();
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));

    const renderer = renderToPipeableStream(createElement(SiteHeader), {
      onAllReady() {
        renderer.pipe(stream);
      },
      onError: reject,
    });
  });
}

type Anchor = { attrs: string; content: string; visibleText: string };

/** Every link in the rendered header, with its attributes and its readable (tag-free) text. */
function links(html: string): Anchor[] {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(([, attrs, content]) => ({
    attrs,
    content,
    visibleText: content
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  }));
}

function attribute(attrs: string, name: string) {
  return new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)?.[1] ?? null;
}

/** The real PNG's intrinsic box, so "undistorted" is checked against the asset, not an assumption. */
async function logoAsset() {
  const png = await readFile(fileURLToPath(new URL("../../public/icons/logo.png", import.meta.url)));
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

describe("the phone header's brand lockup", () => {
  it("shows the logo beside the store name in one home-linked, named brand", async () => {
    const html = await renderHeader();

    const named = links(html).filter((link) => link.visibleText === STORE_NAME);
    expect(named).toHaveLength(1);
    const [lockup] = named;

    // Navigates home, and announces the store name once, as the link's name.
    expect(attribute(lockup.attrs, "href")).toBe("/");
    expect(attribute(lockup.attrs, "aria-label")).toBe(STORE_NAME);

    // The supplied mark, on the phone, beside the name rather than instead of it.
    const logo = lockup.content.match(/<img\b([^>]*?)\/?>/);
    expect(logo).not.toBeNull();
    const logoAttrs = logo?.[1] ?? "";
    expect(attribute(logoAttrs, "src")).toBe("/icons/logo.png");
    expect(lockup.content.indexOf("<img")).toBeLessThan(lockup.content.indexOf(STORE_NAME));

    // Not stretched: the declared box keeps the source's aspect ratio, and the source is square.
    const asset = await logoAsset();
    expect(asset.width).toBe(asset.height);
    expect(attribute(logoAttrs, "width")).toBe(attribute(logoAttrs, "height"));
    expect(Number(attribute(logoAttrs, "width"))).toBeLessThanOrEqual(48);

    // A band whose sole child is the brand link: nothing beside it to crowd the lockup or push it
    // off-centre, so the column-centred row centres the brand.
    const band = html.match(
      new RegExp(`<div\\b[^>]*>\\s*<a\\b[^>]*aria-label="${STORE_NAME}"[^>]*>[\\s\\S]*?</a>\\s*</div>`),
    );
    expect(band).not.toBeNull();
  });

  it("leaves the desktop header's mark-only branding as it was", async () => {
    const html = await renderHeader();

    // The desktop row still shows the mark and nothing else: one link to the home page whose content
    // is just the logo, with the store name kept only as its accessible name.
    const markOnly = links(html).filter(
      (link) => link.visibleText === "" && /<img\b/.test(link.content),
    );
    expect(markOnly).toHaveLength(1);
    expect(attribute(markOnly[0].attrs, "href")).toBe("/");
    expect(attribute(markOnly[0].attrs, "aria-label")).toBe(STORE_NAME);
    expect(markOnly[0].content).toContain('src="/icons/logo.png"');

    // The store name is added in exactly one place — the phone lockup — so no desktop row gained it.
    expect(links(html).filter((link) => link.visibleText === STORE_NAME)).toHaveLength(1);
  });
});
