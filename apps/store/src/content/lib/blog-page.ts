/*
 * The blog index's page parameter, as the Storefront reads it off the URL.
 *
 * The gateway rejects an invalid page with a 400; the Storefront never sends one. A URL is a
 * shopper's, not a form's, so a typo, a zero, a fraction or a repeated `?page=` lands on the first
 * page rather than on an error surface — the layering stays: the gateway validates what it is sent,
 * the Storefront normalises what a shopper typed.
 */
export function normalizeBlogPage(value: string | string[] | undefined): number {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) ? page : 1;
}
