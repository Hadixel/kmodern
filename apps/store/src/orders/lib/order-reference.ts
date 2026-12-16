import { toFaDigits } from "@kmodern/contracts";

export function formatOrderReference(orderNumber: string): string {
  const match = /^(\d{4})-(\d+)$/.exec(orderNumber);
  if (!match) return toFaDigits(orderNumber);

  const sequence = match[2].replace(/^0+(?=\d)/, "").padStart(4, "0");
  return `${toFaDigits(match[1])}-${toFaDigits(sequence)}`;
}
