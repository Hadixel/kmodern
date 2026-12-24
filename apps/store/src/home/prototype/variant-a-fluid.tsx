import Image from "next/image";
import Link from "next/link";
import { formatToman } from "@kmodern/contracts/format";
import { protoCategories, protoProducts } from "./fixtures";

/**
 * PROTOTYPE variant A - "Fluid fill".
 * Question: what should the store show when the viewport is very wide (for example a
 * 1920px monitor at 20% zoom, which is ~9600 CSS px)?
 * Answer: remove the 1600px cap. Every band is full-width with a fluid gutter, grids grow
 * with the viewport, and the root font scales with viewport width so type grows alongside
 * layout instead of staying at 18.5px in a sea of white.
 */
export function VariantAFluid() {
  return (
    <div className="proto-a w-full bg-canvas text-ink">
      <style>{`
        html {
          font-size: clamp(16px, 1.02vw, 96px) !important;
        }
        /* The real chrome (header/footer) follows the same rule while this variant is shown. */
        header [class~="max-w-[1600px]"],
        footer [class~="max-w-[1600px]"] {
          max-width: 100% !important;
        }
        .proto-a .gut {
          padding-inline: clamp(0.9rem, 2.5vw, 3.5rem);
        }
      `}</style>

      {/* Full-bleed hero */}
      <section className="relative isolate h-[clamp(22rem,38vw,44rem)] w-full overflow-hidden bg-ink">
        <Image
          src="/editorial/hero-kitchen.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/10" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[0.7em] px-[4vw] text-center text-white">
          <span className="text-[0.85em] font-semibold tracking-[0.3em] text-flame-200">
            فروشگاه لوازم خانگی
          </span>
          <h1 className="font-display text-[clamp(2.6rem,6vw,7rem)] font-black leading-[1.1] drop-shadow-lg">
            خانه مدرن
          </h1>
          <p className="max-w-[44em] text-[clamp(0.95rem,1.35vw,1.5rem)] leading-[1.9] text-white/85">
            لوازم آشپزخانه و مبلمان، از برندهای معتبر با ضمانت اصالت کالا و ارسال سریع
          </p>
          <Link
            href="#products"
            className="mt-[0.4em] inline-flex items-center rounded-pill bg-white px-[2.2em] py-[0.7em] text-[clamp(0.95rem,1.1vw,1.25rem)] font-bold text-ink transition-transform hover:scale-[1.03]"
          >
            مشاهده محصولات
          </Link>
        </div>
      </section>

      {/* Categories: fills the width, five equal tiles at desktop */}
      <section className="gut w-full py-[clamp(2rem,4vw,5rem)]">
        <header className="mb-[clamp(1.25rem,2.2vw,2.5rem)] text-center">
          <h2 className="font-display text-[clamp(1.5rem,2.4vw,2.6rem)] font-extrabold text-ink">
            خرید از آسانس دسته‌بندی
          </h2>
          <p className="mt-2 text-[clamp(0.85rem,1vw,1.05rem)] leading-8 text-ash">
            دسته‌بندی موردنظر خود را انتخاب کنید و سریع‌تر به محصول برسید
          </p>
        </header>
        <div className="grid grid-cols-2 gap-[clamp(0.6rem,1.2vw,1.4rem)] sm:grid-cols-3 lg:grid-cols-5">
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
                  className="object-contain p-[8%] mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="flex flex-1 flex-col items-center justify-center gap-2 px-[6%] py-[6%] text-center">
                <h3 className="font-display text-[clamp(0.95rem,1.15vw,1.3rem)] font-extrabold text-ink group-hover:text-flame-800">
                  {cat.name}
                </h3>
                <span
                  aria-hidden
                  className="block h-px w-[2.5em] bg-flame-300 transition-all duration-300 group-hover:w-[5em] group-hover:bg-flame-600"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Bestsellers: four columns can now be as wide as the screen allows */}
      <section id="products" className="gut w-full pb-[clamp(2rem,4vw,5rem)]">
        <header className="mb-[clamp(1.25rem,2.2vw,2.5rem)] flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-[clamp(1.5rem,2.4vw,2.6rem)] font-extrabold text-ink">
              پرفروش‌ترین‌ها
            </h2>
            <p className="mt-1 text-[clamp(0.85rem,1vw,1.05rem)] text-ash">
              محبوب‌ترین انتخاب‌های مشتریان خانه مدرن
            </p>
          </div>
          <Link
            href="#"
            className="text-[clamp(0.85rem,1vw,1.05rem)] font-bold text-flame-700 hover:text-flame-800"
          >
            مشاهده همه
          </Link>
        </header>
        <div className="grid grid-cols-2 gap-[clamp(0.75rem,1.3vw,1.5rem)] sm:grid-cols-3 lg:grid-cols-4">
          {protoProducts.map((product) => (
            <Link
              key={product.id}
              href={product.href}
              className="group flex flex-col overflow-hidden rounded-card bg-plaster ring-1 ring-flame-100/70 transition-shadow hover:bg-flame-50/35 hover:ring-flame-300 hover:shadow-lg"
            >
              <div className="relative aspect-square overflow-hidden">
                <div
                  aria-hidden
                  className="absolute inset-[6%] rounded-card bg-canvas ring-1 ring-fog/40"
                />
                {product.discount && (
                  <span className="absolute left-[4%] top-[4%] z-10 rounded-pill bg-flame-600 px-[0.7em] py-[0.25em] text-[0.72em] font-bold text-white">
                    {product.discount.label}
                  </span>
                )}
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 50vw, 25vw"
                  className="object-contain p-[9%] mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="flex flex-1 flex-col p-[5%]">
                <div className="line-clamp-2 text-[clamp(0.85rem,1vw,1.1rem)] font-bold leading-snug text-ink group-hover:text-flame-800">
                  {product.name}
                </div>
                <div className="mt-1 font-mono text-[0.72em] text-ash">{product.model}</div>
                <div className="mt-auto pt-[6%]">
                  {product.discount ? (
                    <span className="flex flex-col items-start">
                      <s className="text-[0.75em] text-slate-line">
                        {formatToman(product.price)}
                      </s>
                      <span className="text-[clamp(0.9rem,1.1vw,1.25rem)] font-extrabold text-flame-700">
                        {formatToman(product.discount.discountedPrice)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-[clamp(0.9rem,1.1vw,1.25rem)] font-extrabold text-ink">
                      {formatToman(product.price)}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Full-bleed promo banner */}
      <section className="gut w-full pb-[clamp(2.5rem,5vw,6rem)]">
        <div className="relative grid w-full overflow-hidden rounded-card bg-gradient-to-br from-flame-950 via-ink to-flame-950 ring-1 ring-flame-800/40 md:grid-cols-2">
          <div className="relative order-2 min-h-[clamp(12rem,20vw,24rem)] md:order-1">
            <Image
              src="/editorial/banner-kitchen.jpg"
              alt=""
              fill
              sizes="50vw"
              className="object-cover"
            />
          </div>
          <div className="order-1 flex flex-col items-center justify-center gap-[0.9em] p-[clamp(1.5rem,3vw,4rem)] text-center md:order-2 md:items-start md:text-start">
            <h2 className="font-display text-[clamp(1.5rem,2.8vw,3.2rem)] font-extrabold leading-tight text-white">
              آشپزخانه‌های متفاوت بسازید
            </h2>
            <p className="max-w-[34em] text-[clamp(0.85rem,1.05vw,1.15rem)] leading-8 text-flame-100/75">
              مجموعه‌ای از لوازم توکار و رومیزی برای هر سبک آشپزخانه، با مشاوره انتخاب و
              نصب حرفه‌ای
            </p>
            <Link
              href="#"
              className="mt-[0.4em] inline-flex items-center rounded-pill bg-white px-[1.8em] py-[0.65em] text-[clamp(0.85rem,1vw,1.05rem)] font-bold text-ink"
            >
              مشاهده مجموعه
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
