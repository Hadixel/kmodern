# 05: Separating the bottom bezel and purchase bar

**What to build:** On phones, the floating navigation bezel has an ink backdrop at the viewport edge, while the Product purchase bar and page content remain readable and independently usable.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] The area beneath the floating mobile navigation bezel is ink-black, including at the end of dark pages.
- [ ] The fixed Product price and purchase controls remain above scrolling content but below the navigation layer.
- [ ] Shoppers can scroll to and read the final Product details without either fixed surface covering them.
- [ ] Safe-area insets and the existing mobile navigation footprint are respected.
- [ ] Desktop Product purchase behavior is unchanged.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (feature `0abea60`, merged `c2c72fb`). The fixed bottom-surface geometry now lives once in `globals.css`: the nav's ink ledge spans the full reserved footprint (safe-area included) behind and beneath the floating bezel, the purchase bar sits at `z-30` below the nav's `z-40`, and Product pages reserve space so the last details clear both surfaces. Components only name `.mobile-bottom-nav` / `.mobile-purchase-bar`; desktop purchase behaviour is unchanged. `bottom-surfaces.test.ts` pins the geometry; the ink band's exact height still deserves a 360/390px browser check.
