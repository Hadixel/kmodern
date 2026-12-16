# 07: Clarifying Order navigation and references

**What to build:** Shoppers can move confidently between Order history and an Order detail page, with outward RTL navigation cues and a shorter customer-facing Order reference that does not alter the canonical identifier.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Order rows show a chevron that points outward toward the Order detail page in RTL.
- [ ] The Order detail page offers a clear back action and falls back to Order history when browser history is unavailable.
- [ ] Customer-facing Order references use the Jalali year plus a minimum four-digit sequence, for example `۱۴۰۵-۰۰۱۰`.
- [ ] Order links, gateway lookups, and stored values continue to use the complete canonical Order number.
- [ ] The shortened reference is consistent in Order history, detail headings, and receipt instructions.
