# 08: Paginating published blog posts

**What to build:** Blog readers browse the newest published posts in pages of five, with clear previous/next navigation and no duplicate or unpublished posts.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [ ] The public blog read accepts a validated one-based page and returns at most five posts plus a correct indication of whether another page exists.
- [ ] Posts remain newest-first and drafts never appear in any page.
- [ ] The first page may feature its first post, but the featured post counts toward that page’s five-post maximum.
- [ ] Previous and next controls navigate to the correct page; no next control appears after the final page.
- [ ] Page boundaries do not duplicate posts, and invalid page values are handled consistently.
- [ ] The page remains dynamically rendered and does not add a total-count database query.

## Comments

2026-12-16 (implement-spec): Implemented on `integration/storefront-responsive-polish` (feature `c6bb10d`, contract agreement `01e558f`, merged `f5d00fb`). The public posts read takes a validated one-based `page`, serves at most five newest-first published posts with an `id` tiebreak for stable boundaries, and reports `hasNextPage` from a single lookahead row — no count query and no draft leakage. The Storefront pages the index with previous/next controls, features only the first post of page one (inside the five), and renders an honest empty state past the last page. `BLOG_PAGE_SIZE` lives once in `@kmodern/contracts` and also caps the home teaser. Verification gap: the gateway integration assertions could not run here (`TEST_DATABASE_URL` unset, no Docker); store/contracts tests and all typechecks are green.
