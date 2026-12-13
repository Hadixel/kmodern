// Idempotently swap the homepage manufacturer strip for the best-sellers
// strip and add the special-offers section. Run:
//   pnpm --filter @kmodern/api db:home-deals
//
// This script used to also seed a demo automatic discount so the offers
// section had something to render. A page-content script creating fake shop
// data was the wrong home for that: creating the demo discount is removed
// here, and deleting any row it already created is clean-demo-data.ts's job
// (`pnpm db:clean-demo`), the one place purges live.
import "dotenv/config";
import { componentSchemas, pageBlocksSchema } from "@kmodern/contracts";
import { db } from "../src/prisma/index.js";
import { IRANIAN_MANUFACTURERS } from "./iranian-manufacturers.js";

type PageBlock = {
  id?: string;
  type?: string;
  props?: Record<string, unknown>;
  [key: string]: unknown;
};

// The ink band shows kitchen-equipment brands, not products. Four is the strip
// length the owner asked for; these are the four flagships of the sourced
// catalogue (see iranian-manufacturers.sources.md), each with its own artwork.
const RAIL_BRANDS = ["داتیس", "آلتون", "بیمکث", "کن", "اخوان", "استیل البرز"];
const railItems = RAIL_BRANDS.map((name) => {
  const brand = IRANIAN_MANUFACTURERS.find((m) => m.title === name);
  if (!brand?.image) throw new Error(`manufacturer "${name}" has no logo asset`);
  return {
    title: brand.title,
    image: brand.image,
    ...(brand.imageInvert ? { imageInvert: true } : {}),
  };
});

const stripProps = componentSchemas.uspRow.parse({
  items: railItems,
  padding: "sm",
  visible: true,
  mobileVisible: true,
});

const dealProps = componentSchemas.dealGrid.parse({
  title: "تخفیف ویژه",
  subtitle: "پیشنهادهای محدود این هفته روی محصولات منتخب داتیس؛ تا پایان زمان باقی‌مانده.",
  limit: 4,
  padding: "md",
  visible: true,
  mobileVisible: true,
});

const stripBlock = () => ({ id: "home-bestsellers", type: "uspRow", props: stripProps });

function insertAfterHero(blocks: PageBlock[], block: PageBlock): PageBlock[] {
  const at = blocks.findIndex((b) => b.id === "home-hero");
  if (at === -1) return [block, ...blocks];
  return [...blocks.slice(0, at + 1), block, ...blocks.slice(at + 1)];
}

async function main() {
  const prisma = db();
  try {
    const page = await prisma.page.findUnique({
      where: { slug: "home" },
      select: { publishedBlocks: true, draftBlocks: true },
    });
    if (!page) throw new Error("home page not found");

    const isStrip = (block: PageBlock) =>
      block.type === "uspRow" &&
      (block.id === "home-bestsellers" || block.id === "home-brands" || block.id === "home-usp");

    const rewrite = (blocks: unknown): PageBlock[] => {
      const list = (Array.isArray(blocks) ? blocks : []) as PageBlock[];
      const hasStrip = list.some(isStrip);
      const swapped = hasStrip
        ? list.map((block) =>
            isStrip(block)
              ? { ...block, id: "home-bestsellers", type: "uspRow", props: stripProps }
              : block,
          )
        : [
            // No strip on the page yet (fresh seed, or it was removed): put the
            // best-sellers band directly under the hero, where the old one sat.
            ...list.filter((block) => block.id !== "home-bestsellers"),
          ];
      const withStrip = hasStrip ? swapped : insertAfterHero(swapped, stripBlock());
      const withoutOldDeals = withStrip.filter((block) => block.id !== "home-deals");
      // Sit the offers section right after the category tiles, before the
      // best-sellers grid, so the page reads: hero → categories → offers → grid.
      const withSubtitle = withoutOldDeals.map((block) =>
        block.id === "home-cats" && block.props && !block.props.subtitle
          ? {
              ...block,
              props: {
                ...block.props,
                subtitle:
                  "از هود و اجاق گاز تا سینک و سرخ‌کن — هر چیزی که آشپزخانه لازم دارد، از تولیدکننده‌های ایرانی.",
              },
            }
          : block,
      );
      const at = withSubtitle.findIndex((block) => block.id === "home-best");
      const deal = { id: "home-deals", type: "dealGrid", props: dealProps };
      if (at === -1) return [...withSubtitle, deal];
      return [...withSubtitle.slice(0, at), deal, ...withSubtitle.slice(at)];
    };

    const publishedBlocks = rewrite(page.publishedBlocks);
    const parsed = pageBlocksSchema.safeParse(publishedBlocks);
    if (!parsed.success) throw new Error(`blocks invalid: ${parsed.error.message}`);
    for (const block of publishedBlocks) {
      const check = componentSchemas[block.type as keyof typeof componentSchemas].safeParse(
        block.props,
      );
      if (!check.success) throw new Error(`block ${block.type} invalid: ${check.error.message}`);
    }

    const draftList = Array.isArray(page.draftBlocks) ? (page.draftBlocks as PageBlock[]) : [];
    await prisma.page.update({
      where: { slug: "home" },
      data: {
        publishedBlocks: publishedBlocks as never,
        ...(draftList.some((block) => block.id?.startsWith("home-"))
          ? { draftBlocks: rewrite(page.draftBlocks) as never }
          : {}),
      },
    });
    console.log("home updated: brand rail + تخفیف ویژه section");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
