import type { CartItemInput } from "@/cart/lib/cart";

export interface EnrichedCartResponse<TLine> {
  lines: TLine[];
  subtotal: number;
  rejectedVariantIds?: string[];
}

const ATTEMPTS = 3;
const RETRY_DELAY_MS = 700;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/*
 * Ask the gateway, through our own route, to resolve the device cart.
 *
 * A deploy restarts the storefront and the gateway containers, so a request
 * that lands in that window can fail with a network error or a 5xx while the
 * very next one succeeds. Retrying those transient failures here keeps the
 * cart page from showing its load-error state for a restart it would have
 * survived a moment later. A 4xx is deterministic and is returned at once.
 */
export async function enrichCart<TLine>(lines: CartItemInput[]): Promise<EnrichedCartResponse<TLine>> {
  let lastError: unknown = new Error("cart-enrich");
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      const response = await fetch("/api/cart/enrich", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(lines),
      });
      if (response.ok) return (await response.json()) as EnrichedCartResponse<TLine>;
      lastError = new Error(`cart-enrich-${response.status}`);
      if (response.status >= 400 && response.status < 500) break;
    } catch (error) {
      lastError = error;
    }
    if (attempt < ATTEMPTS - 1) await wait(RETRY_DELAY_MS);
  }
  throw lastError;
}
