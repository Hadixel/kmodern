import React, { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));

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
    const markup = renderToStaticMarkup(tree);

    expect(getPublishedPostPage).toHaveBeenCalledWith(2);
    expect(links.map((link) => link.props.href)).toEqual([
      "/blog/post-1",
      "/blog/post-2",
      "/blog/post-3",
      "/blog/post-4",
      "/blog/post-5",
    ]);
    expect(markup).toContain('href="/blog?page=3"');
    expect(markup).toContain('href="/blog?page=1"');
  });

  it("keeps the first page within five posts and omits the next link on the final page", async () => {
    getPublishedPostPage.mockResolvedValue({ posts: posts(5), hasNextPage: false });

    const tree = await showBlog("1");
    const markup = renderToStaticMarkup(tree);

    expect(getPublishedPostPage).toHaveBeenCalledWith(1);
    expect(markup.match(/href="\/blog\/post-\d+"/g)).toHaveLength(5);
    expect(markup).not.toContain('href="/blog?page=2"');
    expect(markup).not.toContain('href="/blog?page=0"');
  });

  it("offers only the newer page once the last page is reached", async () => {
    getPublishedPostPage.mockResolvedValue({ posts: posts(1), hasNextPage: false });

    const markup = renderToStaticMarkup(await showBlog("3"));

    expect(markup).toContain('href="/blog?page=2"');
    expect(markup).not.toContain('href="/blog?page=4"');
  });

  it("does not tell a reader the blog is empty when an older page ran out", async () => {
    getPublishedPostPage.mockResolvedValue({ posts: [], hasNextPage: false });

    const tree = await showBlog("9");
    const markup = renderToStaticMarkup(tree);

    expect(markup).toContain("مطلبی در این صفحه پیدا نشد");
    expect(markup).not.toContain("هنوز مطلبی منتشر نشده است");
    expect(markup).toContain('href="/blog"');
  });

  it("still says nothing is published when the first page is empty", async () => {
    getPublishedPostPage.mockResolvedValue({ posts: [], hasNextPage: false });

    const tree = await showBlog();
    const markup = renderToStaticMarkup(tree);

    expect(markup).toContain("هنوز مطلبی منتشر نشده است");
    expect(markup).not.toContain("مطلبی در این صفحه پیدا نشد");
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
