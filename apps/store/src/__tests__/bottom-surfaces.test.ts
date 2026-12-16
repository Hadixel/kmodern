import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import postcss from "postcss";

/*
 * The two fixed phone surfaces at the bottom of the Storefront — the floating
 * navigation capsule and the Product purchase bar — are drawn from one place:
 * `globals.css`. Components only name them, so these assertions read the
 * stylesheet the browser reads.
 *
 * There is no browser harness in this suite, so the CSS source is the available seam: each
 * assertion below pins one geometry invariant rather than restating a whole declaration.
 */
const stylesheet = postcss.parse(
  readFileSync(new URL("../app/globals.css", import.meta.url), "utf8"),
);

const MOBILE = "max-width: 1023px";
/* Reserved space is one value everywhere: the nav's own footprint. */
const FOOTPRINT = "var(--mobile-bottom-nav-height)";

function normalise(selector: string): string {
  return selector.replace(/\s+/g, " ").trim();
}

function rule(selector: string, mobile = false): postcss.Rule | undefined {
  const wanted = normalise(selector);
  let match: postcss.Rule | undefined;
  const visit = (container: postcss.Container) => {
    container.walkRules((candidate) => {
      if (normalise(candidate.selector) === wanted) match = candidate;
    });
  };

  if (mobile) {
    stylesheet.walkAtRules("media", (media) => {
      if (media.params.includes(MOBILE)) visit(media);
    });
  } else {
    stylesheet.nodes?.forEach((node) => {
      if (node.type === "rule" && normalise(node.selector) === wanted) {
        match = node;
      }
    });
  }

  return match;
}

function declaration(
  target: postcss.Rule | undefined,
  property: string,
): string | undefined {
  if (!target) return undefined;
  return target.nodes.find(
    (node): node is postcss.Declaration =>
      node.type === "decl" && node.prop === property,
  )?.value;
}

describe("phone bottom surfaces", () => {
  it("seats the floating navigation capsule on an ink ledge at the viewport edge", () => {
    const navigation = rule(".mobile-bottom-nav", true);
    const ledge = rule(".mobile-bottom-nav::before", true);

    // The capsule floats clear of the home indicator.
    expect(declaration(navigation, "position")).toBe("fixed");
    expect(declaration(navigation, "bottom")).toContain("env(safe-area-inset-bottom)");

    // The ledge spans the whole footprint the page reserves for the navigation
    // (row + safe area), so the end of a dark page cannot show a white sliver
    // through or beneath the capsule.
    expect(declaration(ledge, "position")).toBe("fixed");
    expect(declaration(ledge, "inset-inline")).toBe("0");
    expect(declaration(ledge, "inset-block-end")).toBe("0");
    expect(declaration(ledge, "height")).toBe(FOOTPRINT);
    expect(declaration(ledge, "background")).toBe("var(--color-ink)");
    expect(declaration(ledge, "pointer-events")).toBe("none");

    // Painted inside the navigation layer, behind the capsule itself.
    expect(Number(declaration(ledge, "z-index"))).toBeLessThan(0);
  });

  it("keeps the purchase bar over the page but beneath the navigation layer", () => {
    const desktop = rule(".mobile-bottom-nav, .mobile-purchase-bar");
    const navigation = rule(".mobile-bottom-nav", true);
    const bar = rule(".mobile-purchase-bar", true);

    // Desktop keeps the sticky purchase panel; neither fixed phone surface shows.
    expect(declaration(desktop, "display")).toBe("none");

    expect(declaration(bar, "position")).toBe("fixed");
    // Rests exactly on the top edge of the navigation footprint.
    expect(declaration(bar, "bottom")).toBe(FOOTPRINT);

    const barLayer = Number(declaration(bar, "z-index"));
    const navLayer = Number(declaration(navigation, "z-index"));
    expect(barLayer).toBeGreaterThan(0);
    expect(barLayer).toBeLessThan(navLayer);
  });

  it("reserves scroll space so the last product details clear the purchase bar", () => {
    const productPage = rule("body:has(.product-mobile-bar)", true);
    const padding = declaration(productPage, "padding-bottom") ?? "";

    // The reservation is the navigation footprint plus room for the purchase bar and the home
    // indicator; the exact expression is not the rule, all three parts being present is.
    expect(padding).toContain(FOOTPRINT);
    expect(padding).toContain("7.5rem");
    expect(padding).toContain("env(safe-area-inset-bottom)");
  });
});
