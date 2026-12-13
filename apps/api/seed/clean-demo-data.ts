// Purge the fake shopper data a shop accumulates while it is being built:
// every customer and order (test accounts, manual test orders, checkout
// trials), the demo discount update-home-deals.ts used to seed, and the
// invented testimonials bootstrap.ts used to seed onto the home page.
//
// The catalogue is NOT touched: products, variants, categories, settings,
// admin users, content pages/posts/menus and real discounts all stay. The
// only variant writes are the stock corrections a deleted fake order owes
// the shelf — an ACTIVE hold gives its reserved units back, a COMMITTED
// sale is restocked (see inventory.service.ts for why those are the two).
//
// Run (dry-run first; it prints exactly what would go, and deletes nothing):
//   pnpm --filter @kmodern/api db:clean-demo
//   pnpm --filter @kmodern/api db:clean-demo -- --apply
//
// Deletion is scoped to the customer/order ids snapshotted at the start, in
// one transaction, children before parents (the schema declares no cascades
// on these relations). A row created after the snapshot survives. The order
// number counter is kept on purpose: numbers are never reused. C2C receipt
// images already uploaded to storage are not deleted — their ids die with
// their orders, so the count is printed for whoever owns the bucket.
import { config } from "dotenv";
import { db } from "../src/prisma/index.js";

// The repo keeps one env file at its root; seed scripts run from apps/api, so
// resolve it explicitly (the reset-admin-password.ts pattern), then fall back
// to a CWD .env. dotenv never overrides a variable already set, so an ambient
// DATABASE_URL from the process manager still wins over both files.
config({ path: new URL("../../../.env", import.meta.url) });
config();

/** The code update-home-deals.ts stamped on the demo discount it seeded. */
const DEMO_DISCOUNT_CODE = "seed:home-deals-demo";
/** The block id bootstrap.ts gave the invented testimonials on the home page. */
const TESTIMONIAL_BLOCK_ID = "home-testimonials";

type BlockList = Array<{ id?: string; [key: string]: unknown }>;

function withoutTestimonials(blocks: unknown): BlockList {
  if (!Array.isArray(blocks)) return [];
  return (blocks as BlockList).filter((b) => b?.id !== TESTIMONIAL_BLOCK_ID);
}

async function main() {
  const apply = process.argv.includes("--apply");
  const prisma = db();
  try {
    // The snapshot everything below is scoped to. Read once, up front, so a
    // checkout happening during the run cannot be swept into the purge.
    const [customers, orders, homePage, productCount] = await Promise.all([
      prisma.customer.findMany({ select: { id: true, phone: true } }),
      prisma.order.findMany({ select: { id: true, receiptImageIds: true } }),
      prisma.page.findUnique({
        where: { slug: "home" },
        select: { id: true, publishedBlocks: true, draftBlocks: true },
      }),
      prisma.product.count(),
    ]);
    const customerIds = customers.map((c) => c.id);
    const customerPhones = customers.map((c) => c.phone);
    const orderIds = orders.map((o) => o.id);

    const [items, events, reservations, addresses, sessions, notifications, otpCodes, demoDiscounts] =
      await Promise.all([
        prisma.orderItem.count({ where: { orderId: { in: orderIds } } }),
        prisma.orderStatusEvent.count({ where: { orderId: { in: orderIds } } }),
        prisma.stockReservation.findMany({
          where: { orderId: { in: orderIds } },
          select: { variantId: true, qty: true, status: true },
        }),
        prisma.address.count({ where: { customerId: { in: customerIds } } }),
        prisma.customerSession.count({ where: { customerId: { in: customerIds } } }),
        prisma.notificationLog.count({
          where: { OR: [{ customerId: { in: customerIds } }, { orderId: { in: orderIds } }] },
        }),
        prisma.otpCode.count({ where: { phone: { in: customerPhones } } }),
        prisma.discount.count({ where: { code: DEMO_DISCOUNT_CODE } }),
      ]);

    // What the shelf is owed, per variant: ACTIVE holds release their
    // reservation, COMMITTED sales go back on the shelf.
    const owed = new Map<string, { release: number; restock: number }>();
    for (const r of reservations) {
      const row = owed.get(r.variantId) ?? { release: 0, restock: 0 };
      if (r.status === "ACTIVE") row.release += r.qty;
      if (r.status === "COMMITTED") row.restock += r.qty;
      owed.set(r.variantId, row);
    }

    const published = homePage ? withoutTestimonials(homePage.publishedBlocks) : [];
    const draft = homePage ? withoutTestimonials(homePage.draftBlocks) : [];
    const stripTestimonials = homePage
      ? published.length !== (homePage.publishedBlocks as BlockList).length ||
        draft.length !== (homePage.draftBlocks as BlockList).length
      : false;
    const receiptOrders = orders.filter((o) => o.receiptImageIds.length > 0).length;

    console.log(`products kept: ${productCount} (untouched)`);
    console.log(
      `would purge: ${customers.length} customers, ${orders.length} orders, ${items} order items, ` +
        `${events} order events, ${reservations.length} reservations, ${addresses} addresses, ` +
        `${sessions} sessions, ${notifications} notifications, ${otpCodes} otp codes, ` +
        `${demoDiscounts} demo discount(s)`,
    );
    console.log(
      `variant corrections: ${owed.size} variant(s) ` +
        `(${[...owed.values()].reduce((n, v) => n + v.release, 0)} reserved units released, ` +
        `${[...owed.values()].reduce((n, v) => n + v.restock, 0)} committed units restocked)`,
    );
    console.log(
      `home testimonials block: ${stripTestimonials ? "present, would be removed" : "not present"}` +
        (receiptOrders > 0
          ? `; ${receiptOrders} order(s) have C2C receipt images in storage that this script does not delete`
          : ""),
    );

    if (!apply) {
      console.log("dry run — nothing deleted. Re-run with --apply to purge.");
      return;
    }

    if (homePage && stripTestimonials) {
      // Every surviving block must be one of the originals, untouched: the
      // filter is the whole write, so what the storefront serves afterwards
      // is the current page minus the testimonials block, byte for byte.
      // Whole-list schema validation is deliberately not used — the live
      // page carries block types newer than this checkout's contracts
      // (brandRoster, photoWall observed in production), and a purge must
      // neither be blocked by schema drift it did not cause nor "fix" that
      // drift by dropping owner blocks. Checked before the transaction, so
      // a bad block list still aborts before a single row is deleted.
      for (const [name, original, filtered] of [
        ["published", homePage.publishedBlocks, published],
        ["draft", homePage.draftBlocks, draft],
      ] as const) {
        const source = Array.isArray(original) ? (original as BlockList) : [];
        const intact =
          filtered.every((b) => source.includes(b)) &&
          filtered.every((b) => typeof b.id === "string" && typeof b.type === "string");
        if (!intact) throw new Error(`home ${name} blocks would not survive intact; refusing to purge`);
      }
    }

    await prisma.$transaction(async (tx) => {
      for (const [variantId, { release, restock }] of owed) {
        const variant = await tx.variant.findUniqueOrThrow({
          where: { id: variantId },
          select: { stock: true, reserved: true, sku: true },
        });
        const reserved = variant.reserved - release;
        if (reserved < 0) {
          console.warn(
            `  variant ${variant.sku}: reserved would go negative (${variant.reserved} - ${release}); clamping to 0 — the stock ledger disagreed with itself before this purge`,
          );
        }
        await tx.variant.update({
          where: { id: variantId },
          data: { stock: variant.stock + restock, reserved: Math.max(0, reserved) },
        });
      }

      // Children before parents; the schema declares no cascade on these.
      await tx.stockReservation.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.orderStatusEvent.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
      await tx.notificationLog.deleteMany({
        where: { OR: [{ customerId: { in: customerIds } }, { orderId: { in: orderIds } }] },
      });
      await tx.order.deleteMany({ where: { id: { in: orderIds } } });
      await tx.address.deleteMany({ where: { customerId: { in: customerIds } } });
      await tx.customerSession.deleteMany({ where: { customerId: { in: customerIds } } });
      await tx.customer.deleteMany({ where: { id: { in: customerIds } } });
      await tx.otpCode.deleteMany({ where: { phone: { in: customerPhones } } });
      await tx.discount.deleteMany({ where: { code: DEMO_DISCOUNT_CODE } });

      if (homePage && stripTestimonials) {
        await tx.page.update({
          where: { id: homePage.id },
          data: { publishedBlocks: published as never, draftBlocks: draft as never },
        });
      }
    });
    console.log("purged. Repeat the dry run to confirm zero remains.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
