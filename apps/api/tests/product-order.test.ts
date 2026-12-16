// Product ordering as the storefront sees it: the kitchen categories the operator named lead
// every listing, and everything else keeps its newest-first order behind them. Built-in ovens lead;
// freestanding ovens stay in the tail with microwaves and the rest.

import { describe, expect, it } from "vitest";
import {
  categoryPriorityMap,
  orderProductsByCategoryPriority,
} from "../src/common/product-order.js";

const categories = [
  { id: "stove", slug: "stove-datees", parentId: null },
  { id: "stove-built-in", slug: "stove-built-in", parentId: "stove" },
  { id: "sink", slug: "sink-datees", parentId: null },
  { id: "oven", slug: "oven-datees", parentId: null },
  { id: "oven-built-in", slug: "oven-built-in", parentId: "oven" },
  { id: "oven-freestanding", slug: "oven-freestanding", parentId: "oven" },
  { id: "hood", slug: "hood-datees", parentId: null },
  { id: "hood-chimney", slug: "hood-chimney", parentId: "hood" },
  { id: "microwave", slug: "microwave-datees", parentId: null },
];

function product(name: string, categoryId: string) {
  return { name, category: { id: categoryId } };
}

describe("product ordering by category priority", () => {
  it("gives a subcategory the same bucket as its priority root", () => {
    const priorities = categoryPriorityMap(categories);
    expect(priorities.get("stove-built-in")).toBe(priorities.get("stove"));
    expect(priorities.get("hood-chimney")).toBe(priorities.get("hood"));
    expect(priorities.get("oven-built-in")).toBeDefined();
  });

  it("keeps freestanding ovens, microwaves and uncategorised products out of the priority group", () => {
    const priorities = categoryPriorityMap(categories);
    expect(priorities.has("oven-freestanding")).toBe(false);
    expect(priorities.has("oven")).toBe(false);
    expect(priorities.has("microwave")).toBe(false);
  });

  it("interleaves stove, sink, built-in oven and hood, then appends the rest in input order", () => {
    const products = [
      product("microwave-1", "microwave"),
      product("hood-1", "hood-chimney"),
      product("freestanding-oven-1", "oven-freestanding"),
      product("built-in-oven-1", "oven-built-in"),
      product("sink-1", "sink"),
      product("stove-1", "stove-built-in"),
      product("accessory-1", "unknown"),
      product("stove-2", "stove"),
      product("microwave-2", "microwave"),
      product("hood-2", "hood"),
    ];

    const ordered = orderProductsByCategoryPriority(products, categoryPriorityMap(categories));

    expect(ordered.map((item) => item.name)).toEqual([
      "stove-1",
      "sink-1",
      "built-in-oven-1",
      "hood-1",
      "stove-2",
      "hood-2",
      "microwave-1",
      "freestanding-oven-1",
      "accessory-1",
      "microwave-2",
    ]);
  });

  it("keeps a category page's own newest-first order because every product lands in one bucket", () => {
    const products = [
      product("stove-newest", "stove"),
      product("stove-middle", "stove-built-in"),
      product("stove-oldest", "stove"),
    ];

    const ordered = orderProductsByCategoryPriority(products, categoryPriorityMap(categories));

    expect(ordered.map((item) => item.name)).toEqual([
      "stove-newest",
      "stove-middle",
      "stove-oldest",
    ]);
  });
});
