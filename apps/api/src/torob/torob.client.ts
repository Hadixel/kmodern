// Torob Shop API v1 client (outbound: the gateway calls Torob).
//
// One vendor client, the same shape as `sms/kavenegar.ts`, `shipping/postex.ts` and
// `payments/zarinpal.ts`: plain functions over `fetch`, a token passed in, and no framework
// decorators. The token is read once in `torob.service.ts` from the gateway's configuration.
//
// Base URL and limits from Torob's Shop API guide: https://api.torob.com/shop-api/v1/ with
// `Authorization: Bearer <token>`, 5 requests per second per shop. Every call carries a timeout so
// an unresponsive Torob renders as an error message in the panel rather than a hung request.

const BASE = "https://api.torob.com/shop-api/v1";
const TIMEOUT_MS = 10_000;

export class TorobApiError extends Error {
  constructor(
    readonly status: number,
    detail: string,
  ) {
    super(detail);
    this.name = "TorobApiError";
  }
}

export interface TorobShop {
  domain: string;
  name: string;
  shop_status: "active" | "blocked" | "crawler_check" | "crawler_active" | string;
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

export interface TorobProductBatchResult {
  results: Array<{ product_id: string; found: boolean }>;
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

async function request<T>(
  token: string,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {
    accept: "application/json",
    authorization: `Bearer ${token}`,
  };
  if (body !== undefined) headers["content-type"] = "application/json";

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text !== "") {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new TorobApiError(response.status, errorDetail(payload, response.status));
  }
  return payload as T;
}

function errorDetail(payload: unknown, status: number): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    for (const key of ["detail", "error", "message"]) {
      if (typeof record[key] === "string" && record[key] !== "") return record[key];
    }
  }
  return `Torob Shop API responded with ${status}`;
}

export function getShop(token: string): Promise<TorobShop> {
  return request<TorobShop>(token, "GET", "/shop/");
}

export function listProducts(
  token: string,
  opts: { cursor?: string; status?: string; pageSize?: number },
): Promise<TorobProductList> {
  const params = new URLSearchParams();
  if (opts.cursor) params.set("cursor", opts.cursor);
  if (opts.pageSize) params.set("page_size", String(opts.pageSize));
  const query = params.toString();
  const body = opts.status ? { status: opts.status } : {};
  return request<TorobProductList>(
    token,
    "POST",
    `/products/${query ? `?${query}` : ""}`,
    body,
  );
}

export function activateProducts(token: string, productIds: string[]): Promise<TorobProductBatchResult> {
  return request<TorobProductBatchResult>(token, "POST", "/products/activate/", {
    product_ids: productIds,
  });
}

export function deactivateProducts(token: string, productIds: string[]): Promise<TorobProductBatchResult> {
  return request<TorobProductBatchResult>(token, "POST", "/products/deactivate/", {
    product_ids: productIds,
  });
}

export function getClicks(
  token: string,
  opts: { date: string; page?: number; pageSize?: number },
): Promise<TorobClicksResponse> {
  const params = new URLSearchParams({ date: opts.date });
  if (opts.page) params.set("page", String(opts.page));
  if (opts.pageSize) params.set("page_size", String(opts.pageSize));
  return request<TorobClicksResponse>(token, "GET", `/clicks/?${params.toString()}`);
}

export function getPriceReports(
  token: string,
  opts: { activeReports?: "active" | "inactive"; page?: number; pageSize?: number },
): Promise<TorobPriceReportsResponse> {
  const params = new URLSearchParams();
  if (opts.activeReports) params.set("active_reports", opts.activeReports);
  if (opts.page) params.set("page", String(opts.page));
  if (opts.pageSize) params.set("page_size", String(opts.pageSize));
  const query = params.toString();
  return request<TorobPriceReportsResponse>(
    token,
    "GET",
    `/price-reports/${query ? `?${query}` : ""}`,
  );
}

export function answerPriceReports(
  token: string,
  input: { reportIds: number[]; status: "claimed_to_be_corrected" | "claimed_to_be_invalid"; description?: string },
): Promise<{ answered_report_ids: number[] }> {
  const body: Record<string, unknown> = {
    report_ids: input.reportIds,
    status: input.status,
  };
  if (input.description) body.description = input.description;
  return request<{ answered_report_ids: number[] }>(token, "POST", "/price-reports/answer/", body);
}
