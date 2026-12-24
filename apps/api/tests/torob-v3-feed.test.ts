import { beforeEach, describe, expect, it } from "vitest";
import { ValidationPipe, type ArgumentMetadata } from "@nestjs/common";
import { VALIDATION_PIPE_OPTIONS } from "../src/common/validation.js";
import { db } from "../src/prisma/index.js";
import { StorefrontController } from "../src/storefront/storefront.controller.js";
import { StorefrontService } from "../src/storefront/storefront.service.js";
import {
  TorobV3ProductsDto,
  TorobV3QueryDto,
} from "../src/storefront/dto/storefront.dto.js";
import {
  makeCategory,
  makeDiscount,
  makeProduct,
  makeVariantOn,
  resetDatabase,
} from "./harness.js";

const controller = () => new StorefrontController(new StorefrontService(db()));
const v3 = (body: TorobV3ProductsDto, query: TorobV3QueryDto) =>
  controller().torobV3Products(query, body);

function v3Body(over: Partial<TorobV3ProductsDto> = {}): TorobV3ProductsDto {
  return Object.assign(new TorobV3ProductsDto(), over);
}

function v3Query(baseUrl?: string): TorobV3QueryDto {
  const query = new TorobV3QueryDto();
  if (baseUrl !== undefined) query.baseUrl = baseUrl;
  return query;
}

describe("POST /storefront/torob/v3/products", () => {
  beforeEach(resetDatabase);

  it("returns an empty first page when no published products exist", async () => {
    await makeProduct({ slug: "draft-only", status: "DRAFT" });

    const res = await v3(
      v3Body({ page: 1, sort: "date_added_desc" }),
      v3Query("https://shop.test"),
    );

    expect(res).toEqual({
      api_version: "torob_api_v3",
      current_page: 1,
      total: 0,
      max_pages: 1,
      next_cursor: null,
      products: [],
    });
  });

  it("maps catalogue fields, discount, availability, images and spec into the v3 product shape", async () => {
    const category = await makeCategory("ovens", "فر توکار");
    const product = await makeProduct({
      slug: "new-oven",
      name: "فر توکار جدید",
      brand: "داتیس",
      categoryId: category.id,
      price: 10_000_000,
      stock: 5,
    });
    const variant = await db().variant.findFirstOrThrow({ where: { productId: product.id } });
    await db().variant.update({
      where: { id: variant.id },
      data: {
        colorName: "مشکی",
        colorCode: "#1C1917",
        images: ["/products/oven-black.jpg"],
      },
    });
    await db().product.update({
      where: { id: product.id },
      data: {
        model: "203",
        description: "فر توکار برقی با ۱۰ برنامه پخت",
        createdAt: new Date("2026-01-02T00:00:00.000Z"),
        updatedAt: new Date("2026-01-03T00:00:00.000Z"),
      },
    });
    const specField = await db().categorySpecField.create({
      data: { categoryId: category.id, name: "ظرفیت", type: "string" },
    });
    await db().productSpecValue.create({
      data: { productId: product.id, specFieldId: specField.id, value: "50 لیتر" },
    });
    await makeDiscount({ productIds: [product.id], type: "PERCENT", value: 10 });

    const res = await v3(
      v3Body({ page: 1, sort: "date_added_desc" }),
      v3Query("https://shop.test/"),
    );

    expect(res).toEqual({
      api_version: "torob_api_v3",
      current_page: 1,
      total: 1,
      max_pages: 1,
      next_cursor: null,
      products: [
        {
          page_unique: variant.id,
          page_url: "https://shop.test/product/new-oven",
          product_group_id: product.id,
          title: "فر توکار جدید",
          subtitle: "داتیس 203",
          current_price: 9_000_000,
          old_price: 10_000_000,
          availability: true,
          category_name: "فر توکار",
          image_links: ["https://shop.test/products/oven-black.jpg"],
          spec: {
            برند: "داتیس",
            مدل: "203",
            ظرفیت: "50 لیتر",
            رنگ: "مشکی",
          },
          short_desc: "فر توکار برقی با ۱۰ برنامه پخت",
          date_added: "2026-01-02T00:00:00.000Z",
          date_updated: "2026-01-03T00:00:00.000Z",
        },
      ],
    });
  });

  it("sets current_price to zero and old_price to null for an unavailable variant", async () => {
    const category = await makeCategory("sinks", "سینک");
    const product = await makeProduct({
      slug: "sink-a",
      name: "سینک استیل",
      categoryId: category.id,
      price: 5_000_000,
      stock: 0,
    });

    const res = await v3(
      v3Body({ page: 1, sort: "date_added_desc" }),
      v3Query("https://shop.test"),
    );

    expect(res.products).toHaveLength(1);
    expect(res.products[0]).toMatchObject({
      product_group_id: product.id,
      current_price: 0,
      old_price: null,
      availability: false,
    });
  });

  it("serves page_urls and page_uniques lookup modes without sort or page", async () => {
    const category = await makeCategory("hobs", "اجاق گاز");
    const first = await makeProduct({
      slug: "hob-1",
      name: "اجاق ۱",
      categoryId: category.id,
    });
    const second = await makeProduct({
      slug: "hob-2",
      name: "اجاق ۲",
      categoryId: category.id,
    });
    const firstVariant = await db().variant.findFirstOrThrow({ where: { productId: first.id } });
    const secondVariant = await db().variant.findFirstOrThrow({ where: { productId: second.id } });

    const byUrl = await v3(
      v3Body({ page_urls: ["https://shop.test/product/hob-2/", "https://shop.test/product/missing"] }),
      v3Query("https://shop.test"),
    );
    expect(byUrl.products.map((item) => item.page_unique)).toEqual([secondVariant.id]);
    expect(byUrl.total).toBe(1);

    const byUnique = await v3(
      v3Body({ page_uniques: [firstVariant.id, "missing-id"] }),
      v3Query("https://shop.test"),
    );
    expect(byUnique.products.map((item) => item.product_group_id)).toEqual([first.id]);
    expect(byUnique.total).toBe(1);
  });

  it("orders by date_updated_desc and product_id_desc", async () => {
    const category = await makeCategory("hoods", "هود");
    const a = await makeProduct({ slug: "hood-a", name: "هود الف", categoryId: category.id });
    const b = await makeProduct({ slug: "hood-b", name: "هود ب", categoryId: category.id });
    await db().product.update({
      where: { id: a.id },
      data: {
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-03-01T00:00:00.000Z"),
      },
    });
    await db().product.update({
      where: { id: b.id },
      data: {
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
        updatedAt: new Date("2026-02-15T00:00:00.000Z"),
      },
    });

    const byAdded = await v3(
      v3Body({ page: 1, sort: "date_added_desc" }),
      v3Query("https://shop.test"),
    );
    expect(byAdded.products.map((item) => item.page_url)).toEqual([
      "https://shop.test/product/hood-b",
      "https://shop.test/product/hood-a",
    ]);

    const byUpdated = await v3(
      v3Body({ page: 1, sort: "date_updated_desc" }),
      v3Query("https://shop.test"),
    );
    expect(byUpdated.products.map((item) => item.page_url)).toEqual([
      "https://shop.test/product/hood-a",
      "https://shop.test/product/hood-b",
    ]);
  });

  it("pages 100 entries at a time and walks product_id_desc with a cursor", async () => {
    const category = await makeCategory("small", "لوازم");
    const product = await makeProduct({
      slug: "many-variants",
      name: "محصول پرتنوع",
      categoryId: category.id,
    });
    for (let index = 0; index < 100; index += 1) {
      await makeVariantOn(product.id, { colorName: `رنگ ${index}`, price: 100_000 + index });
    }

    const firstPage = await v3(
      v3Body({ page: 1, sort: "product_id_desc" }),
      v3Query("https://shop.test"),
    );
    expect(firstPage.total).toBe(101);
    expect(firstPage.max_pages).toBe(2);
    expect(firstPage.current_page).toBe(1);
    expect(firstPage.products).toHaveLength(100);
    expect(firstPage.next_cursor).toBeNull();

    const secondPage = await v3(
      v3Body({ page: 2, sort: "product_id_desc" }),
      v3Query("https://shop.test"),
    );
    expect(secondPage.products).toHaveLength(1);

    const cursorFirst = await v3(
      v3Body({ sort: "product_id_desc" }),
      v3Query("https://shop.test"),
    );
    expect(cursorFirst.current_page).toBeNull();
    expect(cursorFirst.max_pages).toBeNull();
    expect(cursorFirst.total).toBe(101);
    expect(cursorFirst.products).toHaveLength(100);
    expect(cursorFirst.next_cursor).toBe(cursorFirst.products[cursorFirst.products.length - 1].page_unique);

    const next = await v3(
      v3Body({ cursor: cursorFirst.next_cursor as string, sort: "product_id_desc" }),
      v3Query("https://shop.test"),
    );
    expect(next.current_page).toBeNull();
    expect(next.max_pages).toBeNull();
    expect(next.total).toBe(101);
    expect(next.next_cursor).toBeNull();
    expect(next.products).toHaveLength(1);
    expect(next.products[0].page_unique < (cursorFirst.next_cursor as string)).toBe(true);
  });

  it("rejects missing, conflicting and unknown request modes with a 400", async () => {
    const badBodies: Partial<TorobV3ProductsDto>[] = [
      {},
      { page: 1 },
      { sort: "date_added_desc" },
      { page: 1, sort: "date_added_desc", cursor: "abc" },
      { cursor: "abc", sort: "date_added_desc" },
      { page_urls: ["https://shop.test/product/a"], sort: "date_added_desc" },
      { page_urls: ["https://shop.test/product/a"], page_uniques: ["id"] },
      { page_uniques: ["id"], page: 1 },
    ];
    for (const body of badBodies) {
      await expect(
        v3(v3Body(body), v3Query("https://shop.test")),
      ).rejects.toMatchObject({ status: 400 });
    }
  });
});

describe("TorobV3ProductsDto validation pipe", () => {
  const pipe = new ValidationPipe(VALIDATION_PIPE_OPTIONS);
  const metadata: ArgumentMetadata = { type: "body", metatype: TorobV3ProductsDto, data: "" };

  it("accepts the documented v3 bodies and rejects unknown fields", async () => {
    await expect(
      pipe.transform({ page: 1, sort: "date_added_desc" }, metadata),
    ).resolves.toMatchObject({ page: 1, sort: "date_added_desc" });
    await expect(
      pipe.transform({ page_uniques: ["a", "b"] }, metadata),
    ).resolves.toMatchObject({ page_uniques: ["a", "b"] });
    await expect(pipe.transform({ page: "1", sort: "date_added_desc" }, metadata)).rejects.toThrow();
    await expect(pipe.transform({ page: 1, sort: "date_added_desc", extra: true }, metadata)).rejects.toThrow();
    await expect(pipe.transform({ page_urls: [] }, metadata)).rejects.toThrow();
    await expect(pipe.transform({ cursor: "", sort: "product_id_desc" }, metadata)).rejects.toThrow();
  });
});
