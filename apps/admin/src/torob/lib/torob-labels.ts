// Torob's vocabulary, in the operator's words.
//
// Pure and client-safe: the manager renders these labels, while `torob.ts` holds the gateway
// requests. Keeping the vocabulary in its own module is what lets a client component import a label
// without pulling the server-side transport into the browser bundle.

export const TOROB_PRODUCT_STATUS_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "no_problem", label: "بدون مشکل" },
  { value: "page_deleted_permanent_content", label: "صفحه حذف شده (دائم)" },
  { value: "page_deleted_temporary_content", label: "صفحه موقتاً حذف شده" },
  { value: "page_deleted_temporary_technical", label: "خطای موقت فنی" },
  { value: "page_not_active", label: "غیرفعال" },
  { value: "page_not_accessible", label: "صفحه در دسترس نیست" },
  { value: "in_progress_add", label: "در حال افزودن" },
  { value: "page_not_available", label: "ناموجود" },
  { value: "base_not_confirmed", label: "پایه تأیید نشده" },
  { value: "price_not_valid", label: "قیمت نامعتبر" },
  { value: "base_not_merged", label: "ادغام نشده" },
  { value: "base_image_rejected", label: "تصویر رد شده" },
];

const STATUS_LABELS = new Map(TOROB_PRODUCT_STATUS_OPTIONS.map((option) => [option.value, option.label]));

export function torobProductStatusLabel(statuses: readonly string[]): string {
  if (statuses.length === 0) return STATUS_LABELS.get("no_problem") ?? "بدون مشکل";
  return statuses.map((status) => STATUS_LABELS.get(status) ?? status).join("، ");
}

export function torobShopStatusLabel(status: string): string {
  switch (status) {
    case "active":
      return "فعال";
    case "blocked":
      return "مسدود";
    case "crawler_check":
      return "در حال بررسی خزنده";
    case "crawler_active":
      return "خزنده فعال";
    default:
      return status;
  }
}

export function torobClickTypeLabel(type: string): string {
  switch (type) {
    case "organic":
      return "سازمانی";
    case "guaranteed":
      return "تضمینی";
    case "buybox":
      return "خرید سریع";
    default:
      return type;
  }
}

export type TorobReportsFilter = "active" | "inactive";

export function torobReportsFilterLabel(filter: TorobReportsFilter): string {
  return filter === "inactive" ? "بسته‌شده" : "باز";
}
