// What the panel asks the gateway for on the Torob screen.
//
// Torob's Shop API speaks snake_case and wraps everything in its own envelopes; the gateway's routes
// speak the panel's camelCase so the panel never has to know which vendor field is which. The
// vocabulary of product statuses is Torob's own and is listed here once, so the filter dropdown and
// the gateway's validator cannot disagree about what is a legal status.

import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export const TOROB_PRODUCT_STATUSES = [
  "page_deleted_permanent_content",
  "page_deleted_temporary_content",
  "page_deleted_temporary_technical",
  "page_not_active",
  "page_not_accessible",
  "in_progress_add",
  "page_not_available",
  "base_not_confirmed",
  "price_not_valid",
  "base_not_merged",
  "base_image_rejected",
] as const;

export type TorobProductStatus = (typeof TOROB_PRODUCT_STATUSES)[number];

/** `no_problem` is Torob's own filter value for products with no status at all. */
export const TOROB_PRODUCT_STATUS_FILTERS = [...TOROB_PRODUCT_STATUSES, "no_problem"] as const;
export type TorobProductStatusFilter = (typeof TOROB_PRODUCT_STATUS_FILTERS)[number];

export const TOROB_REPORT_ANSWER_STATUSES = [
  "claimed_to_be_corrected",
  "claimed_to_be_invalid",
] as const;
export type TorobReportAnswerStatus = (typeof TOROB_REPORT_ANSWER_STATUSES)[number];

export class TorobProductsQueryDto {
  @IsOptional()
  @IsString({ message: "نشانگر صفحه نامعتبر است." })
  @MaxLength(4096, { message: "نشانگر صفحه بیش از حد طولانی است." })
  cursor?: string;

  @IsOptional()
  @IsIn(TOROB_PRODUCT_STATUS_FILTERS, { message: "وضعیت انتخاب‌شده برای فیلتر محصولات معتبر نیست." })
  status?: TorobProductStatusFilter;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "تعداد محصولات در هر صفحه باید عدد صحیح باشد." })
  @Min(1, { message: "تعداد محصولات در هر صفحه دست‌کم ۱ است." })
  @Max(500, { message: "تعداد محصولات در هر صفحه نباید بیشتر از ۵۰۰ باشد." })
  size: number = 50;
}

export class TorobClicksQueryDto {
  @IsString({ message: "تاریخ الزامی است." })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "تاریخ باید به شکل YYYY-MM-DD باشد." })
  date!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "شماره صفحه باید عدد صحیح باشد." })
  @Min(1, { message: "شماره صفحه باید دست‌کم ۱ باشد." })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "تعداد کلیک‌ها در هر صفحه باید عدد صحیح باشد." })
  @Min(1, { message: "تعداد کلیک‌ها در هر صفحه دست‌کم ۱ است." })
  @Max(500, { message: "تعداد کلیک‌ها در هر صفحه نباید بیشتر از ۵۰۰ باشد." })
  size: number = 100;
}

export class TorobPriceReportsQueryDto {
  @IsOptional()
  @IsIn(["active", "inactive"] as const, { message: "وضعیت گزارش‌های قیمت معتبر نیست." })
  activeReports?: "active" | "inactive";

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "شماره صفحه باید عدد صحیح باشد." })
  @Min(1, { message: "شماره صفحه باید دست‌کم ۱ باشد." })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: "تعداد گزارش‌ها در هر صفحه باید عدد صحیح باشد." })
  @Min(1, { message: "تعداد گزارش‌ها در هر صفحه دست‌کم ۱ است." })
  @Max(500, { message: "تعداد گزارش‌ها در هر صفحه نباید بیشتر از ۵۰۰ باشد." })
  size: number = 50;
}

export class TorobProductIdsDto {
  @IsArray({ message: "فهرست شناسه محصولات باید آرایه باشد." })
  @ArrayMinSize(1, { message: "دست‌کم یک شناسه محصول لازم است." })
  @ArrayMaxSize(5000, { message: "در هر درخواست حداکثر ۵۰۰۰ شناسه محصول مجاز است." })
  @IsString({ each: true, message: "شناسه محصول باید رشته باشد." })
  @MaxLength(200, { each: true, message: "شناسه محصول بیش از حد طولانی است." })
  productIds!: string[];
}

export class AnswerTorobReportsDto {
  @IsArray({ message: "فهرست شناسه گزارش‌ها باید آرایه باشد." })
  @ArrayMinSize(1, { message: "دست‌کم یک شناسه گزارش لازم است." })
  @ArrayMaxSize(1000, { message: "در هر درخواست حداکثر ۱۰۰۰ گزارش مجاز است." })
  @IsInt({ each: true, message: "شناسه گزارش باید عدد صحیح باشد." })
  @Min(1, { each: true, message: "شناسه گزارش نامعتبر است." })
  reportIds!: number[];

  @IsIn(TOROB_REPORT_ANSWER_STATUSES, { message: "پاسخ انتخاب‌شده برای گزارش معتبر نیست." })
  status!: TorobReportAnswerStatus;

  @IsOptional()
  @IsString({ message: "توضیح پاسخ باید متن باشد." })
  @MaxLength(200, { message: "توضیح پاسخ نباید بیشتر از ۲۰۰ نویسه باشد." })
  description?: string;
}
