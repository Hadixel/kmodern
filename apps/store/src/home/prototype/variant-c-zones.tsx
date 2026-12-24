import Image from "next/image";
import Link from "next/link";
import { formatToman } from "@kmodern/contracts/format";
import {
  protoCategories,
  protoProducts,
  protoTrustPoints,
} from "./fixtures";

/**
 * PROTOTYPE variant C - "Zone shell".
 * Question: instead of stretching the same single column across a huge viewport, can a wide
 * screen be used to keep navigation and offers beside the feed?
 * Answer: from lg up the page is a three-zone shell that fills the width: a sticky category
 * rail on the right (RTL start), the product feed in the middle with auto-filling columns,
 * and a deals / promo column on the left. Type and spacing scale with viewport width.
 * On phones and tablets it collapses back to one column with a horizontal category rail.
 */
export function VariantCZones() {
  const deal = protoProducts[0];

  return (
    <div className="proto-c w-full bg-canvas text-ink">
      <style>{`
        html {
          font-size: clamp(16px, 0.92vw, 84px) !important;
        }
        header [class~="max-w-[1600px]"],
        footer [class~="max-w-[1600px]"] {
          max-width: 100% !important;
        }
        .proto-c .gut {
          padding-inline: clamp(0.9rem, 1.6vw, 2.4rem);
        }
        .proto-c .feed-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: clamp(0.6rem, 0.9vw, 1.1rem);
        }
        .proto-c .rail-scroll {
          display: flex;
          gap: 0.6rem;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .proto-c .rail-scroll::-webkit-scrollbar {
          display: none;
        }
        .proto-c .rail-scroll > * {
          flex: 0 0 auto;
          width: min(42%, 12rem);
        }
        @media (min-width: 640px) {
          .proto-c .feed-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
        @media (min-width: 1024px) {
          .proto-c .shell {
            display: grid;
            grid-template-columns:
              clamp(12rem, 15vw, 21rem)
              minmax(0, 1fr)
              clamp(13rem, 17vw, 23rem);
            gap: clamp(0.9rem, 1.3vw, 1.8rem);
            align-items: start;
          }
          .proto-c .rail-scroll {
            display: flex;
            flex-direction: column;
            overflow: visible;
          }
          .proto-c .rail-scroll > * {
            flex: none;
            width: 100%;
          }
          .proto-c .feed-grid {
            grid-template-columns: repeat(auto-fill, minmax(clamp(9.5rem, 12vw, 16rem), 1fr));
          }
          .proto-c .start-rail {
            position: sticky;
            top: 6.5rem;
          }
        }
        @media (max-width: 1023px) {
          .proto-c .shell {
            display: block;
          }
          .proto-c .start-rail,
          .proto-c .end-rail {
            margin-top: 1.5rem;
          }
        }
      `}</style>

      {/* Split hero strip: copy at start, image at end */}
      <section className="gut grid w-full gap-3 py-[clamp(0.75rem,1.2vw,1.2rem)] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col justify-center gap-[0.7em] rounded-card bg-plaster px-[clamp(1.25rem,2.5vw,3rem)] py-[clamp(1.75rem,3vw,3.5rem)]">
          <span className="text-[0.8em] font-bold tracking-[0.25em] text-flame-700">
            فروشگاه لوازم خانگی
          </span>
          <h1 className="font-display text-[clamp(2rem,4.2vw,5.5rem)] font-black leading-[1.12] text-ink">
            خانه مدرن
          </h1>
          <p className="max-w-[32em] text-[clamp(0.85rem,1vw,1.1rem)] leading-[1.9] text-ash">
            لوازم آشپزخانه و مبلمان، از برندهای معتبر با ضمانت اصالت کالا و ارسال سریع
          </p>
          <div className="mt-[0.3em] flex flex-wrap gap-2">
            <Link
              href="#products"
              className="inline-flex items-center rounded-pill bg-ink px-[1.6em] py-[0.6em] text-[0.92em] font-bold text-white"
            >
              مشاهده محصولات
            </Link>
            <Link
              href="#"
              className="inline-flex items-center rounded-pill border border-flame-200 bg-canvas px-[1.6em] py-[0.6em] text-[0.92em] font-bold text-flame-800"
            >
              پیشنهادهای امروز
            </Link>
          </div>
        </div>
        <div className="relative min-h-[clamp(11rem,20vw,24rem)] overflow-hidden rounded-card bg-ink">
          <Image
            src="/editorial/hero-kitchen.jpg"
            alt=""
            fill
            priority
            sizes="(max-width: 768px) 100vw, 58vw"
            className="object-cover"
          />
        </div>
      </section>

      {/* Three-zone shell */}
      <div className="gut shell w-full pb-[clamp(2rem,3.5vw,4rem)]">
        {/* Start rail (right in RTL): categories + trust points */}
        <aside className="start-rail" aria-label="دسته‌بندی‌ها">
          <div className="rounded-card border border-flame-100 bg-canvas p-[clamp(0.7rem,1vw,1rem)]">
            <h2 className="mb-3 px-1 font-display text-[clamp(1rem,1.25vw,1.35rem)] font-extrabold text-ink">
              خرید از آسانس دسته‌بندی
            </h2>
            <div className="rail-scroll">
              {protoCategories.map((cat) => (
                <Link
                  key={cat.name}
                  href={cat.href}
                  className="group flex items-center gap-3 rounded-card border border-transparent p-1.5 transition-colors hover:border-flame-200 hover:bg-flame-50/60"
                >
                  <span className="relative block size-[clamp(2.6rem,4vw,4.2rem)] shrink-0 overflow-hidden rounded-card bg-plaster/70">
                    <Image
                      src={cat.image}
                      alt=""
                      fill
                      sizes="64px"
                      className="object-contain p-1 mix-blend-multiply"
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[0.95em] font-bold text-ink group-hover:text-flame-800">
                      {cat.name}
                    </span>
                    <span className="block text-[0.72em] text-ash">مشاهده محصولات</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <ul className="mt-3 hidden space-y-2 rounded-card bg-plaster/60 p-4 lg:block">
            {protoTrustPoints.map((point) => (
              <li key={point} className="flex items-center gap-2 text-[0.82em] leading-6 text-graphite">
                <span className="size-1.5 shrink-0 rounded-full bg-flame-500" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </aside>

        {/* Main feed */}
        <section id="products">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-[clamp(1.3rem,2vw,2.2rem)] font-extrabold text-ink">
                پرفروش‌ترین‌ها
              </h2>
              <p className="mt-1 text-[0.85em] text-ash">
                محبوب‌ترین انتخاب‌های مشتریان خانه مدرن
              </p>
            </div>
            <Link href="#" className="text-[0.85em] font-bold text-flame-700 hover:text-flame-800">
              مشاهده همه
            </Link>
          </div>

          <div className="feed-grid">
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
                    <span className="absolute left-[4%] top-[4%] z-10 rounded-pill bg-flame-600 px-[0.7em] py-[0.25em] text-[0.7em] font-bold text-white">
                      {product.discount.label}
                    </span>
                  )}
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 18vw"
                    className="object-contain p-[8%] mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="flex flex-1 flex-col p-[5%]">
                  <div className="line-clamp-2 text-[0.9em] font-bold leading-snug text-ink group-hover:text-flame-800">
                    {product.name}
                  </div>
                  <div className="mt-1 font-mono text-[0.68em] text-ash">{product.model}</div>
                  <div className="mt-auto pt-[5%]">
                    {product.discount ? (
                      <span className="flex flex-col items-start">
                        <s className="text-[0.72em] text-slate-line">
                          {formatToman(product.price)}
                        </s>
                        <span className="text-[0.98em] font-extrabold text-flame-700">
                          {formatToman(product.discount.discountedPrice)}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[0.98em] font-extrabold text-ink">
                        {formatToman(product.price)}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* End rail (left in RTL): today's deal + promo */}
        <aside className="end-rail space-y-3" aria-label="پیشنهادهای ویژه">
          <div className="overflow-hidden rounded-card border border-flame-200 bg-canvas">
            <div className="flex items-center justify-between bg-flame-50 px-4 py-2">
              <span className="text-[0.8em] font-extrabold text-flame-800">پیشنهاد امروز</span>
              <span className="rounded-pill bg-flame-600 px-2 py-0.5 text-[0.68em] font-bold text-white">
                {deal.discount?.label ?? "ویژه"}
              </span>
            </div>
            <Link href={deal.href} className="group block p-4">
              <div className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-card bg-plaster/70">
                <Image
                  src={deal.image}
                  alt={deal.name}
                  fill
                  sizes="240px"
                  className="object-contain p-3 mix-blend-multiply transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="mt-3 line-clamp-2 text-[0.9em] font-bold leading-snug text-ink group-hover:text-flame-800">
                {deal.name}
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                {deal.discount && (
                  <s className="text-[0.72em] text-slate-line">
                    {formatToman(deal.price)}
                  </s>
                )}
                <span className="text-[1em] font-extrabold text-flame-700">
                  {formatToman(deal.discount?.discountedPrice ?? deal.price)}
                </span>
              </div>
            </Link>
          </div>

          <div className="relative overflow-hidden rounded-card bg-gradient-to-br from-flame-950 via-ink to-flame-950 p-[clamp(1rem,1.4vw,1.5rem)]">
            <div className="relative mb-3 h-[clamp(7rem,13vw,15rem)] overflow-hidden rounded-card">
              <Image
                src="/editorial/banner-kitchen.jpg"
                alt=""
                fill
                sizes="(max-width: 1024px) 100vw, 24vw"
                className="object-cover"
              />
            </div>
            <h3 className="font-display text-[clamp(1.05rem,1.4vw,1.5rem)] font-extrabold leading-tight text-white">
              آشپزخانه‌های متفاوت بسازید
            </h3>
            <p className="mt-2 text-[0.82em] leading-7 text-flame-100/75">
              مجموعه‌ای از لوازم توکار و رومیزی برای هر سبک آشپزخانه
            </p>
            <Link
              href="#"
              className="mt-3 inline-flex items-center rounded-pill bg-white px-4 py-1.5 text-[0.82em] font-bold text-ink"
            >
              مشاهده مجموعه
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
