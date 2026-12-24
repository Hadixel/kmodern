import { redirect } from "next/navigation";
import { readThrough } from "@/lib/reads";
import { pageParam } from "@/lib/pagination";
import { getAdminUser } from "@/auth/lib/auth";
import { TorobManager } from "@/torob/components/torob-manager";
import {
  cursorFromUrl,
  torobDateParam,
  torobReportsParam,
  torobStatusParam,
  type TorobClicksResponse,
  type TorobPriceReportsResponse,
  type TorobProductList,
  type TorobShop,
} from "@/torob/lib/torob";
import type { TorobReportsFilter } from "@/torob/lib/torob-labels";

// The Torob seller screen.
//
// Four independent reads: the shop summary, the product list, a day's clicks and the price reports.
// Each is settled on its own so one failing call (a missing token, a rate limit, a bad date) shows
// its own error above the rest of the screen instead of taking all four cards to Next's error page.
//
// The OWNER gate matches price-watch and the scraper: activating or deactivating products changes
// what shoppers can buy through Torob, and answering price reports speaks for the shop.
export const dynamic = "force-dynamic";

type Settled<T> = { data: T; error: null } | { data: null; error: string };

async function readSection<T>(path: string): Promise<Settled<T>> {
  try {
    return { data: await readThrough<T>(path), error: null };
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "خطای ناشناخته؛ دوباره تلاش کنید",
    };
  }
}

export default async function TorobPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    cursor?: string;
    date?: string;
    clickPage?: string;
    reports?: string;
    reportsPage?: string;
  }>;
}) {
  const ctx = await getAdminUser();
  if (!ctx) redirect("/login");

  if (ctx.admin.role !== "OWNER") {
    return (
      <div className="rounded-card border border-plaster bg-white p-6 text-sm leading-7 text-ink">
        <h1 className="text-lg font-bold">دسترسی محدود</h1>
        <p className="mt-2 text-ash">صفحهٔ ترب فقط برای نقش مالک فروشگاه فعال است.</p>
      </div>
    );
  }

  const params = await searchParams;
  const status = torobStatusParam(params.status);
  const cursor =
    typeof params.cursor === "string" && params.cursor !== "" && params.cursor.length <= 4096
      ? params.cursor
      : undefined;
  const date = torobDateParam(params.date);
  const clickPage = pageParam(params.clickPage);
  const reportsFilter: TorobReportsFilter = torobReportsParam(params.reports);
  const reportsPage = pageParam(params.reportsPage);

  const productQuery = new URLSearchParams({ size: "50" });
  if (status) productQuery.set("status", status);
  if (cursor) productQuery.set("cursor", cursor);

  const clickQuery = new URLSearchParams({
    date,
    page: String(clickPage),
    size: "50",
  });

  const reportQuery = new URLSearchParams({
    activeReports: reportsFilter,
    page: String(reportsPage),
    size: "50",
  });

  const [shop, products, clicks, reports] = await Promise.all([
    readSection<TorobShop>("/torob/shop"),
    readSection<TorobProductList>(`/torob/products?${productQuery.toString()}`),
    readSection<TorobClicksResponse>(`/torob/clicks?${clickQuery.toString()}`),
    readSection<TorobPriceReportsResponse>(`/torob/price-reports?${reportQuery.toString()}`),
  ]);

  return (
    <TorobManager
      shop={shop.data}
      shopError={shop.error}
      products={products.data}
      productsError={products.error}
      status={status}
      productPrevCursor={cursorFromUrl(products.data?.previous ?? null)}
      productNextCursor={cursorFromUrl(products.data?.next ?? null)}
      clicks={clicks.data}
      clicksError={clicks.error}
      date={date}
      clickPage={clickPage}
      reports={reports.data}
      reportsError={reports.error}
      reportsFilter={reportsFilter}
      reportsPage={reportsPage}
    />
  );
}
