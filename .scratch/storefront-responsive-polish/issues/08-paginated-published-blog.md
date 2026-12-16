# 08: Paginating published blog posts

**What to build:** Blog readers browse the newest published posts in pages of five, with clear previous/next navigation and no duplicate or unpublished posts.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The public blog read accepts a validated one-based page and returns at most five posts plus a correct indication of whether another page exists.
- [ ] Posts remain newest-first and drafts never appear in any page.
- [ ] The first page may feature its first post, but the featured post counts toward that page’s five-post maximum.
- [ ] Previous and next controls navigate to the correct page; no next control appears after the final page.
- [ ] Page boundaries do not duplicate posts, and invalid page values are handled consistently.
- [ ] The page remains dynamically rendered and does not add a total-count database query.
