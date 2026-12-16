import { describe, expect, it, vi } from "vitest";
import { navigateOrderBack } from "./order-navigation";

describe("order detail back navigation", () => {
  it("uses browser history when a previous entry is available", () => {
    const history = { length: 2, back: vi.fn() };
    const router = { back: vi.fn(), push: vi.fn() };

    navigateOrderBack(history, router);

    expect(router.back).toHaveBeenCalledOnce();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("returns to order history when the order page is the only history entry", () => {
    const history = { length: 1, back: vi.fn() };
    const router = { back: vi.fn(), push: vi.fn() };

    navigateOrderBack(history, router);

    expect(router.back).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith("/orders");
  });
});
