/**
 * PROTOTYPE fixture data. Hardcoded sample rows so the prototype renders with the gateway stopped.
 * Wipe along with the prototype route.
 */

export type ProtoCategory = {
  name: string;
  image: string;
  href: string;
};

export type ProtoProduct = {
  id: string;
  name: string;
  model: string;
  price: number;
  /** Gateway-style preformatted label + discounted price, or null. */
  discount: { label: string; discountedPrice: number } | null;
  image: string;
  href: string;
};

export const protoCategories: ProtoCategory[] = [
  { name: "فر توکار", image: "/products/datees-built-in-electric-oven-697/variant-black/img-1.png", href: "#" },
  { name: "اجاق گاز", image: "/products/datees-5-burner-gas-cooktop-551/variant-black/img-1.jpg", href: "#" },
  { name: "هود آشپزخانه", image: "/products/datees-lavida-chimney-hood/variant-black/img-1.jpg", href: "#" },
  { name: "سینک ظرفشویی", image: "/products/datees-stainless-steel-double-bowl-sink-197/variant-steel/img-1.jpg", href: "#" },
  { name: "سرخ‌کن برقی", image: "/products/datees-dual-basket-air-fryer-202/variant-black/img-1.jpg", href: "#" },
];

export const protoProducts: ProtoProduct[] = [
  {
    id: "p1",
    name: "فر توکار داتیس مدل ۶۹۷",
    model: "Datees 697",
    price: 168_900_000,
    discount: { label: "۱۰٪", discountedPrice: 152_010_000 },
    image: "/products/datees-built-in-electric-oven-697/variant-black/img-1.png",
    href: "#",
  },
  {
    id: "p2",
    name: "فر توکار داتیس مدل ۶۷۵ سفید",
    model: "Datees 675",
    price: 92_500_000,
    discount: null,
    image: "/products/datees-built-in-electric-oven-675/variant-white/img-1.jpg",
    href: "#",
  },
  {
    id: "p3",
    name: "اجاق گاز ۵ شعله داتیس مدل ۵۵۱",
    model: "Datees 551",
    price: 54_800_000,
    discount: { label: "۵٪", discountedPrice: 52_060_000 },
    image: "/products/datees-5-burner-gas-cooktop-551/variant-black/img-1.jpg",
    href: "#",
  },
  {
    id: "p4",
    name: "اجاق گاز ۵ شعله داتیس مدل ۵۶۷",
    model: "Datees 567",
    price: 61_200_000,
    discount: null,
    image: "/products/datees-5-burner-gas-cooktop-567/variant-black/img-1.jpg",
    href: "#",
  },
  {
    id: "p5",
    name: "هود مخفی داتیس مدل آرو",
    model: "Datees Aro",
    price: 38_900_000,
    discount: null,
    image: "/products/datees-aro-built-in-hood/variant-black/img-1.jpg",
    href: "#",
  },
  {
    id: "p6",
    name: "هود شومینه داتیس مدل لاویدا",
    model: "Datees Lavida",
    price: 47_500_000,
    discount: { label: "۱۲٪", discountedPrice: 41_800_000 },
    image: "/products/datees-lavida-chimney-hood/variant-black/img-1.jpg",
    href: "#",
  },
  {
    id: "p7",
    name: "سینک دوبل داتیس مدل ۱۹۷",
    model: "Datees 197",
    price: 29_400_000,
    discount: null,
    image: "/products/datees-stainless-steel-double-bowl-sink-197/variant-steel/img-1.jpg",
    href: "#",
  },
  {
    id: "p8",
    name: "سرخ‌کن دوبل داتیس مدل ۲۰۲",
    model: "Datees 202",
    price: 33_600_000,
    discount: { label: "۱۵٪", discountedPrice: 28_560_000 },
    image: "/products/datees-dual-basket-air-fryer-202/variant-black/img-1.jpg",
    href: "#",
  },
];

export const protoTrustPoints = [
  "ارسال سریع به سراسر کشور",
  "ضمانت اصالت و سلامت کالا",
  "پرداخت امن و امکان اقساط",
];
