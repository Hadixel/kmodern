import Image from "next/image";
import Link from "next/link";
import { formatToman } from "@kmodern/contracts/format";
import { protoCategories, protoProducts } from "./fixtures";

/**
 * PROTOTYPE variant B - "Proportional scale".
 * Question: what if the page did not reflow at all on very wide viewports, but kept the
 * exact 1600px desktop composition and scaled it as one unit so it always occupies the
 * same share of the screen (about 83%) as it does on a 1920px monitor at 100%?
 * Mechanism: above 1920px the root font-size is derived from viewport width and every
 * container cap switches to vw, so rem-based sizes, grids and spacing all scale together.
 * At 9600px CSS (1920px at 20% zoom) the page looks identical to 100% zoom, just bigger.
 */
export function VariantBScale() {
  return (
    <div className="proto-b w-full bg-canvas text-ink">
      <style>{`
        @media (min-width: 1920px) {
          html {
            font-size: calc(100vw / 103.7838) !important;
          }
          .proto-b-canvas,
          header [class~="max-w-[1600px]"],
          footer [class~="max-w-[1600px]"] {
            max-width: 83.333vw !important;
          }
        }
        .proto-b .proto-b-canvas {
          width: 100%;
          max-width: 1600px;
          margin-inline: auto;
          padding-inline: 1rem;
        }
      `}</style>

      <section className="relative h-[24rem] w-full overflow-hidden bg-flame-950">
        <Image
          src="/editorial/hero-kitchen.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-black/45" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center text-white">
          <h1 className="font-display text-[3.4rem] font-black leading-none drop-shadow-lg">
            خانه مدرن
          </h1>
          <Link
            href="#products"
            className="rounded-pill bg-white px-6 py-2 text-sm font-bold text-ink"
          >
            مشاهده محصولات
          </Link>
        </div>
      </section>

      <section className="proto-b-canvas py-12">
        <header className="mb-8 text-center">
          <h2 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">
            خرید از آسانس دسته‌بندی
          </h2>
          <p className="mt-2 text-sm leading-7 text-ash">
            دسته‌بندی موردنظر خود را انتخاب کنید و سریع‌تر به محصول برسید
          </p>
        </header>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {protoCategories.map((cat) => (
            <Link
              key={cat.name}
              href={cat.href}
              className="group flex flex-col overflow-hidden rounded-card border border-flame-100 bg-canvas transition-colors hover:border-flame-300 hover:bg-flame-50/50"
            >
              <div className="relative aspect-square overflow-hidden bg-plaster/70">
                <Image
                  src={cat.image}
                  alt=""
                  fill
                  sizes="20vw"
                  className="object-contain p-4 mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="flex flex-1 flex-col items-center justify-center gap-2 px-3 py-4 text-center">
                <h3 className="font-display text-xl font-extrabold text-ink group-hover:text-flame-800">
                  {cat.name}
                </h3>
                <span
                  aria-hidden
                  className="block h-px w-7 bg-flame-300 transition-all duration-300 group-hover:w-14 group-hover:bg-flame-600"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section id="products" className="proto-b-canvas pb-12">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">
              پرفروش‌ترین‌ها
            </h2>
            <p className="mt-1 text-sm text-ash">
              محبوب‌ترین انتخاب‌های مشتریان خانه مدرن
            </p>
          </div>
          <Link href="#" className="text-sm font-bold text-flame-700 hover:text-flame-800">
            مشاهده همه
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {protoProducts.map((product) => (
            <Link
              key={product.id}
              href={product.href}
              className="group flex flex-col overflow-hidden rounded-card bg-plaster ring-1 ring-flame-100/70 transition-shadow hover:bg-flame-50/35 hover:ring-flame-300 hover:shadow-lg"
            >
              <div className="relative aspect-square overflow-hidden">
                <div
                  aria-hidden
                  className="absolute inset-3 rounded-card bg-canvas ring-1 ring-fog/40"
                />
                {product.discount && (
                  <span className="absolute left-2 top-2 z-10 rounded-pill bg-flame-600 px-2 py-0.5 text-xs font-bold text-white">
                    {product.discount.label}
                  </span>
                )}
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 50vw, 25vw"
                  className="object-contain p-4 mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="line-clamp-2 text-base font-bold leading-snug text-ink group-hover:text-flame-800">
                  {product.name}
                </div>
                <div className="mt-1 font-mono text-xs text-ash">{product.model}</div>
                <div className="mt-auto pt-2">
                  {product.discount ? (
                    <span className="flex flex-col items-start">
                      <s className="text-xs text-slate-line">
                        {formatToman(product.price)}
                      </s>
                      <span className="text-base font-extrabold text-flame-700">
                        {formatToman(product.discount.discountedPrice)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-base font-extrabold text-ink">
                      {formatToman(product.price)}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="proto-b-canvas pb-16">
        <div className="relative mx-auto grid max-w-[60rem] overflow-hidden rounded-card bg-gradient-to-br from-flame-950 via-ink to-flame-950 ring-1 ring-flame-800/40 md:grid-cols-2">
          <div className="relative order-2 min-h-[15rem] md:order-1">
            <Image
              src="/editorial/banner-kitchen.jpg"
              alt=""
              fill
              sizes="50vw"
              className="object-cover"
            />
          </div>
          <div className="order-1 flex flex-col items-center justify-center gap-4 p-10 text-center md:order-2 md:items-start md:text-start">
            <h2 className="font-display text-3xl font-extrabold leading-tight text-white">
              آشپزخانه‌های متفاوت بسازید
            </h2>
            <p className="max-w-[34rem] text-sm leading-7 text-flame-100/75">
              مجموعه‌ای از لوازم توکار و رومیزی برای هر سبک آشپزخانه، با مشاوره انتخاب و
              نصب حرفه‌ای
            </p>
            <Link
              href="#"
              className="inline-flex items-center rounded-pill bg-white px-5 py-2 text-sm font-bold text-ink"
            >
              مشاهده مجموعه
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
