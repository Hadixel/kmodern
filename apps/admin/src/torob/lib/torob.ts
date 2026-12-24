// Torob's seller panel, as a thin module over the gateway.
//
// The shapes below are the gateway's answers, restated rather than imported for the reason
// `price-watch.ts` gives: the panel is another process and has no TypeScript path into the gateway.
// Every request goes through `fromGateway` so the server's own Persian sentence reaches the operator
// unchanged.
//
// This file is server-only in practice (it imports the panel gateway client). Client components
// import only types from here and read labels from `torob-labels.ts`.

import { fromGateway } from "@/lib/gateway";
import { field, intField } from "@/lib/actions/form-helpers";
import { failed, type ActionResult } from "@/lib/actions/result";
import {
  TOROB_PRODUCT_STATUS_OPTIONS,
  type TorobReportsFilter,
} from "./torob-labels";

export interface TorobShop {
  domain: string;
  name: string;
  shop_status: string;
  product_summary: {
    calculated_at: string | null;
    total: number;
    available: number;
    not_available: number;
    not_accessible: number;
    not_active: number;
    deleted: number;
    not_accessible_errors?: Array<{ error_title: string; count: number }>;
  };
}

export interface TorobProduct {
  product_id: string;
  page_url: string;
  statuses: string[];
  price: number;
  availability: boolean;
  error_title: string;
  updated_at: string;
}

export interface TorobProductList {
  previous: string | null;
  next: string | null;
  results: TorobProduct[];
}

export interface TorobClick {
  product_id: string;
  product_url: string | null;
  clicked_at: string;
  new_session: boolean;
  ip: string;
  click_type: string;
  click_price: number;
  product_price: number;
  buybox_click_price: number;
}

export interface TorobClicksResponse {
  count: number;
  results: TorobClick[];
}

export interface TorobPriceReport {
  report_id: number;
  product_id: string;
  product_name: string;
  product_url: string | null;
  report_type: string;
  status: string;
  is_open: boolean;
  report_count: number;
  first_reported_at: string;
  reported_at: string;
  price_at_report_time: number;
  current_price: number;
  user_descriptions: string[];
}

export interface TorobPriceReportsResponse {
  count: number;
  unanswered_count: number;
  results: TorobPriceReport[];
}

/** Narrow a raw search param to one of Torob's product status filters. */
export function torobStatusParam(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return TOROB_PRODUCT_STATUS_OPTIONS.some((option) => option.value === value) ? value : undefined;
}

/** A valid `YYYY-MM-DD` from the URL, or today's Tehran date. */
export function torobDateParam(value: string | undefined): string {
  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(new Date());
}

export function torobReportsParam(value: string | undefined): TorobReportsFilter {
  return value === "inactive" ? "inactive" : "active";
}

/** Torob's pagination fields are full URLs; the cursor is the query parameter inside one. */
export function cursorFromUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).searchParams.get("cursor");
  } catch {
    return null;
  }
}

/** The product ids a form submitted as checked boxes, in order and without duplicates. */
export function selectedProductIds(formData: FormData): string[] {
  return [...new Set(
    formData
      .getAll("productIds")
      .map((value) => String(value).trim())
      .filter(Boolean),
  )];
}

export async function setTorobProductsActiveRequest(
  productIds: string[],
  active: boolean,
): Promise<ActionResult> {
  const path = active ? "/torob/products/activate" : "/torob/products/deactivate";
  return fromGateway(
    (client) => client.post(path, { productIds }),
    active ? "محصولات انتخاب‌شده در ترب فعال شدند" : "محصولات انتخاب‌شده در ترب غیرفعال شدند",
  );
}

export async function answerTorobPriceReportsRequest(
  reportIds: number[],
  status: "claimed_to_be_corrected" | "claimed_to_be_invalid",
  description?: string,
): Promise<ActionResult> {
  return fromGateway(
    (client) =>
      client.post("/torob/price-reports/answer", {
        reportIds,
        status,
        ...(description ? { description } : {}),
      }),
    status === "claimed_to_be_corrected"
      ? "پاسخ «اصلاح شد» برای گزارش ثبت شد"
      : "پاسخ «نامعتبر است» برای گزارش ثبت شد",
  );
}

export { field, intField, failed };
