# 04: Balancing footer navigation groups

**What to build:** The footer gives shoppers a compact, centered set of useful links without separating account shortcuts into an unbalanced row beneath a generic footer-menu heading.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] CMS footer links and account, order-history, and cart shortcuts are grouped under a concise quick-links heading.
- [ ] Product categories remain a distinct, balanced group beside the quick links.
- [ ] Mobile layout does not strand a third group in a mostly empty row.
- [ ] Existing configured links, resolved destinations, and contact details remain available.
- [ ] Footer groups remain readable and balanced at tablet and desktop widths.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (`d705dda`), with review follow-up `c828706`. CMS footer links and the account/order/cart/blog shortcuts share one centered «پیوندهای سریع» group; categories stay a separate balanced group; the third mostly-empty row is gone. Duplicate hrefs collapse to the operator's configured label, so no configured link disappears and list keys are honest. `site-footer.test.ts` covers the groups and dedupe; contact details and resolved destinations are preserved at tablet and desktop widths.
