import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({
  default: ({ alt = "", src }: { alt?: string; src: string }) =>
    React.createElement("img", { alt, src }),
}));

import { ProductGallery } from "../src/showcase/product-gallery";

describe("ProductGallery", () => {
  it("renders the stage and thumbnail tablist for multiple images", () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductGallery, {
        images: ["/a.jpg", "/b.jpg", "/c.jpg"],
        alt: "فر توکار",
      }),
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="تصاویر محصول"');
  });

  it("keeps image navigation outside the stage on narrow screens", async () => {
    const source = await readFile(
      fileURLToPath(new URL("../src/showcase/product-gallery.tsx", import.meta.url)),
      "utf8",
    );

    expect(source).toContain('className="relative z-10 flex size-11 shrink-0 items-center justify-center');
    expect(source).not.toContain('className="absolute start-2 top-1/2');
    expect(source).not.toContain('className="absolute end-2 top-1/2');
  });

  it("wires wheel zoom, pinch regression guards and drag pan into the lightbox", async () => {
    const source = await readFile(
      fileURLToPath(new URL("../src/showcase/product-gallery.tsx", import.meta.url)),
      "utf8",
    );

    // Wheel zoom needs a native non-passive listener (React's synthetic
    // wheel at the root is passive and cannot preventDefault page zoom);
    // pan/pinch ride Pointer Events, gated to the zoomed state so tap and
    // swipe keep owning the unzoomed stage.
    expect(source).toContain('addEventListener("wheel"');
    expect(source).toContain("passive: false");
    expect(source).toContain("handlePointerDown");
    expect(source).toContain("handlePointerMove");
    expect(source).toContain("handlePointerEnd");
    expect(source).toContain("zoomAtPoint");
    expect(source).toContain('scale > 1 && "touch-none"');
  });

  it("keeps thumbnail alignment scoped to the horizontal strip without scrollIntoView", async () => {
    const source = await readFile(
      fileURLToPath(new URL("../src/showcase/product-gallery.tsx", import.meta.url)),
      "utf8",
    );

    expect(source).not.toContain("scrollIntoView");
    expect(source).toContain("hasMountedRef");
    expect(source).toContain("tabListRef");
    expect(source).toContain("strip.scrollTo(");
  });
});
