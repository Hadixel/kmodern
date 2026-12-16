# 07: Clarifying Order navigation and references

**What to build:** Shoppers can move confidently between Order history and an Order detail page, with outward RTL navigation cues and a shorter customer-facing Order reference that does not alter the canonical identifier.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] Order rows show a chevron that points outward toward the Order detail page in RTL.
- [ ] The Order detail page offers a clear back action and falls back to Order history when browser history is unavailable.
- [ ] Customer-facing Order references use the Jalali year plus a minimum four-digit sequence, for example `۱۴۰۵-۰۰۱۰`.
- [ ] Order links, gateway lookups, and stored values continue to use the complete canonical Order number.
- [ ] The shortened reference is consistent in Order history, detail headings, and receipt instructions.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (feature `6aa3654`, merged `523e0b5`). Order rows point their chevron outward in RTL via logical properties; the detail page has a back control that uses browser history with `/orders` as the fallback for directly-opened pages, ignoring modifier clicks. The customer-facing reference is the Jalali year plus a minimum four-digit sequence (`۱۴۰۵-۰۰۰۰۱۰`) through `@kmodern/contracts`, while URLs, gateway reads and stored values keep the full canonical order number. `order-reference.test.ts`, `order-navigation.test.ts` and `order-detail-page.test.ts` cover it.
