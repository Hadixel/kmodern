// Storefront product ordering: stoves, sinks, ovens and hoods lead every unfiltered read, with
// microwaves and the rest of the catalogue after them.
//
// The operator asked for the kitchen appliances a shopper furnishes first — stove, sink, oven,
// hood — to sit at the top of the home product grid and the product listing, and for the
// microwave and miscellaneous categories to come after all of those. A flat "newest first" order
// buried the requested categories behind recent imports instead.
//
// Within the priority group the four roots are interleaved (stove, sink, oven, hood, stove, sink,
// …) rather than stacked, so a short first page or an 8-card home grid shows a mix of all four
// instead of sixty stoves. A category's own page keeps its own newest-first order because it has
// only one root bucket.

/** Root category slugs (or prefixes) that lead the catalogue reads. */
const PRIORITY_ROOT_PREFIXES = ["stove", "sink", "oven", "hood"] as const;

export interface CategoryHierarchyNode {
  id: string;
  slug: string;
  parentId: string | null;
}

/**
 * Resolve each category id to its root category slug. The tree is two levels today, but walking
 * parents keeps the rule correct if a third level ever lands.
 */
export function categoryRootSlugMap(
  categories: readonly CategoryHierarchyNode[],
): Map<string, string> {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const rootSlug = (category: CategoryHierarchyNode): string => {
    let current = category;
    const seen = new Set<string>();
    while (current.parentId && !seen.has(current.id)) {
      seen.add(current.id);
      const parent = byId.get(current.parentId);
      if (!parent) break;
      current = parent;
    }
    return current.slug;
  };
  return new Map(categories.map((category) => [category.id, rootSlug(category)]));
}

function priorityIndex(rootSlug: string): number | null {
  for (let index = 0; index < PRIORITY_ROOT_PREFIXES.length; index += 1) {
    const prefix = PRIORITY_ROOT_PREFIXES[index]!;
    if (rootSlug === prefix || rootSlug.startsWith(`${prefix}-`)) return index;
  }
  return null;
}

/**
 * Reorder products so the stove/sink/oven/hood roots come first (interleaved in that order),
 * followed by every other published product in the order the query returned them.
 */
export function orderProductsByCategoryPriority<T extends { category: { id: string } }>(
  products: readonly T[],
  rootSlugs: ReadonlyMap<string, string>,
): T[] {
  const buckets: T[][] = PRIORITY_ROOT_PREFIXES.map(() => []);
  const rest: T[] = [];

  for (const product of products) {
    const rootSlug = rootSlugs.get(product.category.id);
    const index = rootSlug === undefined ? null : priorityIndex(rootSlug);
    if (index === null) rest.push(product);
    else buckets[index]!.push(product);
  }

  const ordered: T[] = [];
  const cursors = PRIORITY_ROOT_PREFIXES.map(() => 0);
  let remaining = buckets.reduce((total, bucket) => total + bucket.length, 0);
  while (remaining > 0) {
    for (let index = 0; index < buckets.length; index += 1) {
      const bucket = buckets[index]!;
      const cursor = cursors[index]!;
      const next = bucket[cursor];
      if (!next) continue;
      cursors[index] = cursor + 1;
      ordered.push(next);
      remaining -= 1;
    }
  }
  return [...ordered, ...rest];
}
