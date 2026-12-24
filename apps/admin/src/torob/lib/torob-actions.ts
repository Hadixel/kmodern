"use server";

// The Torob screen's server actions, and nothing else.
//
// The adapter for `torob.ts` in `price-watch-actions.ts`'s shape: the session check reads the
// request's cookies, so it lives here and the request builders stay plain. The gateway takes the
// operator's identity from the cookie it receives and writes the audit line itself.

import { actionContext } from "@/lib/actions/ctx";
import type { ActionResult } from "@/lib/actions/result";
import {
  answerTorobPriceReportsRequest,
  failed,
  field,
  intField,
  selectedProductIds,
  setTorobProductsActiveRequest,
} from "@/torob/lib/torob";

/** Activate or deactivate the products whose boxes are ticked. */
export async function setTorobProductsActive(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await actionContext();
  const active = field(formData, "active") === "true";
  const productIds = selectedProductIds(formData);
  if (productIds.length === 0) return failed("دست‌کم یک محصول را انتخاب کنید.");
  return setTorobProductsActiveRequest(productIds, active);
}

/** Answer one price report as corrected or invalid. */
export async function answerTorobPriceReport(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  await actionContext();
  const reportId = intField(formData, "reportId", 0);
  if (!Number.isInteger(reportId) || reportId < 1) {
    return failed("شناسه گزارش نامعتبر است.");
  }
  const statusValue = field(formData, "status");
  const status =
    statusValue === "claimed_to_be_invalid"
      ? "claimed_to_be_invalid"
      : statusValue === "claimed_to_be_corrected"
        ? "claimed_to_be_corrected"
        : null;
  if (status === null) return failed("وضعیت پاسخ را انتخاب کنید.");
  const description = field(formData, "description");
  return answerTorobPriceReportsRequest([reportId], status, description === "" ? undefined : description);
}
