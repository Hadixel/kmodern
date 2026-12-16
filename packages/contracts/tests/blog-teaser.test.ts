// The home page's blog teaser may draw at most five published posts.
//
// Five is not a preference here, it is the ceiling of the read the teaser calls: the storefront's
// public posts read serves no more than five on a page, so a teaser configured for six would show a
// fifth card and leave the sixth slot empty — a number the CMS promised and the gateway could not
// deliver. These tests pin the boundary at the contract, where the panel and the gateway both read
// it, so the two cannot disagree again without a red suite.

import { describe, expect, it } from "vitest";
import { blogTeaserProps } from "../src/index.js";

function props(limit: unknown) {
  return blogTeaserProps.safeParse({ limit });
}

describe("a blog teaser's post count", () => {
  it("accepts a count the public read can serve, up to five", () => {
    for (const limit of [1, 3, 5]) expect(props(limit).success).toBe(true);
  });

  it("still defaults to three posts when the operator names no count", () => {
    const parsed = blogTeaserProps.safeParse({});
    expect(parsed.success && parsed.data.limit).toBe(3);
  });

  it("refuses a sixth post, which no public page of posts serves", () => {
    expect(props(6).success).toBe(false);
  });

  it("refuses a count that is not a positive whole number", () => {
    for (const limit of [0, -1, 2.5]) expect(props(limit).success).toBe(false);
  });
});
