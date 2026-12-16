// @vitest-environment happy-dom

import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
}));

import MobileSearchButton from "@/search/components/mobile-search-button";
import SearchBar from "@/search/components/search-bar";

function stubSearch(body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/search?hot=1")) {
        return { ok: true, json: async () => body } as unknown as Response;
      }
      throw new Error(`Unexpected search request: ${url}`);
    }),
  );
}

describe("the phone search surface", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    push.mockClear();
    stubSearch({ results: [{ slug: "yakhchal", name: "یخچال ساید" }] });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  });

  /* The trigger lives inside the floating bottom bar, which is its own
     stacking context (fixed, blurred, z-40). The search surface has to leave
     that context, so the rehearsal renders it inside the same kind of layer. */
  async function renderTrigger(ui: ReactElement = createElement(MobileSearchButton, {})) {
    await act(async () => {
      root.render(
        createElement(
          "nav",
          {
            "aria-label": "ناوبری موبایل",
            style: { position: "fixed", zIndex: 40, backdropFilter: "blur(12px)" },
          },
          ui,
        ),
      );
    });
  }

  async function open() {
    await renderTrigger();
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[aria-label="جستجو"]')?.click();
    });
  }

  const dialog = () => document.querySelector('[role="dialog"]');
  const searchInput = () =>
    dialog()?.querySelector<HTMLInputElement>('input[aria-label="جستجو در همه کالاها"]');

  it("opens as a page-level search surface, focused, with its suggestions ready", async () => {
    await open();

    expect(dialog()).not.toBeNull();
    expect(dialog()?.getAttribute("aria-modal")).toBe("true");
    // Outside the bottom bar's stacking context: a direct child of <body>.
    expect(dialog()?.parentElement).toBe(document.body);
    expect(searchInput()).not.toBeNull();
    expect(document.activeElement).toBe(searchInput());
    expect(dialog()?.textContent).toContain("جستجوهای پرطرفدار");
    expect(dialog()?.textContent).toContain("یخچال ساید");
  });

  it("goes away on Escape and through its close control", async () => {
    await open();

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(dialog()).toBeNull();

    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[aria-label="جستجو"]')?.click();
    });
    expect(dialog()).not.toBeNull();

    await act(async () => {
      dialog()?.querySelector<HTMLButtonElement>('button[aria-label="بستن"]')?.click();
    });
    expect(dialog()).toBeNull();
  });

  it("navigates to the listing a suggestion leads to, then dismisses itself", async () => {
    await open();

    const suggestion = [...(dialog()?.querySelectorAll("button") ?? [])].find(
      (button) => button.textContent?.trim() === "یخچال ساید",
    );
    expect(suggestion).toBeDefined();

    await act(async () => {
      suggestion?.click();
    });

    expect(push).toHaveBeenCalledWith(`/products?q=${encodeURIComponent("یخچال ساید")}`);
    expect(dialog()).toBeNull();
  });

  it("submits a typed query to its listing and dismisses itself", async () => {
    await open();

    const input = searchInput()!;
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setValue?.call(input, "هود");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });

    expect(push).toHaveBeenCalledWith(`/products?q=${encodeURIComponent("هود")}`);
    expect(dialog()).toBeNull();
  });

  it("keeps the surface open while the shopper works inside it", async () => {
    localStorage.setItem("kmodern_recent_searches", JSON.stringify(["هود"]));
    await open();

    const clear = [...(dialog()?.querySelectorAll("button") ?? [])].find(
      (button) => button.textContent?.trim() === "پاک کردن",
    );
    expect(clear).toBeDefined();

    await act(async () => {
      clear?.click();
    });

    expect(dialog()).not.toBeNull();
    expect(localStorage.getItem("kmodern_recent_searches")).toBeNull();
  });

  it("dismisses when the shopper taps the empty surface around the results", async () => {
    await open();

    const results = dialog()?.querySelector<HTMLElement>('[aria-label="نتایج جستجو"]');
    expect(results).not.toBeNull();

    await act(async () => {
      results?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(dialog()).toBeNull();
  });
});

describe("desktop search", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    stubSearch({ results: [] });
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  });

  it("keeps its inline suggestion panel and never takes over the screen", async () => {
    await act(async () => {
      root.render(createElement(SearchBar));
    });

    const input = container.querySelector<HTMLInputElement>(
      'input[aria-label="جستجو در همه کالاها"]',
    );
    expect(input).not.toBeNull();

    await act(async () => {
      input?.focus();
    });

    expect(container.querySelector('[role="region"][aria-label="نتایج جستجو"]')).not.toBeNull();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});
