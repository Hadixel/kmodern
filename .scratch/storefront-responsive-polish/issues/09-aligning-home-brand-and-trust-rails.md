# 09: Aligning home brand and trust rails

**What to build:** Horizontal brand and service cues on the Storefront feel denser and more orderly on phones, while Product rails finish with a clear path to the full catalogue.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Manufacturer logos have less spacing on narrow screens so more marks are visible during the rail’s pass.
- [ ] Trust-badge icons and labels align consistently across the responsive grid.
- [ ] The Product rail ends with the existing “مشاهده همه” card linking to the full Product listing.
- [ ] Reduced-motion and existing navigation behavior remain intact.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (feature `e05fc49`, merged `15adbf3`). The manufacturer marquee tightens its gap below `sm` so more marks cross the rail; trust badges now share an icon column plus label column per grid cell across breakpoints; the existing terminal «مشاهده همه» card was verified at the end of the Product rail rather than redesigned. Reduced-motion and navigation behaviour are untouched. `home-rails.test.ts` covers the structure, with a documented CSS-source seam for the marquee gap.
