// One-off restoration of generic product photos cleared by the strict colour repair.
//
// Products whose variants only ever had untagged, shared manufacturer shots are generic-photo
// products: there is no colour mapping to correct there, and clearing them left the product with no
// image on its card or gallery. This restores those exact prior arrays from the pre-repair
// catalogue snapshot (only for variants that are currently empty). Temporary: deleted once applied
// and the catalogue repair rule keeps generic products untouched.
//
// Run:
//   pnpm --filter @kmodern/api exec tsx seed/restore-generic-images.ts
//   pnpm --filter @kmodern/api exec tsx seed/restore-generic-images.ts --apply
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { db } from "../src/prisma/index.js";

config({ path: new URL("../../../.env", import.meta.url) });
config();

interface RestoreEntry {
  colorName: string;
  images: string[];
}

const restore = JSON.parse(
  readFileSync(new URL("./generic-image-restore.json", import.meta.url), "utf8"),
) as Record<string, RestoreEntry[]>;

async function main() {
  const apply = process.argv.includes("--apply");
  const prisma = db();
  try {
    const planned: Array<{ id: string; slug: string; colorName: string; images: string[] }> = [];
    let skipped = 0;

    for (const [slug, entries] of Object.entries(restore)) {
      const product = await prisma.product.findUnique({
        where: { slug },
        select: { variants: { select: { id: true, colorName: true, images: true } } },
      });
      if (!product) {
        skipped += 1;
        continue;
      }
      for (const entry of entries) {
        const variant = product.variants.find((item) => item.colorName === entry.colorName);
        if (!variant || variant.images.length > 0 || entry.images.length === 0) {
          skipped += 1;
          continue;
        }
        planned.push({ id: variant.id, slug, colorName: entry.colorName, images: entry.images });
      }
    }

    console.log(
      `${planned.length} empty variant(s) restored from generic product photos; ${skipped} skipped.`,
    );
    for (const item of planned) {
      console.log(`  ${item.slug} ${item.colorName}: ${item.images.length} image(s)`);
    }
    if (!apply) {
      console.log("dry run - nothing written. Re-run with --apply.");
      return;
    }
    await prisma.$transaction(async (tx) => {
      for (const item of planned) {
        await tx.variant.update({ where: { id: item.id }, data: { images: item.images } });
      }
    });
    console.log(`restored ${planned.length} variant(s).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
