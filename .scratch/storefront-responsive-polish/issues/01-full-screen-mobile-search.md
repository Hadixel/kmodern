# 01: Making mobile search a full-screen surface

**What to build:** Opening search on a phone presents a dedicated, viewport-filling search experience where shoppers can use the existing suggestions and results without losing the rounded input bezel.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Tapping the mobile search control opens a full-screen surface above the page and bottom navigation.
- [ ] The search input keeps its rounded shape while idle, focused, and filled at narrow widths.
- [ ] The existing suggestions and live results remain available, and selecting a result navigates as before.
- [ ] The input receives focus on open; Escape, the close control, and navigation dismiss the surface.
- [ ] Desktop search behavior is unchanged.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (feature `2bf09ab`, merged `54b1cb9`). Search now portals to `<body>` at `z-60`, above the bottom navigation, fills the viewport, keeps `rounded-card` in idle/focus/filled states, autofocuses on open, and closes via Escape, the close control, an empty-surface tap and navigation without closing on inner controls such as «پاک کردن». Suggestions and result navigation are unchanged; the desktop `SearchBar` is untouched. `mobile-search-surface.test.ts` covers the surface and dismissal; the store suite is green. Visual confirmation of the rounded bezel at 360/390px (including iOS `type=search`) remains recommended in a browser walkthrough.
