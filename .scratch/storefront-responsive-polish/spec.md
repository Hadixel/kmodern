Status: implemented
Labels: [ready-for-agent]
Phase: Store

# Storefront Responsive Shopping UX Polish

## Problem Statement

Several Storefront interactions are awkward or visually unfinished on phones. Opening search does not feel like a deliberate full-screen task, the input loses its rounded bezel while focused, and the floating bottom navigation can sit over a white patch at the end of a dark page. Product-detail content and its fixed purchase bar compete for the same space. Account and order screens have an overflowing IBAN, an order chevron pointing inward, an unwieldy order reference, and no direct way back.

The mobile category menu and footer distribute links into long or unbalanced columns with excessive empty space. The blog index places too many posts on one page, the manufacturer-logo rail has wide gaps on small screens, and trust badges do not share a consistent alignment. Product listings should not show a misleading “۶۰ محصول” count, and image-navigation controls should not cover a Product on narrow screens.

## Solution

Polish the responsive Storefront as one coherent Persian RTL experience. Make mobile search an immersive, consistently rounded full-screen surface; use centered, balanced navigation groups; keep fixed purchase and navigation surfaces distinct from page content; and improve order, payment, blog, and Product-discovery cues. Preserve the Showcase language: cool monochrome surfaces, restrained Flame blue, accessible focus and touch targets, and RTL-aware layout.

## User Stories

1. As a mobile shopper, I want search to open as a full-screen task, so that results and suggestions have room without competing with the page beneath.
2. As a mobile shopper, I want the search input's rounded bezel to remain rounded while idle, focused, and filled, so that the control never breaks into a rectangle.
3. As a mobile shopper, I want search suggestions to remain available in the full-screen view, so that I can discover or open a Product without first submitting a query.
4. As a keyboard or assistive-technology user, I want search to autofocus, have a clear close action, and close with Escape or navigation, so that the modal remains usable without a pointer.
5. As a shopper paying by card transfer, I want the instruction to send my payment receipt to support to stand out in bold, so that I do not mistake the transfer details for the final payment step.
6. As a shopper, I want the IBAN and card number to remain inside their information cards at narrow widths, so that I can read and copy the complete account details.
7. As a shopper viewing an Order, I want its forward chevron to point outward toward the next page, so that the direction of navigation is clear in RTL.
8. As a shopper, I want the footer's quick links and account links in a balanced, centered group, so that the footer does not leave a large empty row beneath a generic menu heading.
9. As a mobile shopper, I want category links arranged in an easy-to-scan, horizontally centered menu, so that I can reach a Product category without scrolling through a narrow text-only list.
10. As a mobile shopper, I want the area behind the floating navigation bezel to remain ink-black at the bottom of dark pages, so that the bezel does not appear to float over a white gap.
11. As a shopper arriving directly at an Order page, I want a clear back control with a safe fallback to my order history, so that I can leave the page without relying on browser history being populated.
12. As a mobile shopper, I want the Storefront header to show the logo beside “خانه مدرن,” so that the brand is recognizable even when the small mark is hard to read.
13. As a shopper, I want Order references to be shorter and easier to read, so that I can identify an Order when speaking to support.
14. As a shopper, I want the complete Order reference to remain stable in links and gateway lookups, so that simplifying its presentation does not break access to my Order.
15. As a mobile shopper, I want less empty space between manufacturer logos, so that more Brands pass through the visible rail at once.
16. As a mobile shopper, I want the category menu's primary destinations and shortcuts centered and grouped, so that its large blank area is replaced by useful, touch-friendly navigation.
17. As a blog reader, I want no more than five published posts on a page, so that the index is easier to scan and load.
18. As a blog reader, I want clear previous/next pagination, so that I can browse older published posts without one very long page.
19. As a mobile shopper, I want the fixed Product price and purchase bar to stay distinct from the bottom navigation and scrolling content, so that neither controls nor Product details are obscured.
20. As a shopper, I want trust badges aligned consistently across their grid, so that labels and icons form a clean, readable row on mobile and desktop.
21. As a shopper browsing a horizontal Product rail, I want a “مشاهده همه” card at the rail's terminal end, so that I can continue to the full catalogue after the visible Products.
22. As a shopper on a Product listing, I want the misleading “۶۰ محصول” display removed from desktop and mobile controls, so that the toolbar can focus on filtering and sorting.
23. As a mobile shopper, I want listing filter and sort controls presented as one compact, centered toolbar, so that they are easy to reach without crowding the Product title or grid.
24. As a shopper viewing a Product gallery on a narrow screen, I want previous/next controls beside rather than over the image, so that the Product remains unobstructed while the controls stay usable.
25. As a Persian-speaking shopper, I want all revised surfaces to preserve natural Persian copy, RTL flow, and readable Persian digits, so that the Storefront remains coherent.

## Implementation Decisions

- **Mobile search**: retain the existing shared suggestion and result behavior, but present it as a true viewport-filling modal independent of the bottom-navigation stacking context. Keep the input bezel rounded in every state, autofocus on open, and retain close, Escape, backdrop, and navigation dismissal.
- **Header identity**: pair the supplied logo with the customer-facing store name “خانه مدرن” in the mobile header. Keep the mark undistorted and the combined lockup centered in the available header space.
- **Mobile menu**: retain the gateway-provided category tree and existing routes. Present root categories in a centered, touch-friendly two-column layout, keep subcategories visibly associated with their parent, and give “همه محصولات” and account/blog shortcuts clear, balanced positions.
- **Footer navigation**: combine the CMS footer links and account/order/cart shortcuts under a concise quick-links group; keep categories as a separate balanced group. Replace the generic split between “منوی فوتر” and “حساب و خرید” with a centered layout that does not strand a third group in a mostly empty row. Preserve all resolved hrefs and the footer's configured content.
- **Bottom surfaces**: add an ink backdrop beneath the mobile navigation bezel at the viewport edge. Keep the floating bezel above page content and preserve safe-area spacing so the backdrop does not cover content.
- **Product listing**: remove the product-count label from all listing toolbar variants. Keep active-filter chips and sort links, and consolidate mobile filter/sort affordances into a compact centered arrangement without a duplicate count.
- **Product detail and gallery**: keep the fixed purchase bar above scrolling Product content but below the mobile navigation layer, reserving enough scroll space for both. In the full-screen gallery, lay out the previous/next controls as siblings of the image stage instead of overlaying its edges on narrow viewports.
- **Payment instructions**: emphasize the existing instruction to send the transfer receipt to support and constrain the LTR card/IBAN values so they wrap or scale within their cards. Preserve copy actions and the current support-based receipt workflow; do not imply that the Storefront accepts an upload.
- **Order navigation and reference**: point the order-row chevron outward in RTL and add an Order-page back control that uses browser history with `/orders` as a safe fallback. Format the customer-facing number as Jalali year plus a minimum four-digit sequence (for example, `۱۴۰۵-۰۰۱۰`), while preserving the full canonical order number in URLs, gateway reads, and stored data.
- **Blog pagination**: add a validated one-based page parameter to the public published-post read, return at most five posts per page plus whether another page exists, and render previous/next links from the Storefront page. Page one may feature its first post, but that featured post counts toward the five-post limit. Keep published-post ordering newest-first and do not add a total-count query.
- **Homepage rails and service cues**: tighten the manufacturer LogoLoop gap on narrow screens, align trust-badge icon and label columns across the responsive grid, and keep a “مشاهده همه” card at the terminal end of the relevant horizontal Product rail.
- **Design system**: use existing HeroUI, shared Showcase components, and design tokens. Keep 10px control/card radii, RTL logical layout, readable focus states, and Flame blue limited to its established activation role.
- **Data boundaries**: no client imports from the data tier. Blog pagination remains a public gateway read; no database schema or Order write-model change is required.

## Testing Decisions

- Good tests assert what a shopper can see and do—visible controls, navigation destinations, pagination boundaries, no overflow, and whether important information remains readable—not Tailwind class strings or component implementation details.
- Test the Storefront behavior at the highest practical seams: rendered mobile search/menu/footer/order/payment/Product surfaces and the blog page's page-to-gateway interaction. Prior art includes Storefront page-gateway and gateway-chrome tests, the Listing Pulse model tests, the manufacturer-marquee tests, and the shared ProductGallery tests.
- Test the public blog read through the gateway's existing storefront-read seam: page one and page two return distinct, newest-first published posts; each contains at most five; the next-page signal is correct at the end; drafts never appear; and invalid page values are rejected or normalized consistently.
- Test Order presentation with long canonical numbers and narrow viewports: the compact reference is readable, links still use the full identifier, the back action falls back to order history when there is no useful browser history, and the chevron indicates forward navigation in RTL.
- Verify payment and Product detail at 360px and 390px: the IBAN/card values do not create horizontal page overflow, the receipt instruction is prominent, and the fixed purchase bar, bezel, safe-area inset, and final Product content do not overlap.
- Run a responsive browser walkthrough at narrow mobile, tablet, and desktop widths for search opening/closing, centered menu and footer groups, blog pagination, trust-badge alignment, marquee density, listing toolbar, Product rail end-card, and gallery navigation. Check keyboard focus, Escape behavior, touch targets, and reduced-motion behavior where applicable.

## Out of Scope

- Adding a file-upload endpoint, object storage, or a new payment-receipt verification workflow. Receipt submission remains through the existing support channels.
- Changing how the gateway allocates Order numbers, changing their database representation, or changing the canonical Order URL.
- Changing authentication, search ranking, Product data, Brand attribution, category taxonomy, payment methods, or checkout calculations.
- Replacing the Storefront's design language, introducing a second accent color, or rebuilding unrelated pages.
- Adding a database migration or making a direct data-tier import from the Storefront.

## Further Notes

- This spec refines the existing mobile search and Showcase navigation rather than reopening the completed search-suggestions or authentication work.
- The terminal “مشاهده همه” card already exists in the Product slider; preserve that treatment and verify its position rather than introducing a competing card design.
- The prior Listing Pulse specification called for a visible result count. This owner request supersedes that presentation requirement: the listing filters and sorting remain, but the result-count label is removed.
- The count removal and non-overlapping gallery controls are already reflected in the current working tree; keep those outcomes while completing the remaining surfaces.
- The public blog remains dynamically served, consistent with the Storefront's accepted dynamic-rendering decision.

## Comments

2026-12-16 (implement-spec): All eleven tickets are resolved on `integration/storefront-responsive-polish` (tickets merged `94d7bd3`…`655951c`, review fixes `be738f2`…`7199350`). Store 153/153, packages/ui 24/24, packages/contracts 21/21, and cold typechecks for store, api, ui and contracts are green. Two verification gaps are recorded rather than hidden: the gateway integration suite (including the new blog-pagination assertions) could not run here because `TEST_DATABASE_URL` is unset and Docker is unavailable; and no browser walkthrough was possible, so spacing, the ink ledge height and the rounded search bezel at 360/390px remain visual checks. The pre-existing `torob.test.ts` metadata case still exceeds vitest's 5s default and is unrelated to this spec.
