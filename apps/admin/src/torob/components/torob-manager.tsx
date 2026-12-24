"use client";

// The Torob screen.
//
// Four cards, one per Torob Shop API area, and each read is independent: a section whose call
// failed shows its own message while the other three still render. Every mutation is a form posting
// a server action; success refreshes the server component so what is on screen is Torob's answer,
// not an optimistic local copy.
//
// The product selection and each report's answer form are separate forms on purpose - a button
// inside the selection form would post that form and send every ticked product instead of the row
// the operator clicked. No form is nested inside another.

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { formatJalaliDateTime, toFaDigits } from "@kmodern/contracts";
import { formatToman } from "@kmodern/contracts/format";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@kmodern/ui";
import { EmptyState, Field, Select } from "@/components/panel-ui";
import { idle, type ActionResult } from "@/lib/actions/result";
import { answerTorobPriceReport, setTorobProductsActive } from "@/torob/lib/torob-actions";
import {
  TOROB_PRODUCT_STATUS_OPTIONS,
  torobClickTypeLabel,
  torobProductStatusLabel,
  torobReportsFilterLabel,
  torobShopStatusLabel,
  type TorobReportsFilter,
} from "@/torob/lib/torob-labels";
import type {
  TorobClicksResponse,
  TorobPriceReportsResponse,
  TorobProduct,
  TorobProductList,
  TorobShop,
} from "@/torob/lib/torob";

const CLICK_PAGE_SIZE = 50;
const REPORT_PAGE_SIZE = 50;

function when(iso: string | null): string {
  return iso ? formatJalaliDateTime(new Date(iso)) : "—";
}

function pageHref(
  baseParams: Record<string, string | undefined>,
  param: string,
  page: number,
): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(baseParams)) {
    if (value) qs.set(key, value);
  }
  if (page > 1) qs.set(param, String(page));
  else qs.delete(param);
  const search = qs.toString();
  return search ? `/torob?${search}` : "/torob";
}

function Pager({
  page,
  totalPages,
  href,
}: {
  page: number;
  totalPages: number;
  href: (page: number) => string;
}) {
  if (!Number.isFinite(totalPages) || totalPages <= 1) return null;
  const safePage = Math.min(Math.max(1, page), totalPages);
  return (
    <nav aria-label="صفحه‌بندی" className="mt-4 flex items-center justify-center gap-2 text-sm">
      {safePage > 1 ? (
        <a className="rounded-card border border-fog px-3 py-1.5 text-ink hover:bg-plaster" href={href(safePage - 1)}>
          قبلی
        </a>
      ) : (
        <span className="rounded-card border border-plaster px-3 py-1.5 text-ash">قبلی</span>
      )}
      <span className="text-xs text-ash">
        صفحهٔ {toFaDigits(safePage)} از {toFaDigits(totalPages)}
      </span>
      {safePage < totalPages ? (
        <a className="rounded-card border border-fog px-3 py-1.5 text-ink hover:bg-plaster" href={href(safePage + 1)}>
          بعدی
        </a>
      ) : (
        <span className="rounded-card border border-plaster px-3 py-1.5 text-ash">بعدی</span>
      )}
    </nav>
  );
}

export function TorobManager({
  shop,
  shopError,
  products,
  productsError,
  status,
  productPrevCursor,
  productNextCursor,
  clicks,
  clicksError,
  date,
  clickPage,
  reports,
  reportsError,
  reportsFilter,
  reportsPage,
}: {
  shop: TorobShop | null;
  shopError: string | null;
  products: TorobProductList | null;
  productsError: string | null;
  status: string | undefined;
  productPrevCursor: string | null;
  productNextCursor: string | null;
  clicks: TorobClicksResponse | null;
  clicksError: string | null;
  date: string;
  clickPage: number;
  reports: TorobPriceReportsResponse | null;
  reportsError: string | null;
  reportsFilter: TorobReportsFilter;
  reportsPage: number;
}) {
  return (
    <div className="space-y-5">
      <ShopCard shop={shop} error={shopError} />
      <ProductsCard
        products={products}
        error={productsError}
        status={status}
        prevCursor={productPrevCursor}
        nextCursor={productNextCursor}
        date={date}
        reportsFilter={reportsFilter}
      />
      <ClicksCard
        clicks={clicks}
        error={clicksError}
        date={date}
        page={clickPage}
        reportsFilter={reportsFilter}
        status={status}
      />
      <PriceReportsCard
        reports={reports}
        error={reportsError}
        filter={reportsFilter}
        page={reportsPage}
        date={date}
        status={status}
      />
    </div>
  );
}

function ShopCard({ shop, error }: { shop: TorobShop | null; error: string | null }) {
  return (
    <Card>
      <CardHeader className="items-start justify-between gap-3 border-b border-plaster px-5 py-4 sm:flex-row sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">وضعیت فروشگاه در ترب</h2>
          <p className="mt-0.5 text-sm text-ash">
            خلاصهٔ وضعیتی که ترب از محصولات و حساب فروشندهٔ شما دارد.
          </p>
        </div>
        {shop && (
          <Badge className={shop.shop_status === "active" ? "bg-emerald-100 text-emerald-900" : "bg-flame-100 text-flame-800"}>
            {torobShopStatusLabel(shop.shop_status)}
          </Badge>
        )}
      </CardHeader>
      <CardContent>
        {error && (
          <p role="alert" className="notice-error">
            {error}
          </p>
        )}
        {!error && shop && (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="font-semibold text-ink">{shop.name}</span>
              <span className="text-ash" dir="ltr">{shop.domain}</span>
              {shop.product_summary.calculated_at && (
                <span className="text-xs text-ash">
                  محاسبه‌شده در {when(shop.product_summary.calculated_at)}
                </span>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
              <SummaryStat label="کل محصولات" value={shop.product_summary.total} />
              <SummaryStat label="موجود" value={shop.product_summary.available} />
              <SummaryStat label="ناموجود" value={shop.product_summary.not_available} />
              <SummaryStat label="در دسترس نبودن صفحه" value={shop.product_summary.not_accessible} />
              <SummaryStat label="غیرفعال" value={shop.product_summary.not_active} />
              <SummaryStat label="حذف‌شده" value={shop.product_summary.deleted} />
            </dl>
          </>
        )}
        {!error && !shop && <EmptyState text="اطلاعاتی از فروشگاه دریافت نشد." />}
      </CardContent>
    </Card>
  );
}

function SummaryStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-card border border-plaster bg-plaster/30 px-3 py-2">
      <dt className="text-xs text-ash">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold text-ink">{toFaDigits(value ?? 0)}</dd>
    </div>
  );
}

function ProductsCard({
  products,
  error,
  status,
  prevCursor,
  nextCursor,
  date,
  reportsFilter,
}: {
  products: TorobProductList | null;
  error: string | null;
  status: string | undefined;
  prevCursor: string | null;
  nextCursor: string | null;
  date: string;
  reportsFilter: TorobReportsFilter;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(
    setTorobProductsActive,
    idle,
  );

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  const cursorHref = (cursor: string | null) => {
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (cursor) qs.set("cursor", cursor);
    qs.set("date", date);
    if (reportsFilter !== "active") qs.set("reports", reportsFilter);
    return `/torob?${qs.toString()}`;
  };

  return (
    <Card>
      <CardHeader className="items-start justify-between gap-3 border-b border-plaster px-5 py-4 sm:flex-row sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">محصولات در ترب</h2>
          <p className="mt-0.5 text-sm text-ash">
            محصولاتی که ترب در حال حاضر می‌شناسد، با وضعیت و قیمتی که دیده است.
          </p>
        </div>
        <form method="get" action="/torob" className="flex shrink-0 items-end gap-2">
          <input type="hidden" name="date" value={date} />
          {reportsFilter !== "active" && <input type="hidden" name="reports" value={reportsFilter} />}
          <Field label="فیلتر وضعیت" className="mb-0">
            <Select name="status" defaultValue={status ?? ""}>
              <option value="">همه</option>
              {TOROB_PRODUCT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="outline" size="sm">
            اعمال
          </Button>
        </form>
      </CardHeader>
      <CardContent>
        {error && (
          <p role="alert" className="notice-error">
            {error}
          </p>
        )}
        {!error && products && (
          <>
            {products.results.length === 0 ? (
              <EmptyState text="محصولی با این فیلتر در ترب پیدا نشد." />
            ) : (
              <form action={formAction} className="space-y-3">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>انتخاب</TableHead>
                        <TableHead>شناسه</TableHead>
                        <TableHead>صفحه</TableHead>
                        <TableHead>وضعیت</TableHead>
                        <TableHead>قیمت</TableHead>
                        <TableHead>موجودی</TableHead>
                        <TableHead>آخرین بروزرسانی</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {products.results.map((product) => (
                        <ProductRow key={product.product_id} product={product} />
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {!state.ok && state.error !== "" && (
                  <p role="alert" className="notice-error">
                    {state.error}
                  </p>
                )}
                {state.ok && state.message !== "" && (
                  <p role="alert" className="notice-success">
                    {state.message}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button type="submit" name="active" value="true" size="sm" disabled={pending}>
                    {pending ? "در حال ارسال…" : "فعال‌سازی انتخاب‌شده‌ها"}
                  </Button>
                  <Button
                    type="submit"
                    name="active"
                    value="false"
                    variant="outline"
                    size="sm"
                    disabled={pending}
                  >
                    غیرفعال‌سازی انتخاب‌شده‌ها
                  </Button>
                </div>
              </form>
            )}

            <div className="mt-4 flex items-center justify-between gap-2 text-sm">
              {prevCursor ? (
                <a className="rounded-card border border-fog px-3 py-1.5 text-ink hover:bg-plaster" href={cursorHref(prevCursor)}>
                  صفحهٔ قبلی
                </a>
              ) : (
                <span />
              )}
              {nextCursor ? (
                <a className="rounded-card border border-fog px-3 py-1.5 text-ink hover:bg-plaster" href={cursorHref(nextCursor)}>
                  صفحهٔ بعدی
                </a>
              ) : (
                <span />
              )}
            </div>
          </>
        )}
        {!error && !products && <EmptyState text="فهرست محصولات ترب دریافت نشد." />}
      </CardContent>
    </Card>
  );
}

function ProductRow({ product }: { product: TorobProduct }) {
  return (
    <TableRow>
      <TableCell>
        <input
          type="checkbox"
          name="productIds"
          value={product.product_id}
          aria-label={`انتخاب محصول ${product.product_id}`}
        />
      </TableCell>
      <TableCell className="font-mono text-xs" dir="ltr">{product.product_id}</TableCell>
      <TableCell className="max-w-[18rem] truncate text-xs">
        {product.page_url ? (
          <a href={product.page_url} target="_blank" rel="noreferrer" className="text-flame-700 hover:underline" dir="ltr">
            {product.page_url}
          </a>
        ) : (
          "—"
        )}
      </TableCell>
      <TableCell>
        <span className="text-xs">{torobProductStatusLabel(product.statuses ?? [])}</span>
        {product.error_title && <p className="mt-0.5 text-xs text-red-700">{product.error_title}</p>}
      </TableCell>
      <TableCell className="whitespace-nowrap">{formatToman(product.price ?? 0)}</TableCell>
      <TableCell>
        <Badge className={product.availability ? "bg-emerald-100 text-emerald-900" : "bg-plaster text-ink"}>
          {product.availability ? "موجود" : "ناموجود"}
        </Badge>
      </TableCell>
      <TableCell className="whitespace-nowrap text-xs text-ash">{when(product.updated_at)}</TableCell>
    </TableRow>
  );
}

function ClicksCard({
  clicks,
  error,
  date,
  page,
  reportsFilter,
  status,
}: {
  clicks: TorobClicksResponse | null;
  error: string | null;
  date: string;
  page: number;
  reportsFilter: TorobReportsFilter;
  status: string | undefined;
}) {
  const totalPages = clicks ? Math.max(1, Math.ceil(clicks.count / CLICK_PAGE_SIZE)) : 0;
  const baseParams: Record<string, string | undefined> = {
    date,
    reports: reportsFilter === "active" ? undefined : reportsFilter,
    status,
  };

  return (
    <Card>
      <CardHeader className="items-start justify-between gap-3 border-b border-plaster px-5 py-4 sm:flex-row sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">کلیک‌های ترب</h2>
          <p className="mt-0.5 text-sm text-ash">
            کلیک‌هایی که ترب برای یک روز گزارش کرده است، با مبلغ هر کلیک.
          </p>
        </div>
        <form method="get" action="/torob" className="flex shrink-0 items-end gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          {reportsFilter !== "active" && <input type="hidden" name="reports" value={reportsFilter} />}
          <Field label="تاریخ" className="mb-0">
            <Input type="date" name="date" dir="ltr" defaultValue={date} />
          </Field>
          <Button type="submit" variant="outline" size="sm">
            نمایش
          </Button>
        </form>
      </CardHeader>
      <CardContent>
        {error && (
          <p role="alert" className="notice-error">
            {error}
          </p>
        )}
        {!error && clicks && (
          <>
            <p className="mb-3 text-sm text-ash">
              مجموع کلیک‌های این روز: <span className="font-semibold text-ink">{toFaDigits(clicks.count)}</span>
            </p>
            {clicks.results.length === 0 ? (
              <EmptyState text="برای این روز کلیکی ثبت نشده است." />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>زمان</TableHead>
                      <TableHead>شناسه محصول</TableHead>
                      <TableHead>نوع کلیک</TableHead>
                      <TableHead>هزینهٔ کلیک</TableHead>
                      <TableHead>قیمت محصول</TableHead>
                      <TableHead>نشست جدید</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clicks.results.map((click, index) => (
                      <TableRow key={`${click.product_id}-${click.clicked_at}-${index}`}>
                        <TableCell className="whitespace-nowrap text-xs">{when(click.clicked_at)}</TableCell>
                        <TableCell className="font-mono text-xs" dir="ltr">{click.product_id}</TableCell>
                        <TableCell className="text-xs">{torobClickTypeLabel(click.click_type)}</TableCell>
                        <TableCell className="whitespace-nowrap">{formatToman(click.click_price ?? 0)}</TableCell>
                        <TableCell className="whitespace-nowrap">{formatToman(click.product_price ?? 0)}</TableCell>
                        <TableCell className="text-xs">{click.new_session ? "بله" : "خیر"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            <Pager page={page} totalPages={totalPages} href={(target) => pageHref(baseParams, "clickPage", target)} />
          </>
        )}
        {!error && !clicks && <EmptyState text="گزارش کلیک‌ها دریافت نشد." />}
      </CardContent>
    </Card>
  );
}

function PriceReportsCard({
  reports,
  error,
  filter,
  page,
  date,
  status,
}: {
  reports: TorobPriceReportsResponse | null;
  error: string | null;
  filter: TorobReportsFilter;
  page: number;
  date: string;
  status: string | undefined;
}) {
  const totalPages = reports ? Math.max(1, Math.ceil(reports.count / REPORT_PAGE_SIZE)) : 0;
  const baseParams: Record<string, string | undefined> = {
    date,
    status,
    reports: filter,
  };
  const filterHref = (target: TorobReportsFilter) => {
    const qs = new URLSearchParams({ date, reports: target });
    if (status) qs.set("status", status);
    return `/torob?${qs.toString()}`;
  };

  return (
    <Card>
      <CardHeader className="items-start justify-between gap-3 border-b border-plaster px-5 py-4 sm:flex-row sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">گزارش‌های قیمت</h2>
          <p className="mt-0.5 text-sm text-ash">
            گزارش‌هایی که کاربران دربارهٔ قیمت محصولات ثبت کرده‌اند. پاسخ شما به ترب ارسال می‌شود.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded-card border border-plaster p-1 text-xs">
          {(["active", "inactive"] as const).map((option) => (
            <a
              key={option}
              href={filterHref(option)}
              className={`rounded-card px-2.5 py-1 font-semibold ${
                filter === option ? "bg-flame-700 text-white" : "text-ink hover:bg-plaster"
              }`}
            >
              {torobReportsFilterLabel(option)}
            </a>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <p role="alert" className="notice-error">
            {error}
          </p>
        )}
        {!error && reports && (
          <>
            <p className="mb-3 text-sm text-ash">
              گزارش‌های {torobReportsFilterLabel(filter)}:{" "}
              <span className="font-semibold text-ink">{toFaDigits(reports.count)}</span>
              {reports.unanswered_count > 0 && (
                <> · بی‌پاسخ: <span className="font-semibold text-ink">{toFaDigits(reports.unanswered_count)}</span></>
              )}
            </p>
            {reports.results.length === 0 ? (
              <EmptyState text="گزارشی در این بخش نیست." />
            ) : (
              <ul className="space-y-3">
                {reports.results.map((report) => (
                  <li key={report.report_id} className="rounded-card border border-plaster p-4">
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">{report.product_name}</p>
                        <p className="mt-0.5 font-mono text-xs text-ash" dir="ltr">
                          {report.product_id}
                        </p>
                      </div>
                      <Badge className={report.is_open ? "bg-flame-100 text-flame-800" : "bg-plaster text-ink"}>
                        {report.is_open ? "باز" : "بسته"}
                      </Badge>
                    </div>
                    <dl className="mb-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      <div>
                        <dt className="text-ash">قیمت گزارش‌شده</dt>
                        <dd>{formatToman(report.price_at_report_time ?? 0)}</dd>
                      </div>
                      <div>
                        <dt className="text-ash">قیمت فعلی</dt>
                        <dd>{formatToman(report.current_price ?? 0)}</dd>
                      </div>
                      <div>
                        <dt className="text-ash">تعداد گزارش</dt>
                        <dd>{toFaDigits(report.report_count ?? 0)}</dd>
                      </div>
                      <div>
                        <dt className="text-ash">تاریخ گزارش</dt>
                        <dd>{when(report.reported_at)}</dd>
                      </div>
                    </dl>
                    {report.user_descriptions?.length > 0 && (
                      <p className="mb-3 rounded-card bg-plaster/40 px-3 py-2 text-xs text-ink">
                        {report.user_descriptions.join(" · ")}
                      </p>
                    )}
                    <AnswerReportForm reportId={report.report_id} />
                  </li>
                ))}
              </ul>
            )}
            <Pager page={page} totalPages={totalPages} href={(target) => pageHref(baseParams, "reportsPage", target)} />
          </>
        )}
        {!error && !reports && <EmptyState text="گزارش‌های قیمت دریافت نشد." />}
      </CardContent>
    </Card>
  );
}

function AnswerReportForm({ reportId }: { reportId: number }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(
    answerTorobPriceReport,
    idle,
  );

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="reportId" value={reportId} />
      <Field label="توضیح پاسخ (اختیاری)" className="mb-0">
        <Input name="description" maxLength={200} placeholder="مثلاً قیمت به‌روز شد" />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" name="status" value="claimed_to_be_corrected" size="sm" disabled={pending}>
          اصلاح شد
        </Button>
        <Button
          type="submit"
          name="status"
          value="claimed_to_be_invalid"
          variant="outline"
          size="sm"
          disabled={pending}
        >
          نامعتبر است
        </Button>
        {!state.ok && state.error !== "" && (
          <span role="alert" className="text-xs text-red-700">
            {state.error}
          </span>
        )}
        {state.ok && state.message !== "" && (
          <span role="alert" className="text-xs text-emerald-700">
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
