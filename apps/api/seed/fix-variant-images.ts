// Repair variant.images so each colour only keeps photographs that actually name that colour.
//
// The importer used to give every variant the product's whole image pool, and fall back to the
// primary shot when a colour had no photo of its own. That is how a steel microwave showed a black
// appliance: the variant had an image, it just was not steel's. This script applies the same rule as
// the importer's new mapping:
//
//   1. An image whose filename (or `variant-<token>` directory) names a colour belongs only to
//      variants of that colour.
//   2. An untagged image stays only where it is assigned to one variant of the product, or where
//      the product has no colour-tagged image at all (generic manufacturer shots — removing them
//      would leave the product with no image anywhere). A copy shared across colours of a product
//      that does have colour-tagged photos was a fallback and is removed.
//   3. An image naming several colours is ambiguous and is removed.
//
// A variant left with no matching photo keeps `images: []`. The storefront then shows its
// placeholder instead of another colour's photograph.
//
// Run (dry-run first; it prints every planned change and writes nothing):
//   pnpm --filter @kmodern/api db:fix-variant-images
//   pnpm --filter @kmodern/api db:fix-variant-images -- --apply
//
// Only `Variant.images` is touched. Products, variants, stock and orders are left alone. The script
// is idempotent: a second run after --apply plans no changes.
import { config } from "dotenv";
import { db } from "../src/prisma/index.js";
import {
  repairVariantImages,
  type VariantImageInput,
} from "@kmodern/scraper-core/color-images";

// The repo keeps one env file at its root; seed scripts run from apps/api, so resolve it explicitly
// (the clean-demo-data.ts pattern), then fall back to a CWD .env. dotenv never overrides a variable
// already set, so an ambient DATABASE_URL still wins over both files.
config({ path: new URL("../../../.env", import.meta.url) });
config();

function filename(image: string): string {
  try {
    return decodeURIComponent(image).split("/").pop() ?? image;
  } catch {
    return image.split("/").pop() ?? image;
  }
}

async function main() {
  const apply = process.argv.includes("--apply");
  const verbose = process.argv.includes("--verbose");
  const prisma = db();
  try {
    const products = await prisma.product.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        status: true,
        variants: { select: { id: true, colorName: true, images: true } },
      },
      orderBy: { slug: "asc" },
    });

    const changed: Array<{
      id: string;
      product: string;
      status: string;
      color: string;
      before: string[];
      after: string[];
      removed: string[];
    }> = [];
    let variantCount = 0;

    for (const product of products) {
      if (product.variants.length === 0) continue;
      variantCount += product.variants.length;
      const inputs: VariantImageInput[] = product.variants.map((variant) => ({
        id: variant.id,
        colorName: variant.colorName,
        images: variant.images,
      }));
      for (const repair of repairVariantImages(inputs)) {
        if (repair.removed.length === 0 && repair.images.length === repair.before.length) continue;
        changed.push({
          id: repair.id,
          product: product.slug,
          status: product.status,
          color: repair.colorName,
          before: repair.before,
          after: repair.images,
          removed: repair.removed,
        });
      }
    }

    const productsChanged = new Set(changed.map((entry) => entry.product)).size;
    const cleared = changed.filter((entry) => entry.after.length === 0 && entry.before.length > 0).length;
    const imagesRemoved = changed.reduce((total, entry) => total + entry.removed.length, 0);

    console.log(
      `scanned ${products.length} products / ${variantCount} variants: ` +
        `${changed.length} variant(s) across ${productsChanged} product(s) need repair; ` +
        `${imagesRemoved} image assignment(s) would be removed, ${cleared} variant(s) become empty.`,
    );

    const shown = verbose ? changed : changed.slice(0, 40);
    for (const entry of shown) {
      const removed = entry.removed.map(filename);
      const kept = entry.after.map(filename);
      console.log(
        `  ${entry.product} [${entry.status}] ${entry.color}: ` +
          `kept ${kept.length ? kept.join(", ") : "(none)"}` +
          (removed.length ? `; removed ${removed.join(", ")}` : ""),
      );
    }
    if (shown.length < changed.length) {
      console.log(`  … ${changed.length - shown.length} more; re-run with --verbose to list all.`);
    }

    if (changed.length === 0) {
      console.log("nothing to repair; the catalogue already matches its colour images.");
      return;
    }
    if (!apply) {
      console.log("dry run - nothing written. Re-run with --apply to update Variant.images.");
      return;
    }

    const repairs = new Map(changed.map((entry) => [entry.id, entry.after] as const));
    await prisma.$transaction(async (tx) => {
      for (const [id, images] of repairs) {
        await tx.variant.update({ where: { id }, data: { images } });
      }
    });
    console.log(`updated ${changed.length} variant(s). Re-run the dry run to confirm zero remains.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
