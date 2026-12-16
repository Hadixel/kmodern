# 11: Moving gallery controls off the image

**What to build:** On narrow screens, shoppers can navigate a Product’s images without the previous/next buttons obscuring the image.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Previous and next controls sit beside the image stage rather than over its edges on phone widths.
- [ ] The image remains large enough to inspect, and the controls remain usable at narrow viewport widths.
- [ ] RTL direction, accessible labels, keyboard behavior, and image navigation remain correct.
- [ ] Wider-screen gallery behavior is unchanged.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (`60bc1f9` groundwork, verified and tested in `c28444b`, merged `655951c`). In the full-screen gallery the previous/next controls are siblings of the image stage at every width — no overlay or absolute positioning — with the image remaining the large element between them. RTL order, accessible labels, arrow-key stepping and focus return are pinned by `product-gallery-lightbox.test.ts`, which fails if the old overlay classes return. Wider-screen behaviour is unchanged.
