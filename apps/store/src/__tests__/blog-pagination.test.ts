import { isValidElement, type ReactElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getPublishedPostPage } = vi.hoisted(() => ({
  getPublishedPostPage: vi.fn(),
}));

vi.mock("@/lib/queries", () => ({ getPublishedPostPage }));

function elements(node: ReactNode): ReactElement<{ children?: ReactNode; href?: string }>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<{ children?: ReactNode; href?: string }>;
  return [element, ...elements(element.props.children)];
}

function posts(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `post-${index + 1}`,
    slug: `post-${index + 1}`,
    title: `مطلب ${index + 1}`,
    excerpt: null,
    coverImage: null,
    publishAt: null,
  }));
}

async function showBlog(page?: string | string[]) {
  const { default: BlogPage } = await import("@/app/blog/page");
  return BlogPage({ searchParams: Promise.resolve({ page }) });
}

describe("the published blog pagination", () => {
  afterEach(() => {
    getPublishedPostPage.mockReset();
  });

  it("uses the requested page and shows no more than five post links", async () => {
    getPublishedPostPage.mockResolvedValue({ posts: posts(5), hasNextPage: true });

    const tree = await showBlog("2");
    const links = elements(tree).filter((element) => /^\/blog\/post-\d+$/.test(element.props.href ?? ""));

    expect(getPublishedPostPage).toHaveBeenCalledWith(2);
    expect(links.map((link) => link.props.href)).toEqual([
      "/blog/post-1",
      "/blog/post-2",
      "/blog/post-3",
      "/blog/post-4",
      "/blog/post-5",
    ]);
    expect(elements(tree).some((element) => element.props.href === "/blog?page=3")).toBe(true);
    expect(elements(tree).some((element) => element.props.href === "/blog?page=1")).toBe(true);
  });

  it("keeps the first page within five posts and omits the next link on the final page", async () => {
    getPublishedPostPage.mockResolvedValue({ posts: posts(5), hasNextPage: false });

    const tree = await showBlog("1");
    const hrefs = elements(tree).map((element) => element.props.href);

    expect(getPublishedPostPage).toHaveBeenCalledWith(1);
    expect(hrefs.filter((href) => /^\/blog\/post-\d+$/.test(href ?? ""))).toHaveLength(5);
    expect(hrefs).not.toContain("/blog?page=2");
    expect(hrefs).not.toContain("/blog?page=0");
  });

  it("offers only the newer page once the last page is reached", async () => {
    getPublishedPostPage.mockResolvedValue({ posts: posts(1), hasNextPage: false });

    const tree = await showBlog("3");
    const hrefs = elements(tree).map((element) => element.props.href);

    expect(hrefs).toContain("/blog?page=2");
    expect(hrefs).not.toContain("/blog?page=4");
  });

  it.each([undefined, "0", "1.5", "invalid", ["2", "3"]])(
    "normalizes invalid page values (%s) to the first page",
    async (page) => {
      getPublishedPostPage.mockResolvedValue({ posts: [], hasNextPage: false });

      await showBlog(page);

      expect(getPublishedPostPage).toHaveBeenCalledWith(1);
    },
  );
});
