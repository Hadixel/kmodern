# 02: Centering the mobile category menu

**What to build:** The mobile category menu presents the gateway-provided category tree as centered, touch-friendly navigation that makes primary destinations and shortcuts easy to reach.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Root categories appear in a balanced, horizontally centered grid on phone widths.
- [ ] Child categories remain visibly associated with their parent and navigate to their existing destinations.
- [ ] “همه محصولات” remains an obvious primary destination.
- [ ] Account and blog shortcuts are grouped clearly without leaving a large unused area in the drawer.
- [ ] The drawer remains keyboard-accessible and dismissible, and larger-screen navigation is unchanged.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (feature `91be772`, merged `94d7bd3`). The drawer now draws the gateway category tree as a centered two-column grid, keeps subcategories nested under their parent, keeps «همه محصولات» a primary destination, and groups account/blog shortcuts without a stranded empty row. `mobile-menu.test.ts` covers the navigation; larger-screen navigation is unchanged.
