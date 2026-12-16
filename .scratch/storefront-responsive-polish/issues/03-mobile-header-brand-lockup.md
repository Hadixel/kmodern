# 03: Pairing the logo with the store name

**What to build:** The mobile Storefront header clearly identifies خانه مدرن with a centered lockup that pairs the supplied logo and store name.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] The mobile header displays the undistorted logo beside “خانه مدرن”.
- [ ] The combined lockup remains visually centered and fits narrow phone widths without colliding with other controls.
- [ ] The logo link retains an accessible name and continues to navigate home.
- [ ] Desktop header layout and branding remain unchanged.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (feature `93adfbd`, merged `2273de4`). The phone header shows the real 512×512 `/icons/logo.png` in a square, undistorted box beside «خانه مدرن», as the only child of the centered phone band; the link keeps `href="/"` and the accessible store name, and the name truncates safely at narrow widths. Desktop header rows are untouched. `site-header-brand-lockup.test.ts` covers the lockup; visual centering at 320px stays a browser-walkthrough item.
