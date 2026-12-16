// Storefront product ordering: stoves, sinks, built-in ovens and hoods lead every unfiltered read,
// with microwaves, freestanding ovens and the rest of the catalogue after them.
//
// The operator asked for the kitchen appliances a shopper furnishes first — stove, sink, built-in
// oven, hood — to sit at the top of the home product grid and the product listing, and for the
// microwave and miscellaneous categories to come after all of those. A flat "newest first" order
// buried the requested categories behind recent imports instead. Freestanding ovens are not part
// of the priority group: only the built-in oven category (and anything filed beneath it) leads.
//
// Within the priority group the four buckets are interleaved (stove, sink, built-in oven, hood,
// stove, sink, …) rather than stacked, so a short first page or an 8-card home grid shows a mix of
// all four instead of sixty stoves. A category's own page keeps its own newest-first order because
// it has only one bucket.

/** Root category slugs (or prefixes) that lead the catalogue reads. */
const PRIORITY_ROOT_PREFIXES = ["stove", "sink", "oven", "hood"] as const;

/** The only oven category that joins the priority group. */
const BUILT_IN_OVEN_PREFIX = "oven-built-in";

/** Priority bucket indices, in the order they are cycled on the page. */
const BUCKET = {
  stove: 0,
  sink: 1,
  builtInOven: 2,
  hood: 3,
} as const;

export interface CategoryHierarchyNode {
  id: string;
  slug: string;
  parentId: string | null;
}

function matchesPrefix(slug: string, prefix: string): boolean {
  return slug === prefix || slug.startsWith(`${prefix}-`);
}

/**
 * Every slug from the category up to its root. The tree is two levels today, but walking parents
 * keeps the rule correct if a third level ever lands; the seen-set stops a cyclic row from looping.
 */
function ancestrySlugs(
  category: CategoryHierarchyNode,
  byId: ReadonlyMap<string, CategoryHierarchyNode>,
): string[] {
  const slugs = [category.slug];
  const seen = new Set([category.id]);
  let current = category;
  while (current.parentId && !seen.has(current.parentId)) {
    const parent = byId.get(current.parentId);
    if (!parent) break;
    seen.add(parent.id);
    slugs.push(parent.slug);
    current = parent;
  }
  return slugs;
}

function priorityIndexFor(chain: readonly string[]): number | null {
  if (chain.some((slug) => matchesPrefix(slug, "stove"))) return BUCKET.stove;
  if (chain.some((slug) => matchesPrefix(slug, "sink"))) return BUCKET.sink;
  if (chain.some((slug) => matchesPrefix(slug, BUILT_IN_OVEN_PREFIX))) return BUCKET.builtInOven;
  if (chain.some((slug) => matchesPrefix(slug, "hood"))) return BUCKET.hood;
  return null;
}

/**
 * Resolve each priority category id to its bucket index. Categories outside the priority group —
 * including freestanding ovens — are absent and fall through to the tail of the listing.
 */
export function categoryPriorityMap(
  categories: readonly CategoryHierarchyNode[],
): Map<string, number> {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const result = new Map<string, number>();
  for (const category of categories) {
    const index = priorityIndexFor(ancestrySlugs(category, byId));
    if (index !== null) result.set(category.id, index);
  }
  return result;
}

/** Number of priority buckets, exported so callers and tests can reason about the cycle length. */
export const PRIORITY_BUCKET_COUNT = PRIORITY_ROOT_PREFIXES.length;

/**
 * Reorder products so the stove/sink/built-in oven/hood buckets come first (interleaved in that
 * order), followed by every other published product in the order the query returned them.
 */
export function orderProductsByCategoryPriority<T extends { category: { id: string } }>(
  products: readonly T[],
  priorityByCategoryId: ReadonlyMap<string, number>,
): T[] {
  const buckets: T[][] = Array.from({ length: PRIORITY_BUCKET_COUNT }, () => []);
  const rest: T[] = [];

  for (const product of products) {
    const index = priorityByCategoryId.get(product.category.id);
    if (index === undefined || index < 0 || index >= buckets.length) rest.push(product);
    else buckets[index]!.push(product);
  }

  const ordered: T[] = [];
  const cursors = PRIORITY_BUCKET_COUNT > 0 ? Array<number>(PRIORITY_BUCKET_COUNT).fill(0) : [];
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
