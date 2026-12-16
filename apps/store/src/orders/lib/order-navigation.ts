import type { useRouter } from "next/navigation";

/*
 * Where the Order page's back control goes: the browser's own history when there is somewhere to
 * return to, and the order list otherwise — a shopper who arrived from a bookmark would otherwise
 * be sent out of the shop by `back()`.
 *
 * The parameters are the real objects the caller holds (`window.history` and the Next router),
 * narrowed to the members this rule reads, so a plain object is enough in a test and no imitation
 * browser type has to be maintained here.
 */
export function navigateOrderBack(
  history: Pick<History, "length">,
  router: Pick<ReturnType<typeof useRouter>, "back" | "push">,
): void {
  if (history.length > 1) {
    router.back();
  } else {
    router.push("/orders");
  }
}
