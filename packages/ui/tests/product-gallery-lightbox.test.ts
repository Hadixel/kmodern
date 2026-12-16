// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({
  default: ({ alt = "", src }: { alt?: string; src: string }) =>
    React.createElement("img", { alt, src }),
}));

import { ProductGallery } from "../src/showcase/product-gallery";

const IMAGES = ["/a.jpg", "/b.jpg", "/c.jpg"];
const ALT = "فر توکار";

const LABEL = {
  open: "مشاهده تصویر بزرگتر",
  previous: "تصویر قبلی",
  next: "تصویر بعدی",
  zoom: "بزرگ\u200cنمایی تصویر",
  close: "بستن",
};

/* Positioning utilities that would lift a control back out of the gallery
   row and over the image edges — matched with any breakpoint modifier
   stripped, so `sm:`/`max-sm:` variants cannot reintroduce an overlay. */
const OVERLAY_POSITION =
  /^(absolute|fixed|sticky)$|^(start|end|inset|top|bottom|left|right)-|^-?translate-[xy]-/;

function positioningTokens(element: HTMLElement): string[] {
  return element.className
    .split(/\s+/)
    .map((token) => token.slice(token.lastIndexOf(":") + 1))
    .filter((token) => OVERLAY_POSITION.test(token));
}

function control(scope: ParentNode, label: string): HTMLElement {
  const node = scope.querySelector<HTMLElement>(`[aria-label="${label}"]`);
  if (!node) throw new Error(`no control labelled «${label}»`);
  return node;
}

function pressKey(key: string) {
  return new KeyboardEvent("keydown", { key, bubbles: true });
}

describe("the full-screen Product gallery", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    document.documentElement.setAttribute("dir", "rtl");
    document.documentElement.setAttribute("lang", "fa");
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => {
      root.render(React.createElement(ProductGallery, { images: IMAGES, alt: ALT }));
    });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    document.body.innerHTML = "";
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  });

  async function openGallery() {
    const trigger = control(container, LABEL.open);
    trigger.focus();
    await act(async () => {
      trigger.click();
    });
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    if (!dialog) throw new Error("the gallery did not open");
    return { trigger, dialog };
  }

  it("places the previous and next controls beside the image stage rather than over it", async () => {
    const { dialog } = await openGallery();
    const previous = control(dialog, LABEL.previous);
    const next = control(dialog, LABEL.next);
    const stage = control(dialog, LABEL.zoom).parentElement!;
    const row = stage.parentElement!;

    // One row, three boxes: a control can only cover the stage by being
    // nested in it or lifted out of the row's flow.
    expect(previous.parentElement).toBe(row);
    expect(next.parentElement).toBe(row);
    expect(previous.contains(stage)).toBe(false);
    expect(next.contains(stage)).toBe(false);

    for (const button of [previous, next]) {
      expect(positioningTokens(button)).toEqual([]);
    }
  });

  it("reads right-to-left: previous at the start edge, next at the end edge, in Persian", async () => {
    const { dialog } = await openGallery();
    const previous = control(dialog, LABEL.previous);
    const next = control(dialog, LABEL.next);
    const stage = control(dialog, LABEL.zoom).parentElement!;
    const row = stage.parentElement!;
    const order = Array.from(row.children);

    // In an RTL row the first child sits on the right, so previous precedes
    // the stage and next follows it.
    expect(order.indexOf(previous)).toBeGreaterThanOrEqual(0);
    expect(order.indexOf(previous)).toBeLessThan(order.indexOf(stage));
    expect(order.indexOf(next)).toBeGreaterThan(order.indexOf(stage));
    expect(previous.getAttribute("aria-label")).toBe(LABEL.previous);
    expect(next.getAttribute("aria-label")).toBe(LABEL.next);
  });

  it("steps through the Product images with the controls and the RTL arrow keys", async () => {
    const { dialog } = await openGallery();
    const shown = () => dialog.querySelector("img")?.getAttribute("src");

    expect(shown()).toBe(IMAGES[0]);

    await act(async () => {
      control(dialog, LABEL.next).click();
    });
    expect(shown()).toBe(IMAGES[1]);
    expect(dialog.textContent).toContain("۲");

    await act(async () => {
      control(dialog, LABEL.previous).click();
    });
    expect(shown()).toBe(IMAGES[0]);
    expect(dialog.textContent).toContain("۱");

    // Persian RTL: ArrowLeft advances to the next frame, ArrowRight rewinds.
    await act(async () => {
      window.dispatchEvent(pressKey("ArrowLeft"));
    });
    expect(shown()).toBe(IMAGES[1]);

    await act(async () => {
      window.dispatchEvent(pressKey("ArrowRight"));
    });
    expect(shown()).toBe(IMAGES[0]);
  });

  it("closes on Escape and hands focus back to the gallery trigger", async () => {
    const { trigger } = await openGallery();

    await act(async () => {
      window.dispatchEvent(pressKey("Escape"));
    });

    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
