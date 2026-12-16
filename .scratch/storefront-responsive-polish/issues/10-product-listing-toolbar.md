# 10: Removing the listing count and refining controls

**What to build:** Product listings omit the misleading “۶۰ محصول” label and present filter and sort actions in a compact, centered mobile toolbar without losing active-filter or sorting behavior.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] The “۶۰ محصول” result-count label is absent from mobile and desktop listing controls.
- [ ] The mobile filter and sort controls form a compact, centered toolbar that fits narrow screens.
- [ ] Active filter chips remain visible and removable.
- [ ] Sort choices remain available and preserve the current query and category as appropriate.
- [ ] Listing pages retain the same Products and filtering results.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (feature `c5d29be`, merged `e60c568`; review follow-up `c50da7a`). The misleading «۶۰ محصول» count is absent from every listing control and pinned by a rendered-output test. Mobile filter/sort is one compact centered sticky row with removable chips beneath it, sorting keeps the current query/category, and the filter drawer keeps category filtering. Chip and sort-link markup each have one shared home used by the mobile and desktop bars; control radii are the 10px token and the primary controls meet the touch-target floor. Listing results are unchanged.
