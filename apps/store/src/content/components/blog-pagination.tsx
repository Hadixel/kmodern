import Link from "next/link";
import { toFaDigits } from "@kmodern/contracts";

/*
 * The previous/next controls for one page of the published blog.
 *
 * It draws nothing on a lone first page: there is nowhere older to go, and a control that does
 * nothing is worse than no control. `hasNextPage` is the gateway's lookahead, not a count this
 * surface guessed at.
 */
export function BlogPagination({
  page,
  hasNextPage,
}: {
  page: number;
  hasNextPage: boolean;
}) {
  if (page === 1 && !hasNextPage) return null;

  return (
    <nav aria-label="صفحه‌بندی مطالب" className="mt-10 flex items-center justify-between gap-4">
      {page > 1 ? (
        <Link
          href={`/blog?page=${page - 1}`}
          className="rounded-card px-4 py-3 text-sm font-bold text-ink transition-colors hover:bg-plaster"
        >
          مطالب جدیدتر
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-ash">صفحه {toFaDigits(String(page))}</span>
      {hasNextPage ? (
        <Link
          href={`/blog?page=${page + 1}`}
          className="rounded-card px-4 py-3 text-sm font-bold text-ink transition-colors hover:bg-plaster"
        >
          مطالب قدیمی‌تر
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
